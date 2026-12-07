/**
 * Date rule. "Today" is FIXED at 27 October 2025 (not the system clock).
 * These constants exist only so the report script and README use exact dates.
 * The metric functions never see the labels, only the YYYY-MM-DD strings.
 */
export const TODAY = "2025-10-27";

export const LAST_WEEK = { start: "2025-10-20", end: "2025-10-26" }; // Mon to Sun
export const THIS_MONTH = { start: "2025-10-01", end: "2025-10-27" }; // 1st to today
