/**
 * Verse library rules (plan Phase 4, tests P4-10 to P4-17). Pure functions:
 * the library is fixed, checked data and the app only chooses from it. No
 * verse text or meaning is generated at run time. The automated check
 * (Sanskrit against reference editions, meanings against published
 * translations) replaces a scholar review (decided 23 December).
 */
import {
  CHART_TRIGGERS, LIFE_AREAS, SITUATIONS,
  type ChartTrigger, type Language, type LifeArea, type Situation, type Verse, type VerseSource,
} from './types';

const DEVANAGARI = /[ऀ-ॿ]/;

/** Every reason an entry cannot enter the library. Empty means valid (P4-10, P4-12). */
export function validateVerse(v: Verse): string[] {
  const e: string[] = [];
  if (!v.id) e.push('id');
  if (!v.sanskrit || !DEVANAGARI.test(v.sanskrit)) e.push('sanskrit');
  if (!v.meaning?.en?.trim()) e.push('meaning.en');
  if (!v.meaning?.hi?.trim()) e.push('meaning.hi');
  const c = v.citation;
  if (!c) e.push('citation');
  else {
    const work = v.source === 'gita' ? 'Bhagavad Gita' : 'Valmiki Ramayana';
    if (c.work !== work) e.push('citation.work');
    if (!(c.book > 0)) e.push('citation.book');
    if (v.source === 'ramayana' && !(c.chapter && c.chapter > 0)) e.push('citation.chapter');
    if (!(c.verse > 0)) e.push('citation.verse');
    if (!c.edition?.trim()) e.push('citation.edition');
    if (!c.speaker?.trim()) e.push('citation.speaker');
    if (!c.context?.en?.trim() || !c.context?.hi?.trim()) e.push('citation.context');
  }
  const t = v.translation;
  if (!t || t.kind !== 'own' || !t.name?.trim()) e.push('translation');
  if (!v.sources?.editions?.length || v.sources.editions.some((x) => !x.trim())) e.push('sources.editions');
  if (!v.sources?.translations?.length || v.sources.translations.some((x) => !x.trim())) e.push('sources.translations');
  const tags = v.tags;
  if (!tags?.lifeAreas?.length || tags.lifeAreas.some((x) => !LIFE_AREAS.includes(x))) e.push('tags.lifeAreas');
  if (!tags?.situations?.length || tags.situations.some((x) => !SITUATIONS.includes(x))) e.push('tags.situations');
  if (!tags?.triggers?.length || tags.triggers.some((x) => !CHART_TRIGGERS.includes(x))) e.push('tags.triggers');
  if (!v.check || !['pending', 'passed', 'flagged'].includes(v.check.status)) e.push('check');
  else if (v.check.status === 'passed' && (!v.check.checkedAt || v.check.issues.length > 0)) e.push('check');
  return e;
}

export interface ImportResult {
  accepted: Verse[];
  rejected: { id: string; errors: string[] }[];
}

/** Imports entries; an entry missing anything is rejected, as is a repeated id (P4-10). */
export function importLibrary(entries: Verse[]): ImportResult {
  const accepted: Verse[] = [];
  const rejected: ImportResult['rejected'] = [];
  const seen = new Set<string>();
  for (const v of entries) {
    const errors = validateVerse(v);
    if (seen.has(v.id)) errors.push('duplicate id');
    if (errors.length) rejected.push({ id: v.id, errors });
    else {
      accepted.push(v);
      seen.add(v.id);
    }
  }
  return { accepted, rejected };
}

const PENDING: Verse['check'] = { status: 'pending', checkedAt: null, issues: [] };

/** Any change to an entry sends it back to pending until checked again (P4-16). */
export function editVerse(v: Verse, patch: Partial<Omit<Verse, 'id' | 'check'>>): Verse {
  return { ...v, ...patch, check: PENDING };
}

/**
 * Whether a verse may be shown. Production serves passed entries only.
 * The sample build also shows pending samples, always under the sample mark.
 */
export function isServable(v: Verse, allowPending: boolean): boolean {
  return v.check.status === 'passed' || (allowPending && v.check.status === 'pending');
}

