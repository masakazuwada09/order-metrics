# Order metrics: chart chat route

A merchant types a question ("which products got sent back last week?"). A free OpenRouter model picks **one** of four metric tools, fills in **exact dates**, and the route streams the answer back. The page draws the tool result as a chart next to the answer.

- Route: `src/app/api/chat/route.ts` (thin wiring) and `src/lib/chat.ts` (streaming logic)
- Tools: `src/lib/tools.ts`, with merchant-worded descriptions in `src/lib/tool-descriptions.ts`
- Date rule and instructions for the model: `src/lib/system-prompt.ts`
- Metric functions: `src/lib/metrics.ts` (Part 1, below)
- Built on Next.js 16, Vercel AI SDK 7 (`ai`, `@ai-sdk/react`) and `@openrouter/ai-sdk-provider`

## Setup (no secrets in the repo)

```bash
npm install
cp .env.example .env.local   # then fill in the two values in your editor
```

`.env.local` needs two values:

```
OPENROUTER_API_KEY=   # create at openrouter.ai/settings/keys
OPENROUTER_MODEL=     # a free model id ending in :free that supports tool calling
```

- `.env.local` is git-ignored (check with `git check-ignore -v .env.local`). `.env.example` is committed with empty values.
- The key is read only inside the server route. It has no `NEXT_PUBLIC_` prefix, so it never reaches the browser, and it is never logged or returned.
- Pick the model on openrouter.ai/models by filtering for free models that support tools. Free models are rate limited, and some skip tool calls; if one misbehaves, change `OPENROUTER_MODEL` and retry.

```bash
npm run dev      # open http://localhost:3000 and click a sample question
npm test         # 16 tests, no key needed (scripted stand-in model, see below)
npm run verify   # asks the real model the four test questions and checks its choices
```

## The four tool descriptions

The model reads these to decide which tool fits a merchant's words. Each uses merchant phrasing, says which date it filters on, and points to the neighbouring tool where they could be confused. Every tool takes `start` and `end` as exact `YYYY-MM-DD` strings (inclusive); words like "last week" fail validation before any metric function runs.

**`returnsByProduct`**

> Shows which products customers sent back, and how many of each, during a date range. Use it when a merchant asks what got returned, which items come back most, or what returns piled up over a period, for example "what was returned last week?", "which products are getting sent back?" or "how many returns did we get this month?". The dates are the days the returns happened (when the item came back), not the days the orders were placed. An order from months ago counts if it was returned inside the range. Needs an exact start date and end date in YYYY-MM-DD format. Turn phrases like "last week" into exact dates before calling, and never pass words. Returns a list of product names with the number of returned items for each.

**`salesByDay`**

> Shows how much money the store took in each day of a date range. Use it for questions like "how were sales last week?", "what did we sell each day this month?" or "which day was our best?". Days are the dates orders were placed. Items that were later returned are still counted, and refunds are not subtracted, so this is sales as first rung up, not net of returns. For a merchant asking what was sent back or how much was refunded, use the returns tool instead. Needs an exact start date and end date in YYYY-MM-DD format, so turn phrases like "last week" into exact dates before calling. Returns one total per calendar day, including days with no sales (shown as 0).

**`topProducts`**

> Shows which products sold the most units in a date range, best seller first. Use it for questions like "what are our best sellers?", "what's moving this month?" or "what should I restock?". Counts units from orders placed in the range, and returned items still count as sold. For questions about which products get sent back, use the returns tool instead. Needs an exact start date and end date in YYYY-MM-DD format. Returns the top 5 products by default, each with its units sold.

**`repeatCustomers`**

> Shows how many repeat customers (people who have bought from the store before) placed orders in a date range, and who they are. Use it for questions like "how many returning customers did we get this month?", "are people coming back?" or "are repeat customers growing?". It gives the count for one period only, not a trend. To judge growth, the merchant needs to compare two periods, so answer with the period asked about and suggest comparing it with the one before. Each customer is counted once, however many orders they placed. Counts by the date orders were placed. It does not cover returned items or refunds. Needs an exact start date and end date in YYYY-MM-DD format, so turn phrases like "this month" into exact dates before calling. Returns the number of repeat customers and their customer IDs.

