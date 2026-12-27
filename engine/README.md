# Patri engine

Python calculation engine for Patri. Step 1 covers:

- birth time to world time with the IANA time-zone history (`timeconv.py`)
- apparent planet positions from NASA JPL DE440 via Skyfield (`positions.py`)
- Lahiri (Chitra Paksha) ayanamsa (`ayanamsa.py`)
- Rahu/Ketu by the **true** (osculating) node (`positions.py`)
- lagna (`lagna.py`)

Step 2 (`kundli.py`, `compute_kundli`) adds, from Brihat Parashara Hora Shastra:

- whole-sign houses from the lagna and from the Moon (Chandra lagna)
- nakshatra, pada and nakshatra lord (`nakshatra.py`)
- dignity: exalted, moolatrikona, own, debilitated, with BPHS degree ranges;
  combustion with Surya Siddhanta orbs; natural friendships (`dignity.py`)
- D9 (navamsa) and D10 (dasamsa) signs (`vargas.py`)
- Vimshottari dasha: balance at birth, mahadasha, antardasha, pratyantardasha,
  with a 365.25-day dasha year (`dasha.py`)

Step 3 adds:

- panchang for a date and place (`panchang.py`, `compute_panchang`): sunrise,
  sunset, vara, tithi, paksha, nakshatra, yoga and karana with start and end
  times, Rahu kaal and Abhijit muhurat (flagged on Wednesdays)
- transits (`transits.py`): planets counted from the natal Moon and lagna,
  Sade Sati phases and Saturn's dhaiya, with exact sign-change dates
- 36 panchang days (6 places, 1975-2035) checked against Swiss Ephemeris:
  tithi, nakshatra and yoga end times within 30 seconds, sunrise and sunset
  within 40 seconds

Step 4 adds:

- yogas (`yogas.py`): Gajakesari, Budhaditya, Chandra-Mangala, the five
  Pancha Mahapurusha yogas, Sunapha/Anapha/Durudhara/Kemadruma, Vesi/Vasi/
  Ubhayachari, Amala, Parivartana, yogakaraka, kendra-trikona Raja yoga and
  the three Viparita Raja yogas. Each result states its rule and source.
- doshas: Manglik (from lagna and Moon) and Kaal Sarp, labelled "per some
  traditions" because BPHS does not define it.
- Ashtakoota matching (`milan.py`). Varna, tara, graha maitri, bhakoot, nadi
  and the yoni/gana assignments are the same in every source checked. The
  vashya table, in-between yoni scores and mixed-gana scores differ between
  published sources, so every result lists them as `unverified` until they
  are checked against the reference app chosen for Patri.

Step 5 adds the facts and rules layer:

- `facts.py` turns a kundli, the running dasha and today's transits into
  facts with stable IDs (for example `natal.jupiter.house=10`,
  `transit.saturn.house_from_moon=12`, `yoga.gajakesari`).
- `rules.py` + `data/rules.json`: 254 draft rules (planets in the 12 houses,
  transits from the Moon with the classical favourable houses, mahadashas,
  yogas, Manglik, Kaal Sarp, Sade Sati and dhaiya). Each rule has its
  conditions, life areas, tone (supportive / mixed / needs care), meaning,
  guidance and source. The validator refuses a rule with no source or with
  words about death, illness, accidents, guarantees, cures or gemstones.
- Rules are data: add or edit a row in `rules.json`; no code change needed.

Step 6 adds the AI layer (`ai.py`, Claude API via the `anthropic` SDK):

- One request per question: a fixed system prompt (cached), then the
  question, the chart facts and the matched rules as JSON. The reply must
  follow a JSON schema: sentences, each with the fact/rule IDs it cites.
- The checker rejects the whole reply if any sentence cites nothing or an
  unknown ID, names a planet, sign, house, nakshatra, yoga or year that is
  not in what it cites, uses banned wording, or is too long.
- If there is no key, the API fails, the model declines, or the checker
  rejects the reply, `ask()` returns a template answer built from the
  matched rules, with the reason recorded.
- Server settings in `.env`: `ANTHROPIC_API_KEY` (required for AI answers),
  `PATRI_LLM_MODEL` (default `claude-opus-5-6`, which requires 30-day data
  retention on the Anthropic account), `PATRI_LLM_EFFORT` (default `medium`).
  Refused requests use Anthropic's server-side fallback (`fallbacks: "default"`).
