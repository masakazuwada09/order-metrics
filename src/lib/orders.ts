import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";

export interface OrderLine {
  order_id: string;
  line_item_id: string;
  order_date: string;
  customer_id: string;
  is_repeat_customer: boolean;
  product_id: string;
  product_title: string;
  product_category: string;
  variant: string;
  quantity: number;
  unit_price: number;
  discount_amount: number;
  /** Stored in integer cents to avoid floating-point drift when summing. */
  line_total_cents: number;
  sales_channel: string;
  fulfillment_status: string;
  returned: boolean;
  return_date: string | null;
  return_reason: string | null;
  refund_amount: number | null;
}

export const DATA_FILE = path.join(
  process.cwd(),
  "data",
  "shopify_order_history_may_oct_2025.csv",
);

const toCents = (s: string) => Math.round(Number(s) * 100);
const orNull = (s: string) => (s === "" ? null : s);

let cache: OrderLine[] | null = null;

/** Loads every row of the CSV. No filtering, trimming or sampling happens here. */
export function loadOrders(file: string = DATA_FILE): OrderLine[] {
  if (cache && file === DATA_FILE) return cache;
  const text = fs.readFileSync(file, "utf8");
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });
  if (parsed.errors.length) {
    throw new Error(`CSV parse error: ${parsed.errors[0].message}`);
  }
  const rows: OrderLine[] = parsed.data.map((r) => ({
    order_id: r.order_id,
    line_item_id: r.line_item_id,
    order_date: r.order_date,
    customer_id: r.customer_id,
    is_repeat_customer: r.is_repeat_customer === "true",
    product_id: r.product_id,
    product_title: r.product_title,
    product_category: r.product_category,
    variant: r.variant,
    quantity: Number(r.quantity),
    unit_price: Number(r.unit_price),
    discount_amount: Number(r.discount_amount),
    line_total_cents: toCents(r.line_total),
    sales_channel: r.sales_channel,
    fulfillment_status: r.fulfillment_status,
    returned: r.returned === "true",
    return_date: orNull(r.return_date),
    return_reason: orNull(r.return_reason),
    refund_amount: r.refund_amount === "" ? null : Number(r.refund_amount),
  }));
  if (file === DATA_FILE) cache = rows;
  return rows;
}
