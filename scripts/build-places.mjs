// Builds src/data/places.generated.json from the GeoNames cities-1000 dump bundled in
// the pinned npm package i18n-cities (MIT code; data © GeoNames, CC BY 4.0).
// Keeps every Indian place with 1,000+ people and every place elsewhere with 15,000+.
// Run: node scripts/build-places.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const pkgDir = join(process.cwd(), 'node_modules', 'i18n-cities');
const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
const src = readFileSync(join(pkgDir, 'dist/data/cities-1000.js'), 'utf8');
const start = src.indexOf("JSON.parse('") + "JSON.parse('".length;
const end = src.lastIndexOf("')");
const data = JSON.parse(src.slice(start, end).replace(/\\'/g, "'").replace(/\\\\/g, '\\'));

const WORLD_MIN_POPULATION = 15000;
const round = (n) => Math.round(n * 10000) / 10000;

const tz = [];
const tzIndex = new Map();
const regions = [];
const regionIndex = new Map();
const idx = (list, map, v) => {
  if (!map.has(v)) {
    map.set(v, list.length);
    list.push(v);
  }
  return map.get(v);
};

const rows = [];
const usedCountries = new Set();
for (const [id, name, lat, lon, cc, admin1, pop, zone] of data.cities) {
  if (!zone) continue;
  if (cc !== 'IN' && pop < WORLD_MIN_POPULATION) continue;
  const region = data.regions[`${cc}.${admin1}`] ?? '';
  usedCountries.add(cc);
  rows.push([id, name, round(lat), round(lon), cc, idx(regions, regionIndex, region), pop, idx(tz, tzIndex, zone)]);
}
rows.sort((a, b) => b[6] - a[6]);

const countries = Object.fromEntries([...usedCountries].sort().map((cc) => [cc, data.countries[cc] ?? cc]));
const out = {
  source: `GeoNames cities1000 via i18n-cities ${pkg.version}`,
  attribution: 'Place data © GeoNames (geonames.org), licensed under CC BY 4.0',
  rule: `India: population >= 1000; elsewhere: population >= ${WORLD_MIN_POPULATION}`,
  fields: ['geonameId', 'name', 'lat', 'lon', 'countryCode', 'regionIndex', 'population', 'timeZoneIndex'],
  countries,
  regions,
  timeZones: tz,
  rows,
};
writeFileSync('src/data/places.generated.json', JSON.stringify(out));
console.log(`places: ${rows.length} (India ${rows.filter((r) => r[4] === 'IN').length}), time zones: ${tz.length}`);