## System prompt date rule

The model does not know today's date, so the system prompt fixes it (the real clock is never used):

| Phrase | Exact dates |
| --- | --- |
| Today | 2025-10-27 |
| Last week (Monday to Sunday) | 2025-10-20 to 2025-10-26 |
| This month | 2025-10-01 to 2025-10-27 |
| Last month (for comparisons) | 2025-09-01 to 2025-09-30 |

The model converts the merchant's words into these dates before calling a tool. The prompt also tells it to state only numbers that came from the tool result, and to say which questions the data can answer when no tool fits.

## How the one-call limit works

One question allows at most one tool call, enforced three ways in `src/lib/chat.ts` and `src/lib/tools.ts`:

1. **Prompt:** the model is told to call at most one tool, then answer in a few sentences.
2. **Two steps only:** `stopWhen: isStepCount(2)` gives step 1 (call the tool) and step 2 (answer). Step 2 runs with `toolChoice: "none"`, so the model can only write text. The request also sets `parallelToolCalls: false`.
3. **Per-request guard:** each request builds its own tools with a counter. If a model still emits a second call, it is rejected with a clear message and no second metric runs.

If a question needs more than one metric, the model calls the best-fitting tool and tells the merchant what to ask next. "Are repeat customers growing?" returns the count for the current period and suggests comparing with last month, because growth needs two periods.

The tool result is streamed to the client as part of the response, and `src/components/Charts.tsx` currently draws it with plain CSS bars (sales by day, top products, returns by product) or a plain number (repeat customers). No charting library is used.

### Chart shapes (design for the chart build)

Each view shape corresponds to a distinct merchant question and data structure:

| Shape | Metric / Question | Why this shape fits |
| --- | --- | --- |
| **Line** | `salesByDay` ("how were sales last week?") | Continuous daily time series with zero-filled calendar days (`$0` on empty days). A line shows day-to-day trajectory, peaks, and gaps across both short weeks and longer ranges. |
| **Bar** | `topProducts` ("what are our best sellers?") and `returnsByProduct` ("which products got sent back?") | Discrete counts (`quantity` or `returns`) across a small set of products. Bars let a merchant compare products side by side and spot ties or drop-offs immediately. |
| **Table** | Return details ("why are items being returned?" / "show me which orders came back and why") | Row-by-row inspection of individual return events (`order_id`, `product_title`, `return_reason`, `return_date`). An aggregated bar count hides root causes—for example, in Oct 20–26 `Alpine Down Parka` had 3 returns for three different reasons (`Too small` on `#2402`, `Too large` on `#2518`, `Defective` on `#2706`). |
| **Metrics card** | `repeatCustomers` ("are repeat customers growing?") | Single period `count` plus a short list of `customer_ids` (`C-10318`, `C-10442`, ...). There is no series or category breakdown to plot, so a headline number card with the ID list fits best. |

### Antigravity prompt excerpt

> In `src/app/page.tsx` and `src/components/Charts.tsx`, add a loading state while a question and its chart stream in:
> 1. When a `tool-*` message part is in `input-streaming` or `input-available` state, render a matching chart skeleton card inside the same `MetricChart` container (`line`, `bar`, `table`, or `card` placeholder based on the tool name), and when that part transitions to `output-available`, replace the skeleton in that exact spot with the finished chart so the layout doesn't jump.
> 2. While `useChat` `status` is `submitted` (or `streaming` before any assistant parts appear), show a brief `'Looking up your store data…'` status below the conversation.
> 3. Keep `output-error` and chat errors showing inline as before, and avoid duplicating the loading indicator once the chart or text starts rendering.

### Dashboard screenshot

