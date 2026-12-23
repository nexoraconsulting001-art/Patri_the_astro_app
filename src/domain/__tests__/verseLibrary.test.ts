import { SAMPLE_VERSES } from '@/data/verses';
import { LIFE_AREAS, type Verse } from '../types';
import {
  checkVerse, compareWithEditions, copiedPhrases, editVerse, formatCitation, fullCitation, importLibrary, isServable, LAUNCH_VERSES,
  launchReadiness, lifeAreaOfQuestion, selectVerse, validateVerse, type ReferenceEdition,
} from '../verseLibrary';

const pass = (v: Verse): Verse => ({ ...v, check: { status: 'passed', checkedAt: '2026-12-23', issues: [] } });
const approved = SAMPLE_VERSES.map(pass);
const strict = { allowPending: false };

describe('P4-10 every library entry is complete', () => {
  it('accepts every sample entry', () => {
    for (const v of SAMPLE_VERSES) expect(validateVerse(v)).toEqual([]);
    expect(importLibrary(SAMPLE_VERSES).rejected).toEqual([]);
  });
  it('rejects an entry missing Sanskrit, a meaning, the citation edition, or a tag type', () => {
    const v = SAMPLE_VERSES[0];
    const broken: Verse[] = [
      { ...v, id: 'no-sanskrit', sanskrit: 'not devanagari' },
      { ...v, id: 'no-hi', meaning: { ...v.meaning, hi: ' ' } },
      { ...v, id: 'no-edition', citation: { ...v.citation, edition: '' } },
      { ...v, id: 'no-sarga', citation: { ...v.citation, chapter: null } },
      { ...v, id: 'no-triggers', tags: { ...v.tags, triggers: [] } },
      { ...v, id: 'no-situation', tags: { ...v.tags, situations: [] } },
      { ...v, id: 'no-sources', sources: { ...v.sources, translations: [] } },
    ];
    const r = importLibrary(broken);
    expect(r.accepted).toHaveLength(0);
    expect(r.rejected.map((x) => x.errors[0])).toEqual(['sanskrit', 'meaning.hi', 'citation.edition', 'citation.chapter', 'tags.triggers', 'tags.situations', 'sources.translations']);
  });
  it('rejects a repeated id', () => {
    expect(importLibrary([SAMPLE_VERSES[0], SAMPLE_VERSES[0]]).rejected[0].errors).toContain('duplicate id');
  });
  it('cites the Ramayana by kanda, sarga and verse, never by kanda alone', () => {
    const r = SAMPLE_VERSES.find((v) => v.id === 'ramayana-2-19-20')!;
    expect(formatCitation(r, 'en')).toBe('Valmiki Ramayana 2.19.20');
    expect(fullCitation(r, 'hi')).toBe('वाल्मीकि रामायण 2.19.20 · कैकेयी से श्रीराम');
    expect(formatCitation(SAMPLE_VERSES.find((v) => v.id === 'gita-2-47')!, 'en')).toBe('Bhagavad Gita 2.47');
  });
});

const gita = SAMPLE_VERSES.find((v) => v.id === 'gita-2-47')!;
const editions = (sanskrit = gita.sanskrit, number = '2.47'): ReferenceEdition[] =>
  ['Edition A', 'Edition B', 'Edition C'].map((name) => ({ name, sanskrit, number }));
const translations = [
  { name: 'Translation A', en: 'Thy business is with the action only, never with its fruits.' },
  { name: 'Translation B', en: 'You have a right to act, but not to the results of action.' },
  { name: 'Translation C', en: 'Work alone is your concern, not the outcome; be not attached to inaction.' },
];

describe('P4-12 meanings are our own', () => {
  it('only our own translation is allowed', () => {
    const v = { ...gita, translation: { kind: 'public-domain', name: 'Some book' } } as unknown as Verse;
    expect(validateVerse(v)).toContain('translation');
  });
  it('passes a meaning that shares no sentence with the translations it was checked against', () => {
    expect(copiedPhrases(gita.meaning.en, translations.map((t) => t.en))).toEqual([]);
    expect(checkVerse(gita, { editions: editions(), translations }, '2026-12-23').check).toEqual({ status: 'passed', checkedAt: '2026-12-23', issues: [] });
  });
  it('a copied sentence or a long copied run blocks the entry', () => {
    const copied = editVerse(gita, { meaning: { ...gita.meaning, en: 'You have a right to act, but not to the results of action. Keep going.' } });
    const r = checkVerse(copied, { editions: editions(), translations }, '2026-12-23');
    expect(r.check.status).toBe('flagged');
    expect(r.check.issues.join(' ')).toContain('meaning.en copies');
    expect(isServable(r, true)).toBe(false);
  });
  it('needs at least three translations and three editions to pass', () => {
    const r = checkVerse(gita, { editions: editions().slice(0, 2), translations: translations.slice(0, 1) }, '2026-12-23');
    expect(r.check.status).toBe('flagged');
  });
});

