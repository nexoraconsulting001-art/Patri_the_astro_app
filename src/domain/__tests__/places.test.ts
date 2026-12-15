import data from '@/data/places.generated.json';
import { buildIndex, normalise, placeLabel, searchPlaces, type PlaceData } from '../places';

const index = buildIndex(data as unknown as PlaceData);
const names = (q: string) => searchPlaces(index, q).map((p) => `${p.name}|${p.region}|${p.countryCode}`);

describe('GeoNames place list', () => {
  it('credits GeoNames under CC BY 4.0', () => {
    expect((data as { attribution: string }).attribution).toMatch(/GeoNames.*CC BY 4\.0/);
  });
  it('keeps small Indian towns and only larger places abroad', () => {
    const d = data as unknown as PlaceData;
    expect(d.rows.length).toBeGreaterThan(30000);
    expect(d.rows.every((r) => r[4] === 'IN' || r[6] >= 15000)).toBe(true);
    expect(d.rows.filter((r) => r[4] === 'IN').length).toBeGreaterThan(7000);
  });
});

describe('place search', () => {
  it('finds Pune with coordinates and the India time zone', () => {
    const [pune] = searchPlaces(index, 'Pune');
    expect(pune.name).toBe('Pune');
    expect(pune.region).toBe('Maharashtra');
    expect(pune.timeZone).toBe('Asia/Kolkata');
    expect(pune.lat).toBeCloseTo(18.52, 1);
    expect(pune.lon).toBeCloseTo(73.86, 1);
  });
  it('matches the start of the name, ignoring case and accents', () => {
    expect(names('varan')[0]).toBe('Varanasi|Uttar Pradesh|IN');
    expect(normalise('São Paulo')).toBe('sao paulo');
    expect(names('sao paulo')[0]).toMatch(/^São Paulo\|.*\|BR$/);
  });
  it('narrows same-name places by state after a comma', () => {
    // GeoNames spells the Bihar town "Aurangābād"; accents are ignored when searching.
    const exact = searchPlaces(index, 'Aurangabad').filter((p) => normalise(p.name) === 'aurangabad');
    expect(exact.map((p) => p.region).sort()).toEqual(['Bihar', 'Maharashtra']);
    expect(searchPlaces(index, 'Aurangabad, Bihar')[0].region).toBe('Bihar');
    expect(searchPlaces(index, 'Aurangabad, Maharashtra')[0].region).toBe('Maharashtra');
  });
  it('finds births abroad with their own time zone', () => {
    const [london] = searchPlaces(index, 'London, United Kingdom');
    expect(london.timeZone).toBe('Europe/London');
    const [ny] = searchPlaces(index, 'New York');
    expect(ny.timeZone).toBe('America/New_York');
  });
  it('needs at least 2 letters and caps the list', () => {
    expect(searchPlaces(index, 'p')).toEqual([]);
    expect(searchPlaces(index, 'ra').length).toBeLessThanOrEqual(8);
  });
  it('labels Indian places without the country', () => {
    expect(placeLabel({ name: 'Pune', region: 'Maharashtra', country: 'India', countryCode: 'IN' })).toBe('Pune, Maharashtra');
    expect(placeLabel({ name: 'London', region: 'England', country: 'United Kingdom', countryCode: 'GB' })).toBe('London, England, United Kingdom');
  });
});
