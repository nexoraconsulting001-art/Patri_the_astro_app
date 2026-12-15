/** Converts between picker Date objects and the stored strings (YYYY-MM-DD, HH:MM), in local wall time. */
const pad = (n: number) => String(n).padStart(2, '0');

export function toDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toTimeString(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Date for the picker to open on: the stored value, or a sensible default. */
export function pickerDate(mode: 'date' | 'time', value: string, fallback: Date): Date {
  if (mode === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0);
  }
  if (mode === 'time' && /^\d{2}:\d{2}$/.test(value)) {
    const [h, min] = value.split(':').map(Number);
    const r = new Date(fallback);
    r.setHours(h, min, 0, 0);
    return r;
  }
  return fallback;
}

/** Display form shown on the field, e.g. "21 Aug 1995" or "6:45 AM". */
export function displayValue(mode: 'date' | 'time', value: string, locale: string): string {
  if (!value) return '';
  const d = pickerDate(mode, value, new Date(2000, 0, 1, 12, 0));
  return mode === 'date'
    ? d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
    : d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
}