/** Devanagari text reduced to words: dandas, digits, punctuation and joiners removed. */
export function sanskritWords(text: string): string[] {
  return text
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[।॥|.,;:!?'"“”‘’()[\]0-9०-९-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export interface ReferenceEdition {
  name: string;
  sanskrit: string;
  /** The same verse's number in that edition, e.g. "2.19.20" or "2.47" */
  number: string;
}

/** P4-13: every word and the citation must match each reference edition. Returns the mismatches. */
export function compareWithEditions(v: Verse, editions: ReferenceEdition[]): string[] {
  const ours = sanskritWords(v.sanskrit);
  const c = v.citation;
  const number = c.chapter ? `${c.book}.${c.chapter}.${c.verse}` : `${c.book}.${c.verse}`;
  const issues: string[] = [];
  for (const ed of editions) {
    if (ed.number !== number) issues.push(`${ed.name}: citation ${ed.number}, ours ${number}`);
    const theirs = sanskritWords(ed.sanskrit);
    const n = Math.max(ours.length, theirs.length);
    for (let i = 0; i < n; i++) {
      if (ours[i] !== theirs[i]) issues.push(`${ed.name}: word ${i + 1} "${theirs[i] ?? '-'}", ours "${ours[i] ?? '-'}"`);
    }
  }
  return issues;
}

function plainWords(text: string): string[] {
  return text.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
}

/** A run of this many consecutive words shared with a published translation counts as copied. */
export const COPY_RUN = 8;

/**
 * P4-12: the meaning must be our own. Returns every sentence (4 words or more)
 * or run of COPY_RUN consecutive words that also appears in a translation it
 * was checked against.
 */
export function copiedPhrases(meaning: string, translations: string[]): string[] {
  const ours = plainWords(meaning);
  const found = new Set<string>();
  for (const t of translations) {
    const theirs = ` ${plainWords(t).join(' ')} `;
    for (const sentence of meaning.split(/(?<=[.!?।])\s+/)) {
      const w = plainWords(sentence);
      if (w.length >= 4 && theirs.includes(` ${w.join(' ')} `)) found.add(w.join(' '));
    }
    for (let i = 0; i + COPY_RUN <= ours.length; i++) {
      const run = ours.slice(i, i + COPY_RUN).join(' ');
      if (theirs.includes(` ${run} `)) found.add(run);
    }
  }
  return [...found];
}

/** Each entry is compared with at least this many reference editions and published translations. */
export const MIN_EDITIONS = 3;
export const MIN_TRANSLATIONS = 3;

/**
 * The automated check. Passes only when the Sanskrit and citation match every
 * reference edition and neither meaning copies from the translations. Anything
 * else is flagged and the entry stays off until fixed (P4-12, P4-13).
 */
export function checkVerse(
  v: Verse,
  refs: { editions: ReferenceEdition[]; translations: { name: string; en?: string; hi?: string }[] },
  dateIso: string,
): Verse {
  const issues = validateVerse({ ...v, check: PENDING });
  if (refs.editions.length < MIN_EDITIONS) issues.push(`needs ${MIN_EDITIONS} reference editions, got ${refs.editions.length}`);
  if (refs.translations.length < MIN_TRANSLATIONS) issues.push(`needs ${MIN_TRANSLATIONS} translations to compare, got ${refs.translations.length}`);
  issues.push(...compareWithEditions(v, refs.editions));
  for (const lang of ['en', 'hi'] as const) {
    const texts = refs.translations.map((t) => t[lang]).filter((x): x is string => !!x);
    for (const phrase of copiedPhrases(v.meaning[lang], texts)) issues.push(`meaning.${lang} copies "${phrase}"`);
  }
  return { ...v, check: { status: issues.length ? 'flagged' : 'passed', checkedAt: dateIso, issues } };
}

export interface VerseQuery {
  source?: VerseSource;
  lifeArea?: LifeArea;
  situation?: Situation;
  triggers: ChartTrigger[];
  /** Verse ids to skip while other matches remain (P4-17) */
  avoid?: string[];
  /** Stable tie-break, e.g. profile id plus day */
  seed: string;
}

function fnv(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Chooses one verse. Only servable entries tagged with a requested trigger or
 * the life area qualify; with none, a checked "general" verse of that life
 * area, then any general verse. Never returns invented text: null if the
 * library has nothing servable (P4-14, P4-15). Same input, same verse.
 */
export function selectVerse(library: Verse[], q: VerseQuery, opts: { allowPending: boolean }): Verse | null {
  const pool = library.filter((v) => isServable(v, opts.allowPending) && (!q.source || v.source === q.source));
  const specific: ChartTrigger[] = q.triggers.filter((t) => t !== 'general');
  const score = (v: Verse) => {
    let s = 0;
    if (v.tags.triggers.some((t) => specific.includes(t))) s += 2;
    if (q.lifeArea && v.tags.lifeAreas.includes(q.lifeArea)) s += 1;
    if (q.situation && v.tags.situations.includes(q.situation)) s += 1;
    return s;
  };
  let candidates = pool.filter((v) => v.tags.triggers.some((t) => specific.includes(t)) || (q.lifeArea !== undefined && v.tags.lifeAreas.includes(q.lifeArea)));
  if (candidates.length === 0) {
    const general = pool.filter((v) => v.tags.triggers.includes('general'));
    const sameArea = general.filter((v) => q.lifeArea !== undefined && v.tags.lifeAreas.includes(q.lifeArea));
    candidates = sameArea.length ? sameArea : general;
  }
  if (candidates.length === 0) return null;
  const avoid = new Set(q.avoid ?? []);
  const fresh = candidates.filter((v) => !avoid.has(v.id));
  const list = fresh.length ? fresh : candidates;
  return [...list].sort((a, b) => score(b) - score(a) || fnv(q.seed + a.id) - fnv(q.seed + b.id))[0];
}

/** Launch size (decided 23 December): 50 checked verses, at least 5 for each life area; growing to 200–300 later. */
export const LAUNCH_VERSES = 50;
export const MIN_PER_LIFE_AREA = 5;

/** Launch gate (P4-11). */
export function launchReadiness(library: Verse[]) {
  const passed = library.filter((v) => v.check.status === 'passed');
  const perArea = Object.fromEntries(LIFE_AREAS.map((a) => [a, passed.filter((v) => v.tags.lifeAreas.includes(a)).length])) as Record<LifeArea, number>;
  const ready = passed.length >= LAUNCH_VERSES && LIFE_AREAS.every((a) => perArea[a] >= MIN_PER_LIFE_AREA);
  return { passed: passed.length, perArea, ready };
}

const WORK_HI = { 'Valmiki Ramayana': 'वाल्मीकि रामायण', 'Bhagavad Gita': 'भगवद्गीता' } as const;

/** "Valmiki Ramayana 2.19.20" or "Bhagavad Gita 2.47", in the chosen language. */
export function formatCitation(v: Verse, lang: Language): string {
  const c = v.citation;
  const num = c.chapter ? `${c.book}.${c.chapter}.${c.verse}` : `${c.book}.${c.verse}`;
  return `${lang === 'hi' ? WORK_HI[c.work] : c.work} ${num}`;
}

/** Citation with who speaks to whom: "Valmiki Ramayana 2.19.20 · Shri Ram to Kaikeyi". */
export function fullCitation(v: Verse, lang: Language): string {
  return `${formatCitation(v, lang)} · ${v.citation.context[lang]}`;
}

/** Life area of a typed question, from plain keywords in English, Hindi or Hinglish. */
export function lifeAreaOfQuestion(q: string): LifeArea {
  const s = q.toLowerCase();
  const rules: [LifeArea, RegExp][] = [
    ['marriage', /marri|wedding|spouse|partner|love|shaadi|shadi|शादी|विवाह|प्रेम|जीवनसाथी/],
    ['career', /job|career|work|office|promotion|boss|business|naukri|नौकरी|करियर|काम|व्यापार|पदोन्नति/],
    ['money', /money|salary|loan|debt|income|invest|paisa|पैसा|धन|वेतन|कर्ज़|कर्ज|निवेश/],
    ['property', /house|home|flat|property|land|plot|घर|मकान|संपत्ति|ज़मीन|जमीन/],
    ['health', /health|ill|disease|surgery|sehat|स्वास्थ्य|बीमारी|सेहत/],
    ['education', /study|exam|college|school|admission|padhai|पढ़ाई|परीक्षा|शिक्षा/],
    ['family', /family|mother|father|son|daughter|child|parents|परिवार|माता|पिता|बच्चे|बेटा|बेटी/],
    ['peace', /stress|peace|anxiety|worry|calm|tension|तनाव|शांति|चिंता/],
  ];
  return rules.find(([, re]) => re.test(s))?.[0] ?? 'peace';
}