describe('P4-13 Sanskrit and citation match the reference editions', () => {
  it('flags a word that differs and keeps the entry off', () => {
    const wrong = gita.sanskrit.replace('कदाचन', 'कदापि');
    const issues = compareWithEditions(gita, editions(wrong));
    expect(issues).toHaveLength(3);
    expect(issues[0]).toContain('word 4');
    const r = checkVerse(gita, { editions: editions(wrong), translations }, '2026-12-23');
    expect(r.check.status).toBe('flagged');
    expect(selectVerse([r], { triggers: ['general'], seed: 's' }, { allowPending: false })).toBeNull();
  });
  it('flags a citation that differs', () => {
    expect(compareWithEditions(gita, editions(gita.sanskrit, '2.48'))[0]).toContain('citation 2.48');
  });
  it('ignores dandas, verse numbers and line breaks', () => {
    expect(compareWithEditions(gita, editions(gita.sanskrit.replace(/\n/g, ' ').replace('॥', '॥ ४७ ॥')))).toEqual([]);
  });
});

describe('P4-14 and P4-15 the selector', () => {
  it('returns only approved verses tagged with the trigger or the life area, the same on every run', () => {
    const q = { triggers: ['saturn-dasha' as const], lifeArea: 'career' as const, seed: 'p1|2026-12-16' };
    const v = selectVerse(approved, q, strict)!;
    expect(v.tags.triggers.includes('saturn-dasha') || v.tags.lifeAreas.includes('career')).toBe(true);
    for (let i = 0; i < 5; i++) expect(selectVerse(approved, q, strict)!.id).toBe(v.id);
  });
  it('never serves pending or flagged verses in production', () => {
    expect(selectVerse(SAMPLE_VERSES, { triggers: ['saturn-dasha'], seed: 's' }, strict)).toBeNull();
    const flagged = approved.map((v) => ({ ...v, check: { status: 'flagged' as const, checkedAt: '2026-12-23', issues: ['x'] } }));
    expect(selectVerse(flagged, { triggers: ['general'], seed: 's' }, { allowPending: true })).toBeNull();
    expect(isServable(SAMPLE_VERSES[0], true)).toBe(true);
    expect(isServable(SAMPLE_VERSES[0], false)).toBe(false);
  });
  it('falls back to an approved general verse when nothing matches, never to new text', () => {
    const lib = approved.map((v) => ({ ...v, tags: { ...v.tags, triggers: v.id === 'gita-6-5' ? (['general'] as const).slice() : (['mars-dasha'] as const).slice(), lifeAreas: v.id === 'gita-6-5' ? ['peace' as const] : ['money' as const] } }));
    const v = selectVerse(lib, { triggers: ['sade-sati'], lifeArea: 'education', seed: 's' }, strict);
    expect(v?.id).toBe('gita-6-5');
  });
  it('keeps to the requested source', () => {
    expect(selectVerse(approved, { source: 'ramayana', triggers: ['saturn-dasha'], seed: 's' }, strict)!.source).toBe('ramayana');
  });
});

describe('P4-16 editing a checked entry', () => {
  it('returns it to pending so it is not served until checked again', () => {
    const v = approved[0];
    const edited = editVerse(v, { meaning: { ...v.meaning, en: 'Changed wording.' } });
    expect(edited.check).toEqual({ status: 'pending', checkedAt: null, issues: [] });
    expect(isServable(edited, false)).toBe(false);
    expect(validateVerse({ ...v, check: { status: 'passed', checkedAt: null, issues: [] } })).toContain('check');
  });
});

describe('P4-17 no repeats while unused matches remain', () => {
  it('avoids recently used verses until every match has been used', () => {
    const used: string[] = [];
    const matches = approved.filter((v) => v.source === 'gita' && v.tags.triggers.includes('general'));
    for (let day = 1; day <= matches.length; day++) {
      const v = selectVerse(approved, { source: 'gita', triggers: ['general'], avoid: used, seed: `p1|${day}` }, strict)!;
      expect(used).not.toContain(v.id);
      used.push(v.id);
    }
    // Once all are used, it still returns a library verse rather than nothing.
    expect(selectVerse(approved, { source: 'gita', triggers: ['general'], avoid: used, seed: 'p1|99' }, strict)).not.toBeNull();
  });
});

describe('P4-11 launch gate: 50 checked verses, at least 5 per life area', () => {
  it('is not ready with the sample library', () => {
    const r = launchReadiness(approved);
    expect(r.ready).toBe(false);
    expect(r.passed).toBe(SAMPLE_VERSES.length);
    expect(Object.keys(r.perArea).sort()).toEqual([...LIFE_AREAS].sort());
  });
  it('is ready at 50 with every life area covered 5 times, and not when one area is short', () => {
    const lib = Array.from({ length: LAUNCH_VERSES }, (_, i) => ({ ...approved[0], id: `v${i}`, tags: { ...approved[0].tags, lifeAreas: [LIFE_AREAS[i % LIFE_AREAS.length]] } }));
    expect(launchReadiness(lib).ready).toBe(true);
    const short = lib.map((v) => (v.tags.lifeAreas[0] === 'health' ? { ...v, tags: { ...v.tags, lifeAreas: ['peace' as const] } } : v));
    expect(launchReadiness(short).ready).toBe(false);
    expect(launchReadiness(lib.slice(0, 49)).ready).toBe(false);
  });
});

describe('life area of a question', () => {
  it.each([
    ['Will I find a better job this year?', 'career'],
    ['When will I get married?', 'marriage'],
    ['मेरी शादी कब होगी?', 'marriage'],
    ['Is this a good time to buy a house?', 'property'],
    ['How do I handle stress?', 'peace'],
    ['परीक्षा में सफलता मिलेगी?', 'education'],
    ['Anything?', 'peace'],
  ])('%s -> %s', (q, area) => {
    expect(lifeAreaOfQuestion(q)).toBe(area);
  });
});
