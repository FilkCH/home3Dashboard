"""Brings changes of a new version into a dashboard without losing own edits."""

from __future__ import annotations

from typing import Any

MISSING: Any = object()


def merge(base: Any, mine: Any, new: Any, conflicts: list[str], path: str = "") -> Any:
    """Apply what changed from base to new onto mine.

    Where both changed the same place, mine stays and the place is added to conflicts.
    """
    if mine == new or new == base:
        return mine
    if mine == base:
        return new
    if all(isinstance(value, dict) for value in (base, mine, new)) and _same(base, mine):
        result = {}
        for key in [*mine, *(key for key in new if key not in mine)]:
            value = merge(
                base.get(key, MISSING),
                mine.get(key, MISSING),
                new.get(key, MISSING),
                conflicts,
                f"{path}/{key}",
            )
            if value is not MISSING:
                result[key] = value
        return result
    if all(isinstance(value, list) for value in (base, mine, new)):
        common = min(len(base), len(new))
        if len(mine) >= common:
            start = [
                merge(base[i], mine[i], new[i], conflicts, f"{path}/{i + 1}")
                for i in range(common)
            ]
            removed, added, rest = base[common:], new[common:], mine[common:]
            return [
                *start,
                *(item for item in rest if item not in removed),
                *(item for item in added if item not in rest),
            ]
    conflicts.append(path or "/")
    return mine


def _same(one: dict[str, Any], other: dict[str, Any]) -> bool:
    """Whether two views or cards are the same one, not just at the same position."""
    return all(one.get(key) == other.get(key) for key in ("type", "path"))
