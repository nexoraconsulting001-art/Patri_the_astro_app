"""Compares every launch verse with two independent editions and writes a report.

    python scripts/check_verses.py            # downloads sources once into data/verse_sources/

Primary text (what we store): the critical editions.
  Gita:    BORI Mahabharata critical edition text (Tokunaga et al., rev. John Smith), GRETIL
  Valmiki: Baroda critical edition (Muneo Tokunaga's e-text)
Further witnesses (independent, vulgate):
  Gita:    gita/gita dataset; GRETIL Gita with the commentaries of Sridhara and others
  Valmiki: IIT Kanpur text (via Valmiki_Ramayan_Dataset); Sanskrit Wikisource (via csy20/valmiki-ramayana)
Translations used to compare meanings (the report keeps only the longest run of words our
meaning shares with each, never their text):
  Gita:    Sivananda, Gambirananda, Adidevananda, Sankaranarayan, Purohit (gita/gita translation.json)
  Valmiki: IIT Kanpur English; M. N. Dutt 1891-94 (csy20, public domain); R. T. H. Griffith 1870-74
           (Project Gutenberg via GITenberg, public domain), at the passage named in the verse entry.

Needs `indic_transliteration` (pip install indic_transliteration).
"""

from __future__ import annotations

import difflib
import glob
import json
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

from indic_transliteration import sanscript as S

ROOT = Path(__file__).resolve().parents[1]
VERSES = ROOT / "patri_engine" / "data" / "verses.json"
REPORT = ROOT / "tests" / "reference" / "verse_check.json"
CACHE = ROOT / "data" / "verse_sources"
RAW = "https://raw.githubusercontent.com"
SOURCES = {
    "gita_ce.htm": f"{RAW}/INDOLOGY/GRETIL-mirror/main/gretil.sub.uni-goettingen.de/gretil/1_sanskr/2_epic/mbh/ext/bhgce__u.htm",
    "gita_gita.json": f"{RAW}/gita/gita/main/data/verse.json",
    "valmiki_iitk.json": f"{RAW}/Ashutosh-Vijay/Valmiki_Ramayan_Dataset/main/data/Valmiki_Ramayan_Shlokas.json",
    "gita_translations.json": f"{RAW}/gita/gita/main/data/translation.json",
    "griffith.txt": f"{RAW}/GITenberg/The-R-m-yan-of-V-lm-ki-translated-into-English-verse_24869/master/24869.txt",
}
GRETIL_BHG4C = f"{RAW}/INDOLOGY/GRETIL-mirror/main/gretil.sub.uni-goettingen.de/gretil/1_sanskr/2_epic/mbh/ext/bhg4c{{:02d}}u.htm"
WIKISOURCE = f"{RAW}/csy20/valmiki-ramayana/main/data/{{}}/{{:03d}}.json"
SLUG = {"1": "01-bala", "2": "02-ayodhya", "3": "03-aranya", "4": "04-kishkindha", "5": "05-sundara",
        "6": "06-yuddha", "7": "07-uttara"}
GITA_TRANSLATORS = ["Swami Sivananda", "Swami Gambirananda", "Swami Adidevananda", "Dr. S. Sankaranarayan",
                    "Shri Purohit Swami"]


def cached(name: str, url: str) -> Path:
    path = CACHE / name
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        print("downloading", url)
        urllib.request.urlretrieve(url, path)
    return path


def gita_commentary_text(chapter: int, verse: int) -> str:
    html = cached(f"bhg4c{chapter:02d}u.htm", GRETIL_BHG4C.format(chapter)).read_text(encoding="utf-8")
    m = re.search(rf"BhG {chapter}\.(?:\d+-)?{verse}(?:-\d+)?<BR>\s*<BR>\s*(.*?\|\|{verse}\|\|)", html, re.S)
    if not m:
        return ""
    text = re.sub(r"<[^>]*>", " ", m.group(1))
    # A combined heading (e.g. 2.62-63) holds several verses; keep only this one.
    parts = re.split(r"\|\|\d+\|\|", text)
    return parts[-2] if len(parts) > 2 else parts[0]


