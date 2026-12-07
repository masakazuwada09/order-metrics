# Order metrics

Four merchant metrics computed from one dataset: the store order history for May to October 2025 (`data/shopify_order_history_may_oct_2025.csv`, 28 line items, loaded in full: nothing trimmed, sampled or invented, returned items kept).

Next.js + TypeScript. The metric code is in `src/lib/metrics.ts`.

```bash
npm install
npm run report   # prints each function for 20 to 26 October 2025
npm test         # 7 tests, expected values worked out by hand from the CSV
```

## Metrics and why a merchant needs them

Every function takes an exact `start` and `end` date as `YYYY-MM-DD` (both inclusive). Anything else, such as "last week", throws an error.

| Function | What it returns | Why a merchant needs it |
| --- | --- | --- |
| `salesByDay(start, end)` | Sum of `line_total` per calendar day by `order_date`. Returned items still count as sales. Days with no orders show 0. | Shows daily revenue rhythm and slow days, so promotions and staffing can be timed. Returns are reported separately, so gross sales stay comparable. |
| `topProducts(start, end, limit = 5)` | Products ranked by units sold (`quantity`), top 5 by default. Ties break alphabetically. | Tells you what to restock, feature and bundle, and which products are not moving. |
| `repeatCustomers(start, end)` | Count and list of distinct `customer_id` with `is_repeat_customer = true` on orders in the range. | Repeat buyers cost less to win than new ones. Tracking them shows whether loyalty is growing. |
| `returnsByProduct(start, end)` | Returned items grouped by `product_title`, filtered on `return_date` (when the return happened), not `order_date`. | Pinpoints products with fit, quality or listing problems, and lines returns up with the period the refund cost you money. |

## Date rule

"Today" is **fixed at 27 October 2025**. The system clock is never used.

- **Last week** = Monday to Sunday, **2025-10-20 to 2025-10-26**
- **This month** = **2025-10-01 to 2025-10-27**

These live as constants in `src/lib/reporting-periods.ts`, used only by the report script. The metric functions never see the labels, only exact dates.

## Terminal output, 20 to 26 October 2025

From `npm run report`:

```text

Today (fixed): 2025-10-27
Range: 2025-10-20 to 2025-10-26

salesByDay("2025-10-20", "2025-10-26")
┌─────────┬──────────────┬───────┐
│ (index) │ date         │ sales │
├─────────┼──────────────┼───────┤
│ 0       │ '2025-10-20' │ 0     │
│ 1       │ '2025-10-21' │ 159   │
│ 2       │ '2025-10-22' │ 0     │
│ 3       │ '2025-10-23' │ 238.5 │
│ 4       │ '2025-10-24' │ 0     │
│ 5       │ '2025-10-25' │ 72    │
│ 6       │ '2025-10-26' │ 74    │
└─────────┴──────────────┴───────┘

topProducts("2025-10-20", "2025-10-26")  // default top 5
┌─────────┬──────┬───────────────────────────────┬──────────┐
│ (index) │ rank │ product_title                 │ quantity │
├─────────┼──────┼───────────────────────────────┼──────────┤
│ 0       │ 1    │ 'Wool Beanie'                 │ 3        │
│ 1       │ 2    │ 'Alpine Down Parka'           │ 1        │
│ 2       │ 3    │ 'Leather Gloves'              │ 1        │
│ 3       │ 4    │ 'Northridge Insulated Jacket' │ 1        │
│ 4       │ 5    │ 'Utility Chino'               │ 1        │
└─────────┴──────┴───────────────────────────────┴──────────┘

repeatCustomers("2025-10-20", "2025-10-26")
{ count: 2, customer_ids: [ 'C-10642', 'C-10771' ] }

returnsByProduct("2025-10-20", "2025-10-26")  // filtered on return_date
┌─────────┬───────────────────────────────┬─────────┐
│ (index) │ product_title                 │ returns │
├─────────┼───────────────────────────────┼─────────┤
│ 0       │ 'Alpine Down Parka'           │ 3       │
│ 1       │ 'Northridge Insulated Jacket' │ 1       │
└─────────┴───────────────────────────────┴─────────┘
```

## Instruction excerpt

> Write four functions, one per metric, each taking an exact start date and end date: salesByDay (sum of line_total per calendar day, returned items still counted as sales), topProducts (ranked by quantity, default top 5), repeatCustomers (distinct customer_id), returnsByProduct (count returned items grouped by product_title, filtered on return_date, not order_date). No function may read words like 'last week'.

## What I changed or rejected

Rejected natural-language dates, so words throw an error instead of being guessed, and rejected netting refunds out of `salesByDay`. Changed the scaffold by removing the Google Fonts layout, and I read "repeat customers" as the dataset's own `is_repeat_customer` flag.
