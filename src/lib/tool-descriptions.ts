/**
 * Merchant-worded tool descriptions. These are what the model reads to decide
 * which tool matches a merchant's question, so they use merchant phrasing and
 * state clearly which date each tool filters on.
 */

export const RETURNS_DESCRIPTION =
  'Shows which products customers sent back, and how many of each, during a date range. ' +
  'Use it when a merchant asks what got returned, which items come back most, or what returns piled up over a period, ' +
  'for example "what was returned last week?", "which products are getting sent back?" or "how many returns did we get this month?". ' +
  "The dates are the days the returns happened (when the item came back), not the days the orders were placed. " +
  "An order from months ago counts if it was returned inside the range. " +
  "Needs an exact start date and end date in YYYY-MM-DD format. " +
  'Turn phrases like "last week" into exact dates before calling, and never pass words. ' +
  "Returns a list of product names with the number of returned items for each.";

export const SALES_BY_DAY_DESCRIPTION =
  "Shows how much money the store took in each day of a date range. " +
  'Use it for questions like "how were sales last week?", "what did we sell each day this month?" or "which day was our best?". ' +
  "Days are the dates orders were placed. " +
  "Items that were later returned are still counted, and refunds are not subtracted, so this is sales as first rung up, not net of returns. " +
  "For a merchant asking what was sent back or how much was refunded, use the returns tool instead. " +
  "Needs an exact start date and end date in YYYY-MM-DD format, " +
  'so turn phrases like "last week" into exact dates before calling. ' +
  "Returns one total per calendar day, including days with no sales (shown as 0).";

export const TOP_PRODUCTS_DESCRIPTION =
  "Shows which products sold the most units in a date range, best seller first. " +
  'Use it for questions like "what are our best sellers?", "what\'s moving this month?" or "what should I restock?". ' +
  "Counts units from orders placed in the range, and returned items still count as sold. " +
  "For questions about which products get sent back, use the returns tool instead. " +
  "Needs an exact start date and end date in YYYY-MM-DD format. " +
  "Returns the top 5 products by default, each with its units sold.";

export const REPEAT_CUSTOMERS_DESCRIPTION =
  "Shows how many repeat customers (people who have bought from the store before) placed orders in a date range, and who they are. " +
  'Use it for questions like "how many returning customers did we get this month?", "are people coming back?" or "are repeat customers growing?". ' +
  "It gives the count for one period only, not a trend. " +
  "To judge growth, the merchant needs to compare two periods, so answer with the period asked about and suggest comparing it with the one before. " +
  "Each customer is counted once, however many orders they placed. " +
  "Counts by the date orders were placed. " +
  "It does not cover returned items or refunds. " +
  "Needs an exact start date and end date in YYYY-MM-DD format, " +
  'so turn phrases like "this month" into exact dates before calling. ' +
  "Returns the number of repeat customers and their customer IDs.";

export const START_PARAM = "First day of the range, YYYY-MM-DD, inclusive.";
export const END_PARAM = "Last day of the range, YYYY-MM-DD, inclusive.";
