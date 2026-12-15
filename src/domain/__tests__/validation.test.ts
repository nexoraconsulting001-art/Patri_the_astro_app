import { hasErrors, isValidDate, validateBirthForm, type BirthForm } from '../validation';

const ok: BirthForm = { name: 'Ananya', mobile: '', date: '1995-08-21', time: '06:45', timeUnknown: false, place: 'Pune, Maharashtra', placeId: 1259229, lat: 18.5196, lon: 73.8554, timeZone: 'Asia/Kolkata', gender: 'female' };
const now = new Date('2026-12-15T00:00:00Z');

describe('P1-06 birth details validation', () => {
  it('accepts a complete form', () => {
    expect(validateBirthForm(ok, now)).toEqual({});
  });
  it('gives a message per missing field', () => {
    const e = validateBirthForm({ ...ok, date: '', time: '', place: '', placeId: null, lat: null, lon: null, timeZone: null }, now);
    expect(e).toEqual({ date: 'err.dateRequired', time: 'err.timeRequired', place: 'err.placeRequired' });
    expect(hasErrors(e)).toBe(true);
  });
  it('rejects impossible and future dates', () => {
    expect(validateBirthForm({ ...ok, date: '1995-02-30' }, now).date).toBe('err.dateInvalid');
    expect(validateBirthForm({ ...ok, date: '2030-01-01' }, now).date).toBe('err.dateFuture');
    expect(validateBirthForm({ ...ok, date: '21-08-1995' }, now).date).toBe('err.dateInvalid');
  });
  it('accepts 29 February only in leap years', () => {
    expect(isValidDate('2000-02-29')).toBe(true);
    expect(isValidDate('1900-02-29')).toBe(false);
  });
  it('rejects a bad time but allows unknown time', () => {
    expect(validateBirthForm({ ...ok, time: '24:00' }, now).time).toBe('err.timeInvalid');
    expect(validateBirthForm({ ...ok, time: '', timeUnknown: true }, now)).toEqual({});
  });
  it('treats mobile as optional but checks its format when given', () => {
    expect(validateBirthForm({ ...ok, mobile: '' }, now).mobile).toBeUndefined();
    expect(validateBirthForm({ ...ok, mobile: '+91 98765 43210' }, now).mobile).toBeUndefined();
    expect(validateBirthForm({ ...ok, mobile: '12345' }, now).mobile).toBe('err.mobileInvalid');
  });
  it('P1-06: a typed place that was not chosen from the list is refused', () => {
    expect(validateBirthForm({ ...ok, place: 'Puneeee', placeId: null, lat: null, lon: null, timeZone: null }, now).place).toBe('err.placePick');
  });
  it('requires name and gender', () => {
    expect(validateBirthForm({ ...ok, name: ' ', gender: '' }, now)).toEqual({ name: 'err.nameRequired', gender: 'err.genderRequired' });
  });
});
