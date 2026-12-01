# High estimate alert

After an insert, update, or delete completes, `OrderService` publishes
`order:changed` with the action and the serialized order. The alert listener
ignores deletions and compares the estimate with 1,000,000 cents (MXN $10,000).
When the estimate reaches the threshold, it emits `order:high-estimate` with the
order ID and estimate in cents.

The audit subscriber records the alert, and the SSE subscriber forwards it to
signed-in dashboards. This keeps the alert rule independent of the browser.

## Two-tab demonstration

1. Sign in and open the dashboard in two tabs of the same browser profile.
2. Create a repair order estimated at MXN $9,999.99. Switch to the second tab
   and confirm the order appears.
3. Edit the estimate to MXN $10,000. The second tab should show the high-estimate
   alert and update its totals without reloading.
4. Find the matching alert by order ID in `logs/audit.jsonl`. Delete the demo
   order when finished.
