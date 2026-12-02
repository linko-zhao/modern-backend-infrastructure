package main

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"log/slog"
	"net/http"
	"os"
	"regexp"
	"time"

	"github.com/go-sql-driver/mysql"
)

type intent struct {
	SKU      string `json:"sku"`
	Quantity uint32 `json:"quantity"`
}

var idPattern = regexp.MustCompile(`^[a-zA-Z0-9_-]{1,96}$`)

func main() {
	db, err := sql.Open("mysql", os.Getenv("MYSQL_DSN"))
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
	db.SetMaxOpenConns(8)
	db.SetMaxIdleConns(4)
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		if err := db.PingContext(r.Context()); err != nil {
			http.Error(w, "database unavailable", 503)
			return
		}
		w.WriteHeader(200)
	})
	mux.HandleFunc("POST /orders", func(w http.ResponseWriter, r *http.Request) {
		createOrder(db, logger, w, r)
	})
	server := &http.Server{Addr: ":8080", Handler: mux, ReadHeaderTimeout: 2 * time.Second}
	log.Fatal(server.ListenAndServe())
}

func reply(w http.ResponseWriter, status int, orderID int64, result string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]any{"order_id": orderID, "result": result})
}

func createOrder(db *sql.DB, logger *slog.Logger, w http.ResponseWriter, r *http.Request) {
	runID := r.Header.Get("X-Run-ID")
	requestID := r.Header.Get("X-Order-Request-ID")
	attempt := r.Header.Get("X-Lab-Attempt")
	fault := r.Header.Get("X-Lab-Fault")
	if !idPattern.MatchString(runID) || !idPattern.MatchString(requestID) ||
		(attempt != "1" && attempt != "2") {
		http.Error(w, "invalid lab identifiers", 400)
		return
	}
	if (fault != "normal" && fault != "before" && fault != "after") ||
		(attempt == "2" && fault != "normal") {
		http.Error(w, "invalid lab fault", 400)
		return
	}
	var body intent
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&body); err != nil || body.SKU != "sku-01" || body.Quantity == 0 {
		http.Error(w, "invalid order", 400)
		return
	}
	start := time.Now()
	entry := logger.With("run_id", runID, "request_id", requestID, "attempt", attempt, "fault", fault)
	mark := func(phase string, args ...any) {
		args = append([]any{"phase", phase, "elapsed_ms", time.Since(start).Milliseconds()}, args...)
		entry.Info("order", args...)
	}
	result := "error"
	defer func() { mark("attempt_end", "result", result) }()
	mark("received")
	normalized, _ := json.Marshal(body)
	digest := sha256.Sum256(normalized)

	// Bound the teaching transaction independently so explicit hook rollback has
	// a definite return value. The request context still controls the fault wait.
	txCtx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 5*time.Second)
	defer cancel()
	tx, err := db.BeginTx(txCtx, nil)
	if err != nil {
		mark("begin_error", "error", err.Error())
		http.Error(w, "begin failed", 503)
		return
	}
	defer tx.Rollback()

	rollback := func() bool {
		if err := tx.Rollback(); err != nil {
			result = "rollback_unconfirmed"
			mark("rollback_error", "error", err.Error())
			return false
		}
		result = "rollback_ok"
		mark("rollback_ok")
		return true
	}
	res, err := tx.ExecContext(txCtx,
		"INSERT INTO orders(request_id,intent_hash,sku,quantity) VALUES(?,?,?,?)",
		requestID, digest[:], body.SKU, body.Quantity)
	if err != nil {
		var duplicate *mysql.MySQLError
		if errors.As(err, &duplicate) && duplicate.Number == 1062 {
			if !rollback() {
				http.Error(w, "rollback uncertain", 503)
				return
			}
			var savedHash []byte
			var id int64
			// New read outside the failed transaction. The unique index resolves
			// concurrent insertion of the same request_id.
			err = db.QueryRowContext(r.Context(), "SELECT order_id,intent_hash FROM orders WHERE request_id=?", requestID).
				Scan(&id, &savedHash)
			if err != nil {
				result = "duplicate_read_error"
				mark(result, "error", err.Error())
				http.Error(w, "lookup failed", 503)
				return
			}
			if string(savedHash) != string(digest[:]) {
				result = "conflict"
				mark(result, "order_id", id)
				reply(w, 409, id, "conflict")
				return
			}
			result = "duplicate_read"
			mark(result, "order_id", id)
			reply(w, 200, id, "existing")
			return
		}
		mark("insert_error", "error", err.Error())
		rollback()
		http.Error(w, "insert failed", 503)
		return
	}
	id, err := res.LastInsertId()
	if err != nil {
		rollback()
		http.Error(w, "id failed", 503)
		return
	}
	eventID := fmt.Sprintf("order-created-%d", id)
	event, _ := json.Marshal(map[string]any{"order_id": id, "sku": body.SKU, "quantity": body.Quantity})
	_, err = tx.ExecContext(txCtx,
		"INSERT INTO outbox(event_id,order_id,aggregate_version,payload) VALUES(?,?,1,?)",
		eventID, id, string(event))
	if err != nil {
		mark("outbox_error", "error", err.Error())
		rollback()
		http.Error(w, "outbox failed", 503)
		return
	}
	mark("both_inserted", "order_id", id)
	if fault == "before" {
		mark("before_commit_wait")
		mark(waitForRelease(r.Context()))
		rollback()
		return
	}
	if r.Context().Err() != nil {
		mark("canceled_before_commit")
		rollback()
		return
	}
	mark("commit_called")
	if err := tx.Commit(); err != nil {
		result = "commit_unknown"
		mark(result, "error", err.Error())
		http.Error(w, "commit outcome unknown", 503)
		return
	}
	result = "commit_ok"
	mark("commit_ok", "order_id", id)
	if fault == "after" {
		mark("after_commit_wait")
		mark(waitForRelease(r.Context()))
		if r.Context().Err() != nil {
			return
		}
	}
	mark("response_write_attempt")
	reply(w, 200, id, "created")
}

func waitForRelease(ctx context.Context) string {
	timer := time.NewTimer(2 * time.Second)
	defer timer.Stop()
	select {
	case <-ctx.Done():
		return "request_canceled"
	case <-timer.C:
		return "fault_wait_elapsed"
	}
}
