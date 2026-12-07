import { assertRange, eachDay, inRange } from "./dates";
import { loadOrders } from "./orders";

const money = (cents: number) => Math.round(cents) / 100;

/**
 * Sales per calendar day. Sums line_total by order_date.
 * Returned items are still counted as sales (refunds are not netted out).
 * Every calendar day in the range appears; days with no orders show 0.
 */
export function salesByDay(start: string, end: string) {
  const [s, e] = assertRange(start, end);
  const totals = new Map<string, number>(eachDay(s, e).map((d) => [d, 0]));
  for (const row of loadOrders()) {
    if (inRange(row.order_date, s, e)) {
      totals.set(row.order_date, totals.get(row.order_date)! + row.line_total_cents);
    }
  }
  return [...totals].map(([date, cents]) => ({ date, sales: money(cents) }));
}

/**
 * Products ranked by units sold (sum of quantity) by order_date.
 * Returned items are kept. Ties are broken alphabetically by product_title
 * so the ranking is deterministic.
 */
export function topProducts(start: string, end: string, limit = 5) {
  const [s, e] = assertRange(start, end);
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error(`limit must be a positive integer, received: ${limit}`);
  }
  const units = new Map<string, number>();
  for (const row of loadOrders()) {
    if (inRange(row.order_date, s, e)) {
      units.set(row.product_title, (units.get(row.product_title) ?? 0) + row.quantity);
    }
  }
  return [...units]
    .map(([product_title, quantity]) => ({ product_title, quantity }))
    .sort((a, b) => b.quantity - a.quantity || a.product_title.localeCompare(b.product_title))
    .slice(0, limit)
    .map((p, i) => ({ rank: i + 1, ...p }));
}

/**
 * Distinct repeat customers: distinct customer_id among line items placed in
 * the range where the data marks is_repeat_customer = true.
 */
export function repeatCustomers(start: string, end: string) {
  const [s, e] = assertRange(start, end);
  const ids = new Set<string>();
  for (const row of loadOrders()) {
    if (inRange(row.order_date, s, e) && row.is_repeat_customer) {
      ids.add(row.customer_id);
    }
  }
  const customer_ids = [...ids].sort();
  return { count: customer_ids.length, customer_ids };
}

/**
 * Returned items grouped by product_title. Filtered on return_date (when the
 * return happened), NOT order_date. Counts returned line items (every returned
 * line in this dataset has quantity 1, so items = lines).
 */
export function returnsByProduct(start: string, end: string) {
  const [s, e] = assertRange(start, end);
  const counts = new Map<string, number>();
  for (const row of loadOrders()) {
    if (row.returned && row.return_date && inRange(row.return_date, s, e)) {
      counts.set(row.product_title, (counts.get(row.product_title) ?? 0) + 1);
    }
  }
  return [...counts]
    .map(([product_title, returns]) => ({ product_title, returns }))
    .sort((a, b) => b.returns - a.returns || a.product_title.localeCompare(b.product_title));
}