def wikisource_text(vulgate_ref: str, ours: str) -> tuple[str, str]:
    """Best-matching verse in the same sarga (Wikisource numbering can drift from IIT Kanpur's)."""
    k, s, _ = vulgate_ref.split(".")
    data = json.loads(cached(f"wikisource/{SLUG[k]}/{int(s):03d}.json", WIKISOURCE.format(SLUG[k], int(s))).read_text(encoding="utf-8"))
    cands = [(v["sa"], f"{k}.{s}.{v['n']}") for v in data["verses"]]
    # Editions sometimes divide couplets differently: also try 2nd half of one + 1st half of the next.
    halves = [re.split(r"[।|]", v["sa"], maxsplit=1) for v in data["verses"]]
    for i in range(len(halves) - 1):
        if len(halves[i]) == 2 and len(halves[i + 1]) == 2:
            a, b = data["verses"][i]["n"], data["verses"][i + 1]["n"]
            cands.append((halves[i][1] + " " + halves[i + 1][0], f"{k}.{s}.{a}cd-{b}ab"))
    return max(cands, key=lambda c: difflib.SequenceMatcher(None, ours, dev_to_norm(c[0]), autojunk=False).ratio())


def dutt_paragraphs(vulgate_ref: str, file_sarga: int) -> list[str]:
    k = vulgate_ref.split(".")[0]
    data = json.loads(cached(f"wikisource/{SLUG[k]}/{file_sarga:03d}.json", WIKISOURCE.format(SLUG[k], file_sarga)).read_text(encoding="utf-8"))
    return data["en"]["paragraphs"]
TOKUNAGA_REPO = "https://github.com/stotrasamhita/ValmikiRamayanam-MuneoTokunaga"
KANDA = {"1": "Bala Kanda", "2": "Ayodhya Kanda", "3": "Aranya Kanda", "4": "Kishkindha Kanda",
         "5": "Sundara Kanda", "6": "Yuddha Kanda", "7": "Uttara Kanda"}


def fetch() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    for name, url in SOURCES.items():
        if not (CACHE / name).exists():
            print("downloading", url)
            urllib.request.urlretrieve(url, CACHE / name)
    if not (CACHE / "tokunaga").exists():
        subprocess.run(["git", "clone", "-q", "--depth", "1", TOKUNAGA_REPO, str(CACHE / "tokunaga")], check=True)


def norm_iast(s: str) -> str:
    """Spelling-neutral form: no spaces/punctuation/avagraha; nasal before a consonant = anusvara."""
    s = s.lower()
    s = re.sub(r"[\s'’|.,;:\d/\-–—()\[\]]", "", s)
    s = re.sub(r"[ṅñṇnm](?=[kgcjṭḍtdpbśṣsyrlvh])", "ṃ", s)
    return s.replace("ṃ", "M")


def dev_to_norm(dev: str) -> str:
    dev = re.sub(r"\d+(\.\d+)*", "", dev)
    return norm_iast(S.transliterate(dev, S.DEVANAGARI, S.IAST))


def diffs(a: str, b: str) -> list[list[str]]:
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    return [[a[i1:i2], b[j1:j2]] for op, i1, i2, j1, j2 in sm.get_opcodes() if op != "equal"]


def longest_shared_words(ours: str, theirs: str) -> int:
    w1 = re.findall(r"[a-z']+", ours.lower())
    w2 = re.findall(r"[a-z']+", theirs.lower())
    m = difflib.SequenceMatcher(None, w1, w2, autojunk=False).find_longest_match(0, len(w1), 0, len(w2))
    return m.size


def longest_shared_words_hi(ours: str, theirs: str) -> int:
    w1 = re.findall(r"[\u0900-\u0963\u0966-\u097f]+", ours)
    w2 = re.findall(r"[\u0900-\u0963\u0966-\u097f]+", theirs)
    m = difflib.SequenceMatcher(None, w1, w2, autojunk=False).find_longest_match(0, len(w1), 0, len(w2))
    return m.size


def load_sources():
    html = (CACHE / "gita_ce.htm").read_text(encoding="utf-8")
    gita_ce: dict[str, list[str]] = {}
    for m in re.finditer(r"^(.*?)\s+Bhg_(\d\d)\.(\d\d\d)[a-f]", html, re.M):
        line = re.sub(r"<[^>]*>", "", m.group(1)).replace(";", "").strip()
        gita_ce.setdefault(f"{int(m.group(2))}.{int(m.group(3))}", []).append(line)
    gita_w = {f"{x['chapter_number']}.{x['verse_number']}": x
              for x in json.loads((CACHE / "gita_gita.json").read_text(encoding="utf-8"))}
    val_ce: dict[str, list[str]] = {}
    for f in sorted(glob.glob(str(CACHE / "tokunaga" / "TeX" / "*.tex"))):
        txt = Path(f).read_text(encoding="utf-8")
        for m in re.finditer(r"((?:\{[^{}]*\}\s*)+)%\|\|(\d+)-(\d+)-(\d+)\|\|", txt):
            val_ce[f"{m.group(2)}.{m.group(3)}.{m.group(4)}"] = re.findall(r"\{([^{}]*)\}", m.group(1))
    val_w = {}
    for x in json.loads((CACHE / "valmiki_iitk.json").read_text(encoding="utf-8")):
        val_w[(x["kanda"], str(x["sarga"]), str(x["shloka"]))] = x
    return gita_ce, gita_w, val_ce, val_w