- Tests use fake responses; real-model testing needs the key. English only
  for now; the checker's name lists are English and Sanskrit transliterations.

Step 8 adds the launch verse library (`verses.py`, `data/verses.json`):

- 25 Bhagavad Gita + 25 Valmiki Ramayana verses for daily guidance (duty,
  equanimity, truth, courage in grief, self-discipline, family, promises).
- Sanskrit = the critical editions (Gita: BORI text on GRETIL; Ramayana:
  Baroda edition, Tokunaga e-text). `scripts/check_verses.py` compares each
  verse letter by letter with two more editions (Gita: gita/gita and the
  GRETIL commentary edition; Ramayana: IIT Kanpur vulgate and Sanskrit
  Wikisource) and writes `tests/reference/verse_check.json`. All 50 match the
  critical edition; other differences are spelling, typos, couplet division
  or noted reading variants.
- Meanings are compared with published translations: 5 for each Gita verse
  (Sivananda, Gambirananda, Adidevananda, Sankaranarayan, Purohit); IIT Kanpur,
  M. N. Dutt (1891-94) and R. T. H. Griffith (1870-74) for the Ramayana.
- `checked` = 3 editions and 3 translations compared. All 50 pass. Ramayana
  verses whose Dutt or Griffith passage could not be found were swapped for
  ones that have both. Unchecked verses are never served (`for_areas` returns
  checked verses only).
- Hindi meanings (`meaning_hi`) are our own Hindi, written from the checked
  English meaning and the Sanskrit. For the Gita they are compared with two
  published Hindi translations (Swami Ramsukhdas, Swami Tejomayananda) for
  agreement and for copying (at most 5 shared words in a row). No open Hindi
  Ramayana translation was reachable, so Ramayana Hindi follows the checked
  English meaning. Every checked verse must have one.
- Launch spread: at least 5 checked verses in each of the 8 launch areas
  (self, career, money, family, education, wellbeing, spirituality,
  relationships).
- Ramayana verses carry both numberings (critical edition and vulgate).
- Meanings are our own English; the check records the longest run of words
  shared with any translation (at most 5).
- Famous lines missing from the critical edition were left out (for example
  "utsāho balavān ārya", vulgate 4.1.121, and "yaḥ samutpatitaṃ krodham",
  vulgate 5.55.6).
- IAST is generated from the Devanagari (indic_transliteration 2.7.4).
  Hindi meanings and audio come later.

Rahu and Ketu get no dignity or friendship, because traditions disagree.

Every result carries `engine_version` and `settings` so a reading can be
reproduced later.

## Step 9: Aaj ka Rashifal

`aaj_ka_rashifal(kundli, day, tz, lat, lon, user_key="", recent_verse_ids=())`
returns the daily reading at sunrise of the local date:

- the panchang (tithi, nakshatra, yoga, karana, Rahu kaal);
- highlights, each from a rule in `data/rules.json` with the fact IDs it
  rests on: the Moon's transit from the natal Moon (the day's driver), the
  tara counted from the birth nakshatra (9 new `daily.tara.*` rules, Muhurta
  Chintamani), then Saturn's phase, Jupiter from the Moon and the mahadasha;
- a tone (supportive, mixed, needs care) and the day's focus areas;
- one checked Gita verse (Krishna) and one checked Ramayana verse (Ram) for
  those areas, with English and Hindi meanings. The pick is fixed for the same
  person and day and skips verses shown recently;
- "Aaj ka marg" and the Sankalp: fixed lines in English and Hindi from
  `data/rashifal.json` (8 areas x 2 tones), never generated text.

Rule meanings are English only for now; Hindi for the rules comes later.

## Step 10: API for the app

`patri_engine/api.py` (FastAPI, extra `server`) answers in the app's own shapes:

- `GET /api/health`
- `POST /api/chart {profile}`: Chart (an unknown birth time uses local noon and
  shows no lagna; houses are then counted from the Moon)
- `POST /api/today {profile, day, recentVerseIds}`: chart, rashifal, panchang,
  guidance (verse ids) and the rule lines behind them
