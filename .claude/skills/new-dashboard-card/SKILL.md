---
name: new-dashboard-card
description: Add a manager dashboard metric to the AI Use-Case Tracker and check the numbers.
---

1. State the metric, unit and eligible rows. Count all cases for status distribution. Only In use cases contribute hours or active tool counts.
2. Reuse the manager dashboard query. Select only the columns needed for totals. Never load author emails or comments for a chart.
3. Add the calculation in src/metrics.js and a labeled section in src/Dashboard.jsx. Include zero values or a clear empty state. Sort tied tools alphabetically.
4. Add a known example to src/metrics.test.js with both included and excluded cases. Run node --test src/metrics.test.js and pnpm build.
5. Check the result at phone width and verify that employee accounts have no Dashboard control.
