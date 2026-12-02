// Shared date helpers. Single source of truth for YYYY-MM-DD month bounds,
// replacing the duplicated (and December-bug-prone) inline logic that used to
// live in db/transactions.ts and app/(tabs)/transactions.tsx.

export interface MonthBounds {
  /** First day of the month, inclusive. */
  startDate: string;
  /** First day of the next month, exclusive. Handles December wrap. */
  endDate: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Inclusive start / exclusive end bounds for a given year & 0-based month. */
export function getMonthBounds(year: number, month: number): MonthBounds {
  // The Date constructor normalizes out-of-range months (e.g. 12 → Jan next
  // year), so December wrap is handled automatically.
  const start = new Date(year, month, 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  return { startDate: formatYmd(start), endDate: formatYmd(end) };
}

/** Format a Date as local YYYY-MM-DD. */
export function formatYmd(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Today's date as local YYYY-MM-DD. */
export function todayYmd(): string {
  return formatYmd(new Date());
}