- `POST /api/milan {a, b}`: Ashtakoota (groom/bride from gender, else first = groom)

The app's verse library (`src/data/verses.generated.json`) is exported from
`data/verses.json` by `scripts/export_app_verses.py`; a test fails if it is
stale. In Docker the engine runs as the `engine` service behind nginx at
`/api/`, and the web build uses it when `EXPO_PUBLIC_ENGINE_URL` is set
(docker-compose sets `/api`). Without it the app keeps its sample data.

## Step 11: free calculators

`patri_engine/calculators.py`, `POST /api/calc/{slug} {profile, partner?}`:
free-kundli, kundli-milan, mangal-dosha, sade-sati (next 25 years), dasha,
nakshatra, lagna, moon-sign and numerology (mulank and bhagyank only; noted as
outside classical Jyotish). Every answer is a list of labelled facts in English
and Hindi plus notes where traditions differ; no predictions. The Saturn
ingress search now scans in one vectorised ephemeris call (about 8x faster,
same results, tested against the exact scalar sign).

## Step 12: Samvad answers

`POST /api/samvad {profile, question, lang, history, recentVerseIds}` (`samvad.py`)
answers one question in English or Hindi:

- `headline`, `reading`, `points` (the facts it rests on) and `window` (dasha
  dates from the calculation), one Gita and one Ramayana verse id with a note on
  how it applies, `step` for today, `followUps`, and `charge`: whether the
  answer costs a credit.
- New facts for questions: the lord of each house and where it sits, and the
  next five antardashas. With an unknown birth time there are no houses, no
  lagna-based yogas and no dasha dates.
- Claude picks verse ids from the checked library; the app shows the text and
  meaning. Name, birth date, time and place are never sent to Claude.
- The checker also covers Hindi, month-and-year dates, terms such as "aspect",
  people who are not in the verse, and quoting. A failed draft is sent back once
  with its problems; then the answer is built from the rules
  (`source: "template"`, no credit).
- Messages about self-harm get a fixed reply with Tele-MANAS (14416) and 112,
  before any limit. Off-topic questions get a short redirect. Both are free.
- Limits (`limits.py`, settings in `.env`): Claude calls a day in total, and
  questions per address. They reset if the container is recreated.

## Run the tests

```bash
cd engine
python -m venv .venv && . .venv/bin/activate
pip install -e .[dev]
./scripts/fetch_ephemeris.sh
pytest
```

## Accuracy checks

`tests/reference/swisseph_reference.json` holds 100 charts (1850-2149, 25 places
in India and abroad, plus hand-picked cases) computed with Swiss Ephemeris
2.10.03. The tests require agreement within **1 arc-second** for every planet,
the true node and the lagna, and 0.01" for the ayanamsa. Signs must match.
CI fails, and nothing can be deployed, if any check fails.

Swiss Ephemeris is used **only** to build that file (`scripts/make_reference.py`,
extra `reference`). It is never imported by `patri_engine` and never shipped or
served, so its AGPL licence does not apply to Patri.

## Known limits

- Dates outside 1849-12-26 to 2150-01-22 (the DE440s range) are refused.
- Lagna is not calculated beyond 66 degrees latitude (polar circles).
- Before 1956, Bombay and Calcutta used their own local times. The IANA zone
  uses IST, so the chart adds the warning `india_pre_1956_local_time`.

## Accounts (`patri_engine/accounts/`)

On only when `DATABASE_URL` is set (any PostgreSQL 15+); otherwise the engine
works as before, without sign-in.

| File | What |
|---|---|
| `migrations/*.sql` | Tables and row-level security. Applied once each, in order, when the server starts. Add a new file; never edit one that has been deployed. |
| `db.py` | `user_tx(user_id)` for everything done for a user, `system_tx()` for sign-in and deletion. |
| `auth.py` | Google and Apple (OpenID Connect), phone codes, sessions, `require_user`. |
| `credits.py` | Question credits and their ledger: `charge_question`. |
| `store.py`, `routes.py` | Saved data in the app's shapes, and `/api/auth/*`, `/api/account/*`. |

Tests need a throwaway database:
`TEST_DATABASE_URL=postgresql://... pytest tests/accounts`
