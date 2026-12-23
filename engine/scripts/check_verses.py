"""Compares every launch verse with two independent editions and writes a report.

    python scripts/check_verses.py            # downloads sources once into data/verse_sources/

Primary text (what we store): the critical editions.
  Gita:    BORI Mahabharata critical edition text (Tokunaga et al., rev. John Smith), GRETIL
  Valmiki: Baroda critical edition (Muneo Tokunaga's e-text)
Second witness (independent, vulgate): gita/gita dataset; IIT Kanpur Valmiki Ramayana text
(via the Valmiki_Ramayan_Dataset). The witness English is used only to compare meanings: the
report records the longest run of words our meaning shares with it, never the text itself.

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
}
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
    report = {}
    for v in verses:
        ours = dev_to_norm(v["devanagari"])
        if v["book"] == "bhagavad_gita":
            primary = norm_iast(" ".join(gita_ce[v["ref"]]))
            w = gita_w[v["ref"]]
            witness = dev_to_norm(re.sub(r"श्री\s*भगवानुवाच", "", w["text"]))
            witness_en = w.get("word_meanings", "")
        else:
            primary = dev_to_norm(" ".join(val_ce[v["ref"]]))
            k, s, n = v["ref_vulgate"].split(".")
            w = val_w[(KANDA[k], s, n)]
            witness = dev_to_norm(w["shloka_text"])
            witness_en = (w.get("explanation") or "") + " " + (w.get("translation") or "")
        report[v["id"]] = {
            "matches_critical_edition": ours == primary,
            "critical_edition_diffs": diffs(ours, primary),
            "witness_diffs": diffs(ours, witness),
            "iast_matches_devanagari": v["iast"] == S.transliterate(v["devanagari"], S.DEVANAGARI, S.IAST),
            "meaning_longest_shared_words": longest_shared_words(v["meaning_en"], witness_en),
        }
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    bad = [k for k, r in report.items() if not (r["matches_critical_edition"] and r["iast_matches_devanagari"])]
    print(f"{len(report)} verses; {len(bad)} not matching the critical edition: {bad}")
    for k, r in report.items():
        if r["witness_diffs"] or r["meaning_longest_shared_words"] >= 6:
            print(k, "witness:", r["witness_diffs"], "shared words:", r["meaning_longest_shared_words"])
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
