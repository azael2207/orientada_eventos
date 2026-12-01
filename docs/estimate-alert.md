# High estimate alert

After an insert, update, or delete completes, `OrderService` publishes
`order:changed` with the action and the serialized order. The alert listener
ignores deletions and compares the estimate with 1,000,000 cents (MXN $10,000).
When the estimate reaches the threshold, it emits `order:high-estimate` with the
order ID and estimate in cents.

The audit subscriber records the alert, and the SSE subscriber forwards it to
signed-in dashboards. This keeps the alert rule independent of the browser.
