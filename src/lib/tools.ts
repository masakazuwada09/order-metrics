import { tool, type ToolSet } from "ai";
import { z } from "zod";
import { assertRange } from "./dates";
import { repeatCustomers, returnsByProduct, salesByDay, topProducts } from "./metrics";
import {
  END_PARAM,
  REPEAT_CUSTOMERS_DESCRIPTION,
  RETURNS_DESCRIPTION,
  SALES_BY_DAY_DESCRIPTION,
  START_PARAM,
  TOP_PRODUCTS_DESCRIPTION,
} from "./tool-descriptions";

/** Exact dates only. Words such as "last week" fail validation. */
const isoDate = (description: string) =>
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use an exact date in YYYY-MM-DD format, not words")
    .describe(description);

const dateRange = z.object({ start: isoDate(START_PARAM), end: isoDate(END_PARAM) });

export type MetricName = "salesByDay" | "topProducts" | "repeatCustomers" | "returnsByProduct";

/** What the client receives, so a chart can be drawn from it. */
export interface MetricResult<T = unknown> {
  metric: MetricName;
  start: string;
  end: string;
  data: T;
}

/**
 * Builds the four tools for ONE chat request. A per-request counter lets only
 * the first tool call run; any further call in the same request is rejected.
 */
export function createTools(): ToolSet {
  let calls = 0;

  function once<T>(metric: MetricName, start: string, end: string, run: (s: string, e: string) => T): MetricResult<T> {
    if (calls >= 1) {
      throw new Error("Only one metric lookup is allowed per question. Tell the merchant what else they can ask next.");
    }
    calls += 1;
    const [s, e] = assertRange(start, end); // clear error for impossible dates
    return { metric, start: s, end: e, data: run(s, e) };
  }

  return {
    salesByDay: tool({
      description: SALES_BY_DAY_DESCRIPTION,
      inputSchema: dateRange,
      execute: async ({ start, end }) => once("salesByDay", start, end, salesByDay),
    }),
    topProducts: tool({
      description: TOP_PRODUCTS_DESCRIPTION,
      inputSchema: dateRange,
      execute: async ({ start, end }) => once("topProducts", start, end, (s, e) => topProducts(s, e)),
    }),
    repeatCustomers: tool({
      description: REPEAT_CUSTOMERS_DESCRIPTION,
      inputSchema: dateRange,
      execute: async ({ start, end }) => once("repeatCustomers", start, end, repeatCustomers),
    }),
    returnsByProduct: tool({
      description: RETURNS_DESCRIPTION,
      inputSchema: dateRange,
      execute: async ({ start, end }) => once("returnsByProduct", start, end, returnsByProduct),
    }),
  };
}
