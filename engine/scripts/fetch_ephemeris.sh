#!/usr/bin/env bash
# Download NASA JPL DE440 (short version, 1849-12-26 to 2150-01-22, ~32 MB)
# into engine/data/. JPL ephemerides are free to use.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p data
out=data/de440s.bsp
url=https://ssd.jpl.nasa.gov/ftp/eph/planets/bsp/de440s.bsp
if [ ! -s "$out" ]; then
  curl -fsSL --retry 4 --retry-delay 5 -o "$out.part" "$url"
  mv "$out.part" "$out"
fi
size=$(wc -c < "$out")
if [ "$size" -lt 30000000 ]; then
  echo "de440s.bsp looks truncated ($size bytes)" >&2
  exit 1
fi
sha256sum "$out"
# Check the file opens and covers the expected dates.
PATRI_EPHEMERIS="$out" python -c "
from patri_engine.ephemeris import coverage_jd
s, e = coverage_jd()
assert s <= 2396759.0 and e >= 2506330.0, (s, e)
print('de440s.bsp covers JD', s, 'to', e)
"
