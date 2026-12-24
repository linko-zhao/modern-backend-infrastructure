FROM golang:1.27.4-bookworm
WORKDIR /app
COPY go.mod main.go ./
RUN go mod tidy && go build -o /usr/local/bin/order-api .
CMD ["/usr/local/bin/order-api"]
