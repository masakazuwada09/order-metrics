import assert from "node:assert/strict";
import test from "node:test";
import { loadOrders } from "../src/lib/orders";
import { repeatCustomers, returnsByProduct, salesByDay, topProducts } from "../src/lib/metrics";

const [S, E] = ["2025-10-20", "2025-10-26"];

test("every CSV row is loaded, returned items included", () => {
  const rows = loadOrders();
  assert.equal(rows.length, 28);
  assert.equal(rows.filter((r) => r.returned).length, 8);
});

test("salesByDay: sums line_total per day; returned items still count", () => {
  const out = Object.fromEntries(salesByDay(S, E).map((d) => [d.date, d.sales]));
  assert.deepEqual(out, {
    "2025-10-20": 0,
    "2025-10-21": 159,
    "2025-10-22": 0,
    "2025-10-23": 238.5,
    "2025-10-24": 0,
    "2025-10-25": 72,
    "2025-10-26": 74, // order #3102 was later returned, still counted
  });
});

test("salesByDay: whole-dataset total equals the CSV line_total sum", () => {
  const total = salesByDay("2025-05-01", "2025-10-31").reduce((a, d) => a + d.sales, 0);
  assert.equal(Math.round(total * 100), 309_835); // $3,098.35, summed independently of the loader
});

test("topProducts: ranked by quantity, default 5", () => {
  const out = topProducts(S, E);
  assert.equal(out.length, 5);
  assert.deepEqual(out[0], { rank: 1, product_title: "Wool Beanie", quantity: 3 });
  assert.deepEqual(out.slice(1).map((p) => p.product_title), [
    "Alpine Down Parka",
    "Leather Gloves",
    "Northridge Insulated Jacket",
    "Utility Chino",
  ]);
  assert.equal(topProducts(S, E, 2).length, 2);
});

test("repeatCustomers: distinct customer_id", () => {
  assert.deepEqual(repeatCustomers(S, E), { count: 2, customer_ids: ["C-10642", "C-10771"] });
});

test("returnsByProduct: filters on return_date, not order_date", () => {
  assert.deepEqual(returnsByProduct(S, E), [
    { product_title: "Alpine Down Parka", returns: 3 },
    { product_title: "Northridge Insulated Jacket", returns: 1 },
  ]);
  // Order #3102 returned on 2025-10-27 is outside the range...
  assert.ok(!returnsByProduct(S, E).some((r) => r.product_title === "Utility Chino"));
  // ...and appears when the return_date falls inside it.
  assert.deepEqual(returnsByProduct("2025-10-27", "2025-10-27"), [
    { product_title: "Utility Chino", returns: 1 },
  ]);
  // Order #1188 was placed in May but returned 2025-07-08.
  assert.deepEqual(returnsByProduct("2025-07-08", "2025-07-08"), [
    { product_title: "Harbor Rain Shell", returns: 1 },
  ]);
});

test("functions reject words instead of dates", () => {
  for (const fn of [salesByDay, topProducts, repeatCustomers, returnsByProduct]) {
    assert.throws(() => fn("last week", "today"), /YYYY-MM-DD/);
  }
  assert.throws(() => salesByDay("2025-02-30", "2025-03-01"), /real calendar date/);
  assert.throws(() => salesByDay("2025-10-26", "2025-10-20"), /after end date/);
});