<!-- Save a screenshot of http://localhost:3000 from `npm run dev` (e.g. `docs/dashboard.png`) and link it here before submitting: ![Dashboard chart page](docs/dashboard.png) -->
*(Screenshot pending — run `npm run dev`, capture `http://localhost:3000` with a rendered chart, save it in the repo, and replace this line with `![Dashboard chart page](...)`.)*

## Test results

### Route behaviour (scripted stand-in model, no network)

`npm test` runs the route against a **scripted stand-in model**, not a real LLM. This proves the wiring: the stream is `text/event-stream`, the fixed dates reach the model, the exact dates the tool receives produce the right data, a second tool call is rejected, words or impossible dates never reach a metric function, the key is absent from error responses, and a missing key returns a clear 500. It does **not** show that a real model chooses well; that is the next section.

### The four test questions against the real model

Run `npm run verify -- --write-readme` after filling in `.env.local`. It asks the four questions through the same route logic, compares the tool and exact dates the model chose with the expected ones, checks the returned data against the metric functions, and writes the result between the markers below.

<!-- MODEL-RUN:START -->
Model: `stealth/tinsel-alpha`

### "how were sales last week?" PASS
- Expected: `salesByDay("2025-10-20", "2025-10-26")`
- Model chose: `salesByDay(2025-10-20, 2025-10-26)`; tool calls: 1
- Tool data matches the metric function: yes
- Answer: I'll check your daily sales for last week (Oct 20–26).Last week (Oct 20–26), sales were $0 on Oct 20, $159 on Oct 21, $0 on Oct 22, $238.50 on Oct 23, $0 on Oct 24, $72 on Oct 25, and $74 on Oct 26. Your best day was Thursday, Oct 23.

### "what are our best sellers this month?" PASS
- Expected: `topProducts("2025-10-01", "2025-10-27")`
- Model chose: `topProducts(2025-10-01, 2025-10-27)`; tool calls: 1
- Tool data matches the metric function: yes
- Answer: Your best sellers this month — I'll pull the top products for October 1–27.This month (Oct 1–27), your best sellers are the Alpine Down Parka and Wool Beanie, tied at 4 sold each. Next is the Northridge Insulated Jacket with 3, followed by the Cable Knit Cardigan and Leather Gloves with 2 each.

### "which products got sent back last week?" PASS
- Expected: `returnsByProduct("2025-10-20", "2025-10-26")`
- Model chose: `returnsByProduct(2025-10-20, 2025-10-26)`; tool calls: 1
- Tool data matches the metric function: yes
- Answer: Last week was Oct 20-26 — I'll check which products were returned in that period.Last week (Oct 20–26), 4 items were sent back:
- Alpine Down Parka — 3 returns
- Northridge Insulated Jacket — 1 return

### "are repeat customers growing?" PASS
- Expected: `repeatCustomers("2025-10-01", "2025-10-27")` (also fine: 2025-09-01 to 2025-09-30)
- Model chose: `repeatCustomers(2025-10-01, 2025-10-27)`; tool calls: 1
- Tool data matches the metric function: yes
- Answer: Checking repeat customers for this month (2025-10-01 to 2025-10-27) to see the current count.For this month (2025-10-01 to 2025-10-27), you had 4 repeat customers.

That’s for one period only, so I can’t tell if repeat customers are growing from this alone. You can ask me to check last month (2025-09-01 to 2025-09-30) to compare.

All four checks passed.
<!-- MODEL-RUN:END -->

### What a correct run should show

Computed from the metric functions over the CSV, so these are the values the tool results must match.

**"how were sales last week?"** → `salesByDay("2025-10-20", "2025-10-26")`

| Day | Sales |
| --- | --- |
| 2025-10-20 | $0.00 |
| 2025-10-21 | $159.00 |
| 2025-10-22 | $0.00 |
| 2025-10-23 | $238.50 |
| 2025-10-24 | $0.00 |
| 2025-10-25 | $72.00 |
| 2025-10-26 | $74.00 |

**"what are our best sellers this month?"** → `topProducts("2025-10-01", "2025-10-27")`

