USE order_lab;
CREATE TABLE IF NOT EXISTS orders (
  order_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id VARCHAR(96) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  intent_hash BINARY(32) NOT NULL,
  sku VARCHAR(64) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  PRIMARY KEY (order_id),
  UNIQUE KEY uq_orders_request (request_id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS outbox (
  event_id VARCHAR(96) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  order_id BIGINT UNSIGNED NOT NULL,
  aggregate_version BIGINT UNSIGNED NOT NULL,
  payload JSON NOT NULL,
  PRIMARY KEY (event_id),
  UNIQUE KEY uq_outbox_version (order_id, aggregate_version),
  CONSTRAINT fk_outbox_order FOREIGN KEY (order_id) REFERENCES orders(order_id)
) ENGINE=InnoDB;
