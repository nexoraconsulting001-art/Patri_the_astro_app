import { displayValue, pickerDate, toDateString, toTimeString } from '../dateFormat';

describe('picker value conversion', () => {
  it('stores dates as YYYY-MM-DD and times as 24-hour HH:MM', () => {
    expect(toDateString(new Date(1995, 7, 21, 23, 30))).toBe('1995-08-21');
    expect(toTimeString(new Date(2000, 0, 1, 6, 5))).toBe('06:05');
    expect(toTimeString(new Date(2000, 0, 1, 18, 45))).toBe('18:45');
  });
  it('opens the picker on the stored value, or the default when empty', () => {
    const fallback = new Date(1995, 0, 1, 12, 0);
    expect(toDateString(pickerDate('date', '1995-08-21', fallback))).toBe('1995-08-21');
    expect(toTimeString(pickerDate('time', '06:45', fallback))).toBe('06:45');
    expect(pickerDate('date', '', fallback)).toBe(fallback);
  });
  it('round-trips 29 February and midnight', () => {
    expect(toDateString(pickerDate('date', '2000-02-29', new Date()))).toBe('2000-02-29');
    expect(toTimeString(pickerDate('time', '00:00', new Date()))).toBe('00:00');
  });
  it('shows a readable value', () => {
    expect(displayValue('date', '1995-08-21', 'en-IN')).toMatch(/21.*Aug.*1995/);
    expect(displayValue('time', '', 'en-IN')).toBe('');
  });
});
