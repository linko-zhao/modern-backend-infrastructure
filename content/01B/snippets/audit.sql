-- 在本次隔离项目的 order_lab 主库执行。按 request_id 与各轮原件对齐。
-- 仅显示查询时的订单和关联事件，不能替代重试前读数。
SELECT o.request_id, o.order_id, o.sku, o.quantity, HEX(o.intent_hash),
       e.event_id, e.aggregate_version, e.payload
FROM orders o LEFT JOIN outbox e ON e.order_id = o.order_id
ORDER BY o.order_id;
