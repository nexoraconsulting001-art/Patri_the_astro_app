/**
 * All day and week boundaries in Patri follow India Standard Time (UTC+05:30),
 * whatever the device's own time zone is.
 */
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Calendar day in IST as YYYY-MM-DD. */
export function istDayKey(now: Date | number): string {
  const t = typeof now === 'number' ? now : now.getTime();
  return new Date(t + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** The Monday (IST) that starts the week containing `now`, as YYYY-MM-DD. */
export function istWeekStartKey(now: Date | number): string {
  const t = typeof now === 'number' ? now : now.getTime();
  const shifted = new Date(t + IST_OFFSET_MS);
  const dow = shifted.getUTCDay(); // 0 = Sunday
  const daysSinceMonday = (dow + 6) % 7;
  return new Date(shifted.getTime() - daysSinceMonday * DAY_MS).toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday, in IST. */
export function istWeekday(now: Date | number): number {
  const t = typeof now === 'number' ? now : now.getTime();
  return new Date(t + IST_OFFSET_MS).getUTCDay();
}