| Rank | Product | Units |
| --- | --- | --- |
| 1 | Alpine Down Parka | 4 |
| 2 | Wool Beanie | 4 |
| 3 | Northridge Insulated Jacket | 3 |
| 4 | Cable Knit Cardigan | 2 |
| 5 | Leather Gloves | 2 |

Four products tie at 2 units for the last two places (Cable Knit Cardigan, Leather Gloves, Merino Crew Sweater, Selvedge Slim Jeans). Ties break alphabetically, so the first two make the top 5.

**"which products got sent back last week?"** → `returnsByProduct("2025-10-20", "2025-10-26")`

| Product | Returned items |
| --- | --- |
| Alpine Down Parka | 3 |
| Northridge Insulated Jacket | 1 |

Filtered on `return_date`. The Utility Chino return dated 2025-10-27 falls outside the range.

**"are repeat customers growing?"** → `repeatCustomers("2025-10-01", "2025-10-27")` (last month, 2025-09-01 to 2025-09-30, is also acceptable)

4 repeat customers this month: C-10318, C-10442, C-10642, C-10771. The answer should suggest comparing with last month rather than claim growth from one number.

## Deployment note

The route reads `data/shopify_order_history_may_oct_2025.csv` at request time. `next.config.ts` lists it under `outputFileTracingIncludes` so deployments such as Vercel ship the file with the route. On Vercel, set `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` under Environment Variables.

---

## Part 1: the four metric functions

Four merchant metrics computed from one dataset: the store order history for May to October 2025 (`data/shopify_order_history_may_oct_2025.csv`, 28 line items, loaded in full: nothing trimmed, sampled or invented, returned items kept).

Next.js + TypeScript. The metric code is in `src/lib/metrics.ts`.

```bash
npm install
npm run report   # prints each function for 20 to 26 October 2025
npm test         # 7 tests, expected values worked out by hand from the CSV
```

### Metrics and why a merchant needs them

Every function takes an exact `start` and `end` date as `YYYY-MM-DD` (both inclusive). Anything else, such as "last week", throws an error.

| Function | What it returns | Why a merchant needs it |
| --- | --- | --- |
| `salesByDay(start, end)` | Sum of `line_total` per calendar day by `order_date`. Returned items still count as sales. Days with no orders show 0. | Shows daily revenue rhythm and slow days, so promotions and staffing can be timed. Returns are reported separately, so gross sales stay comparable. |
| `topProducts(start, end, limit = 5)` | Products ranked by units sold (`quantity`), top 5 by default. Ties break alphabetically. | Tells you what to restock, feature and bundle, and which products are not moving. |
| `repeatCustomers(start, end)` | Count and list of distinct `customer_id` with `is_repeat_customer = true` on orders in the range. | Repeat buyers cost less to win than new ones. Tracking them shows whether loyalty is growing. |
| `returnsByProduct(start, end)` | Returned items grouped by `product_title`, filtered on `return_date` (when the return happened), not `order_date`. | Pinpoints products with fit, quality or listing problems, and lines returns up with the period the refund cost you money. |

### Date rule

"Today" is **fixed at 27 October 2025**. The system clock is never used.

- **Last week** = Monday to Sunday, **2025-10-20 to 2025-10-26**
- **This month** = **2025-10-01 to 2025-10-27**

These live as constants in `src/lib/reporting-periods.ts`, used only by the report script. The metric functions never see the labels, only exact dates.

### Terminal output, 20 to 26 October 2025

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

### Instruction excerpt

> Write four functions, one per metric, each taking an exact start date and end date: salesByDay (sum of line_total per calendar day, returned items still counted as sales), topProducts (ranked by quantity, default top 5), repeatCustomers (distinct customer_id), returnsByProduct (count returned items grouped by product_title, filtered on return_date, not order_date). No function may read words like 'last week'.

### What I changed or rejected

Rejected natural-language dates, so words throw an error instead of being guessed, and rejected netting refunds out of `salesByDay`. Changed the scaffold by removing the Google Fonts layout, and I read "repeat customers" as the dataset's own `is_repeat_customer` flag.

