import { SAMPLE_VERSES } from '@/data/verses';
import { LIFE_AREAS, type Verse } from '../types';
import {
  approveVerse, editVerse, formatCitation, fullCitation, importLibrary, isServable, launchReadiness, lifeAreaOfQuestion, selectVerse, validateVerse,
} from '../verseLibrary';

const approved = SAMPLE_VERSES.map((v) => approveVerse(v, 'Scholar A', '2026-12-16'));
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
    ];
    const r = importLibrary(broken);
    expect(r.accepted).toHaveLength(0);
    expect(r.rejected.map((x) => x.errors[0])).toEqual(['sanskrit', 'meaning.hi', 'citation.edition', 'citation.chapter', 'tags.triggers', 'tags.situations']);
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

describe('P4-12 translation sources', () => {
  it('blocks any meaning that is not our own or public domain', () => {
    const v = { ...SAMPLE_VERSES[0], translation: { kind: 'licensed', name: 'Some book' } } as unknown as Verse;
    expect(validateVerse(v)).toContain('translation');
    expect(validateVerse({ ...SAMPLE_VERSES[0], translation: { kind: 'public-domain', name: '' } })).toContain('translation');
  });
});

describe('P4-14 and P4-15 the selector', () => {
  it('returns only approved verses tagged with the trigger or the life area, the same on every run', () => {
    const q = { triggers: ['saturn-dasha' as const], lifeArea: 'career' as const, seed: 'p1|2026-12-16' };
    const v = selectVerse(approved, q, strict)!;
    expect(v.tags.triggers.includes('saturn-dasha') || v.tags.lifeAreas.includes('career')).toBe(true);
    for (let i = 0; i < 5; i++) expect(selectVerse(approved, q, strict)!.id).toBe(v.id);
  });
  it('never serves pending or rejected verses in production', () => {
    expect(selectVerse(SAMPLE_VERSES, { triggers: ['saturn-dasha'], seed: 's' }, strict)).toBeNull();
    const rejected = approved.map((v) => ({ ...v, reviewStatus: 'rejected' as const }));
    expect(selectVerse(rejected, { triggers: ['general'], seed: 's' }, { allowPending: true })).toBeNull();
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

describe('P4-16 editing an approved entry', () => {
  it('returns it to pending so it is not served until approved again', () => {
    const v = approved[0];
    const edited = editVerse(v, { meaning: { ...v.meaning, en: 'Changed wording.' } });
    expect(edited.reviewStatus).toBe('pending');
    expect(edited.reviewedBy).toBeNull();
    expect(isServable(edited, false)).toBe(false);
    expect(validateVerse({ ...v, reviewedBy: null })).toContain('review');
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

describe('P4-11 launch gate', () => {
  it('is not ready with the sample library', () => {
    const r = launchReadiness(approved);
    expect(r.ready).toBe(false);
    expect(r.approved).toBe(SAMPLE_VERSES.length);
    expect(Object.keys(r.perArea).sort()).toEqual([...LIFE_AREAS].sort());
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
