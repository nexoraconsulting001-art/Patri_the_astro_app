# Patri

Vedic astrology app: chart-grounded answers and the Ram–Krishna Samvad. One Expo (React Native + TypeScript) codebase for Android, iOS and web.

**Status: Phase 1 (app structure).** Every screen, the navigation, the data models and the question-bank rules are in place. All astrology numbers, sign-in, answers and payments are placeholders, and every such screen shows a "Sample data" mark.

## Run it

```bash
npm ci
npm run web          # dev server in the browser
npm start            # Expo dev server for Android / iOS (Expo Go)
```

## Test it

```bash
npm run lint && npm run typecheck
npm test             # unit tests (Jest)
npm run build:web    # export the website to dist/
npx playwright test  # end-to-end tests in Chromium, phone and desktop sizes
```

GitHub Actions runs all of this on every push; see `.github/workflows/ci.yml`. Deploys are blocked unless every test passes. Deployment steps: [deploy/DEPLOY.md](deploy/DEPLOY.md).

## Where things are

| Path | What |
|---|---|
| `src/app/` | Screens and navigation (Expo Router). `(app)/` needs sign-in; `(app)/(tabs)/` is the bottom bar. |
| `src/domain/` | Data models and real rules that need nothing external: question bank, validation, pricing, IST dates. |
| `src/services/` | Service interfaces and the Phase 1 placeholders. Each later phase swaps one in `src/services/index.ts`. |
| `src/state/` | App state. With accounts on, the server keeps it (`engine/patri_engine/accounts/`); otherwise it stays on the device. |
| `src/i18n/` | English and Hindi text. Sanskrit verses are never translated. |
| `src/config/features.ts` | Switches: `EXPO_PUBLIC_ACCOUNTS`, `EXPO_PUBLIC_ENABLE_PHONE_OTP`, `EXPO_PUBLIC_ENABLE_APPLE_SIGNIN` (all off by default). |
| `e2e/` | Playwright tests for P1-01 to P1-14. |
| `deploy/`, `Dockerfile`, `docker-compose.yml` | Web deploy for personal-vm (project `patri`, port 8160). |

## Place data

Birth places come from the GeoNames city list (every Indian place with 1,000+ people, and places elsewhere with 15,000+), with coordinates and IANA time zone. It is offline: `src/data/places.generated.json`, rebuilt with `node scripts/build-places.mjs` from the pinned `i18n-cities` package. **Place data © [GeoNames](https://www.geonames.org/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**; the credit is also shown under the place field.

## Phase 1 rules worth knowing

- Question bank: 3 at signup; +1 for each India-time day Today is viewed (the signup day is covered by the welcome 3); every Monday 00:00 IST any balance above 3 is trimmed to 3; never topped up.
- Reports: first ₹29, then ₹79. Payments are switched off; nothing is charged.
- Verses are shown as quoted teachings with their source. All sample verses are marked "pending" scholar review.
