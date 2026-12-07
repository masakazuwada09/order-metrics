/**
 * Strict ISO date handling. Metric functions accept ONLY exact YYYY-MM-DD
 * strings. Phrases such as "last week" are rejected, never interpreted.
 */
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function assertIsoDate(value: unknown, label: string): string {
  if (typeof value !== "string" || !ISO.test(value)) {
    throw new Error(
      `${label} must be an exact date in YYYY-MM-DD format, received: ${JSON.stringify(value)}`,
    );
  }
  const [, y, m, d] = ISO.exec(value)!;
  const probe = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (
    probe.getUTCFullYear() !== Number(y) ||
    probe.getUTCMonth() !== Number(m) - 1 ||
    probe.getUTCDate() !== Number(d)
  ) {
    throw new Error(`${label} is not a real calendar date: ${value}`);
  }
  return value;
}

export function assertRange(start: unknown, end: unknown): [string, string] {
  const s = assertIsoDate(start, "start date");
  const e = assertIsoDate(end, "end date");
  if (s > e) throw new Error(`start date ${s} is after end date ${e}`);
  return [s, e];
}

/** Inclusive range test; ISO strings compare correctly as text. */
export const inRange = (day: string, start: string, end: string) =>
  day >= start && day <= end;

/** Every calendar day from start to end inclusive (UTC, no DST effects). */
export function eachDay(start: string, end: string): string[] {
  const days: string[] = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  const stop = new Date(`${end}T00:00:00Z`);
  while (cursor <= stop) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}
