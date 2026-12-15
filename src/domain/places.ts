/**
 * Offline place search over the GeoNames city list (src/data/places.generated.json).
 * Every result carries latitude, longitude and its IANA time zone, which the
 * Phase 2 engine needs (with the historical offset for the birth date).
 * Data © GeoNames, CC BY 4.0: the credit is shown under the place field.
 */
export interface Place {
  id: number;
  name: string;
  region: string;
  country: string;
  countryCode: string;
  lat: number;
  lon: number;
  timeZone: string;
  population: number;
}

export interface PlaceData {
  countries: Record<string, string>;
  regions: string[];
  timeZones: string[];
  rows: [number, string, number, number, string, number, number, number][];
}

interface IndexedPlace {
  place: Place;
  key: string; // normalised name
  full: string; // normalised "name region country"
}

export interface PlaceIndex {
  items: IndexedPlace[];
}

export const PLACE_ATTRIBUTION = 'Place data © GeoNames (geonames.org), CC BY 4.0';

/** Lower case, no accents, single spaces: "São Paulo" -> "sao paulo". */
export function normalise(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function buildIndex(data: PlaceData): PlaceIndex {
  const items = data.rows.map(([id, name, lat, lon, cc, regionIdx, population, tzIdx]) => {
    const place: Place = {
      id, name, lat, lon, population,
      countryCode: cc,
      country: data.countries[cc] ?? cc,
      region: data.regions[regionIdx] ?? '',
      timeZone: data.timeZones[tzIdx],
    };
    return { place, key: normalise(name), full: normalise(`${name} ${place.region} ${place.country}`) };
  });
  return { items };
}

/**
 * Ranks: exact name, then name starts with the query, then a word in the name starts with it.
 * Text after a comma narrows by region or country ("Aurangabad, Bihar").
 * Ties go to India first, then larger population. Needs 2+ letters.
 */
export function searchPlaces(index: PlaceIndex, query: string, limit = 8): Place[] {
  const [namePart, ...rest] = query.split(',');
  const q = normalise(namePart);
  const narrow = normalise(rest.join(' '));
  if (q.length < 2) return [];
  const scored: { p: Place; s: number }[] = [];
  for (const it of index.items) {
    let s: number;
    if (it.key === q) s = 0;
    else if (it.key.startsWith(q)) s = 1;
    else if (it.key.includes(` ${q}`)) s = 2;
    else continue;
    if (narrow && !it.full.includes(narrow)) continue;
    scored.push({ p: it.place, s });
  }
  scored.sort((a, b) => a.s - b.s || Number(b.p.countryCode === 'IN') - Number(a.p.countryCode === 'IN') || b.p.population - a.p.population);
  return scored.slice(0, limit).map((x) => x.p);
}

export function placeLabel(p: Pick<Place, 'name' | 'region' | 'country' | 'countryCode'>): string {
  return [p.name, p.region, p.countryCode === 'IN' ? '' : p.country].filter(Boolean).join(', ');
}

let cached: Promise<PlaceIndex> | null = null;

/** Loads the city list once, as its own bundle chunk, the first time a place field is used. */
export function loadPlaceIndex(): Promise<PlaceIndex> {
  if (!cached) {
    cached = import('@/data/places.generated.json').then((m) => buildIndex(((m as { default?: unknown }).default ?? m) as PlaceData));
  }
  return cached;
}
