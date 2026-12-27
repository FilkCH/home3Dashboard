"""Puts the files of a version in their places in Home Assistant."""

from __future__ import annotations

from copy import deepcopy
import os
from pathlib import Path
from typing import Any

from homeassistant.components import persistent_notification
from homeassistant.components.lovelace.const import LOVELACE_DATA, MODE_STORAGE
from homeassistant.components.lovelace.resources import ResourceStorageCollection
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError

from .const import CARD_FILE, CARD_TYPE, CARD_URL, DOMAIN, THEME_FILE
from .merge import merge
from .package import Package, version_of_card


def write_file(path: Path, text: str) -> None:
    """Replace a file in one step, so the tablet never loads half of it."""
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(f".{path.name}.new")
    temporary.write_text(text, encoding="utf-8")
    os.replace(temporary, path)


def read_copied_by_hand(config: Path) -> Package | None:
    """Return the version that was in place before this integration."""
    card_file, theme_file = config / CARD_FILE, config / THEME_FILE
    if not card_file.exists():
        return None
    card = card_file.read_text(encoding="utf-8")
    theme = theme_file.read_text(encoding="utf-8") if theme_file.exists() else None
    return Package(version_of_card(card) or "0", card, theme, None)


async def install(
    hass: HomeAssistant, package: Package, before: Package | None, build: str
) -> None:
    """Install a version. Can be repeated safely if it was interrupted."""
    config = Path(hass.config.config_dir)
    await hass.async_add_executor_job(write_file, config / CARD_FILE, package.card)
    if package.theme is not None:
        await hass.async_add_executor_job(write_file, config / THEME_FILE, package.theme)

    problems = []
    if not await _update_resource(hass, f"{CARD_URL}?v={build}"):
        problems.append(
            "The dashboard resources are in a YAML file. Raise the number after "
            f"`{CARD_URL}?v=` there yourself, otherwise the tablet keeps the old version."
        )
    if package.dashboard and before and before.dashboard:
        problems += await _update_dashboards(hass, before.dashboard, package.dashboard)
    try:
        await hass.services.async_call("frontend", "reload_themes", blocking=True)
    except HomeAssistantError as err:
        problems.append(f"The themes could not be reloaded: {err}")

    if problems:
        persistent_notification.async_create(
            hass,
            f"Version {package.version} is installed.\n\n" + "\n\n".join(problems),
            "Wohnung 3D",
            DOMAIN,
        )
    else:
        persistent_notification.async_dismiss(hass, DOMAIN)


async def _update_resource(hass: HomeAssistant, url: str) -> bool:
    """Change the card's address, because browsers keep a file while its address stays."""
    resources = hass.data[LOVELACE_DATA].resources
    if not isinstance(resources, ResourceStorageCollection):
        return False
    await resources.async_get_info()  # loads the list if nobody opened a dashboard yet
    values = {"res_type": "module", "url": url}
    found = False
    for item in resources.async_items():
        if item["url"].partition("?")[0].endswith("/wohnung-3d.js"):
            await resources.async_update_item(item["id"], values)
            found = True
    if not found:
        await resources.async_create_item(values)
    return True


async def dashboards_with_card(hass: HomeAssistant) -> dict[str, tuple[Any, dict[str, Any]]]:
    """Return the dashboards that show the card, by their path in the address bar."""
    found = {}
    for url_path, dashboard in hass.data[LOVELACE_DATA].dashboards.items():
        try:
            config = await dashboard.async_load(False)
        except HomeAssistantError:  # empty, or a YAML file with a mistake
            continue
        if _shows_card(config):
            found[url_path or "lovelace"] = (dashboard, config)
    return found


def _shows_card(value: Any) -> bool:
    if isinstance(value, dict):
        return value.get("type") == CARD_TYPE or any(map(_shows_card, value.values()))
    return isinstance(value, list) and any(map(_shows_card, value))


async def _update_dashboards(
    hass: HomeAssistant, base: dict[str, Any], new: dict[str, Any]
) -> list[str]:
    """Bring the changes between two versions into the dashboards. Return what needs a look."""
    if base == new:
        return []
    problems = []
    for path, (dashboard, mine) in (await dashboards_with_card(hass)).items():
        if dashboard.mode != MODE_STORAGE:
            problems.append(
                f"The dashboard `{path}` is a YAML file and was not changed. "
                "`dashboard.yaml` in the release has the new content."
            )
            continue
        conflicts: list[str] = []
        merged = merge(base, mine, new, conflicts)
        if merged != mine:
            await dashboard.async_save(deepcopy(merged))
        if conflicts:
            places = "\n".join(f"- `{place}`" for place in conflicts)
            problems.append(
                f"In the dashboard `{path}`, your own changes were kept in places "
                f"that this version changes too:\n{places}"
            )
    return problems