def main() -> int:
    fetch()
    gita_ce, gita_w, val_ce, val_w = load_sources()
    verses = json.loads(VERSES.read_text(encoding="utf-8"))
    gita_tr: dict[str, dict[str, str]] = {}
    gita_hi: dict[str, dict[str, str]] = {}
    gita_verse_ids = {f"{x['chapter_number']}.{x['verse_number']}": x["id"] for x in gita_w.values()}
    for t in json.loads((CACHE / "gita_translations.json").read_text(encoding="utf-8")):
        if t["lang"] == "english" and t["authorName"] in GITA_TRANSLATORS:
            gita_tr.setdefault(t["verse_id"], {})[t["authorName"]] = t["description"]
        elif t["lang"] == "hindi":
            gita_hi.setdefault(t["verse_id"], {})[t["authorName"]] = t["description"]
    griffith = (CACHE / "griffith.txt").read_text(encoding="utf-8").splitlines()
    report = {}
    for v in verses:
        ours = dev_to_norm(v["devanagari"])
        if v["book"] == "bhagavad_gita":
            primary = norm_iast(" ".join(gita_ce[v["ref"]]))
            w = gita_w[v["ref"]]
            witness = dev_to_norm(re.sub(r"श्री\s*भगवानुवाच", "", w["text"]))
            witness_en = w.get("word_meanings", "")
            c, n = (int(x) for x in v["ref"].split("."))
            third = norm_iast(gita_commentary_text(c, n))
            third_ref = v["ref"]
            translations = gita_tr.get(gita_verse_ids[v["ref"]], {})
            hindi = gita_hi.get(gita_verse_ids[v["ref"]], {})
        else:
            primary = dev_to_norm(" ".join(val_ce[v["ref"]]))
            k, s, n = v["ref_vulgate"].split(".")
            w = val_w[(KANDA[k], s, n)]
            witness = dev_to_norm(w["shloka_text"])
            witness_en = (w.get("explanation") or "") + " " + (w.get("translation") or "")
            sa, third_ref = wikisource_text(v["ref_vulgate"], ours)
            third = dev_to_norm(sa)
            translations = {"IIT Kanpur": witness_en}
            hindi = {}
            for p in v.get("translation_passages", []):
                if p["translator"].startswith("M. N. Dutt"):
                    paras = dutt_paragraphs(v["ref_vulgate"], p["file_sarga"])
                    translations[p["translator"]] = paras[p["paragraph"]] if p["paragraph"] < len(paras) else ""
                elif p["translator"].startswith("R. T. H. Griffith"):
                    translations[p["translator"]] = " ".join(griffith[p["lines"][0] - 1:p["lines"][1]])
        report[v["id"]] = {
            "matches_critical_edition": ours == primary,
            "critical_edition_diffs": diffs(ours, primary),
            "witness_diffs": diffs(ours, witness),
            "third_edition_found": bool(third),
            "third_edition_ref": third_ref if third else None,
            "third_edition_diffs": diffs(ours, third) if third else None,
            "editions_compared": 1 + 1 + (1 if third else 0),
            "translations_compared": sorted(k for k, t in translations.items() if t.strip()),
            "meaning_longest_shared_words_by_translation": {k: longest_shared_words(v["meaning_en"], t)
                                                            for k, t in translations.items() if t.strip()},
            "hindi_translations_compared": sorted(hindi),
            "meaning_hi_longest_shared_words_by_translation": {k: longest_shared_words_hi(v.get("meaning_hi", ""), t)
                                                               for k, t in hindi.items() if t.strip()},
            "iast_matches_devanagari": v["iast"] == S.transliterate(v["devanagari"], S.DEVANAGARI, S.IAST),
            "meaning_longest_shared_words": longest_shared_words(v["meaning_en"], witness_en),
        }
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    bad = [k for k, r in report.items() if not (r["matches_critical_edition"] and r["iast_matches_devanagari"])]
    print(f"{len(report)} verses; {len(bad)} not matching the critical edition: {bad}")
    for k, r in report.items():
        shared = max([r["meaning_longest_shared_words"], *r["meaning_longest_shared_words_by_translation"].values()])
        print(k, "editions", r["editions_compared"], "translations", len(r["translations_compared"]),
              "| witness", r["witness_diffs"], "| third", r["third_edition_diffs"], "| shared", shared)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
