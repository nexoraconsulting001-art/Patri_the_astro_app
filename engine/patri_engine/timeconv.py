"""Birth time (local clock time + IANA zone) to world time.

Uses the IANA time-zone database (Python zoneinfo + the pinned `tzdata`
package), which includes historical offsets such as India's wartime clock
(UTC+6:30 in 1942-45) and daylight saving anywhere in the world.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo


@dataclass(frozen=True)
class WorldTime:
    utc: datetime  # timezone-aware, UTC
    utc_offset_hours: float  # offset that was in force at the birth place
    ambiguous: bool  # clock time happened twice (end of daylight saving)
    nonexistent: bool  # clock time never happened (start of daylight saving)


def local_to_utc(local: datetime, tz_name: str) -> WorldTime:
    """Convert a naive local clock time at `tz_name` to UTC.

    For an ambiguous time the earlier instant (first occurrence) is used and
    flagged; for a nonexistent time the offset before the jump is used and
    flagged, so the app can ask the user to confirm.
    """
    if local.tzinfo is not None:
        raise ValueError("local time must be naive (no tzinfo); pass the zone separately")
    zone = ZoneInfo(tz_name)
    first = local.replace(tzinfo=zone, fold=0)
    second = local.replace(tzinfo=zone, fold=1)
    off_first = first.utcoffset()
    off_second = second.utcoffset()
    ambiguous = False
    nonexistent = False
    if off_first != off_second:
        # Either a repeated hour or a skipped hour. Round-trip tells which.
        back = first.astimezone(timezone.utc).astimezone(zone).replace(tzinfo=None)
        if back == local:
            ambiguous = True
        else:
            nonexistent = True
    assert off_first is not None
    utc = (local - off_first).replace(tzinfo=timezone.utc)
    return WorldTime(
        utc=utc,
        utc_offset_hours=off_first / timedelta(hours=1),
        ambiguous=ambiguous,
        nonexistent=nonexistent,
    )
