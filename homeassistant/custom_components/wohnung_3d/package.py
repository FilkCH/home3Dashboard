"""One version of the card with its theme and dashboard."""

from __future__ import annotations

from dataclasses import dataclass
from io import BytesIO
import re
from typing import Any
import zipfile

import yaml

from .const import CARD_FILE, THEME_FILE

MAX_FILE_SIZE = 20 * 1024 * 1024
BANNER = re.compile(r"/\* Wohnung 3D (\d[\w.\-]*), Home Assistant card")


class InvalidPackage(Exception):
    """The downloaded file is not a usable version."""


@dataclass(frozen=True)
class Package:
    """The files of one version. Kept in storage, so going back needs no download."""

    version: str
    card: str
    theme: str | None
    # None: unknown, because this version was copied by hand and never published
    dashboard: dict[str, Any] | None


def version_of_card(card: str) -> str | None:
    """Read the version from the first line of the card."""
    match = BANNER.match(card)
    return match[1] if match else None


def read_package(data: bytes, version: str) -> Package:
    """Read the release zip. Nothing is written before every file was checked."""
    try:
        with zipfile.ZipFile(BytesIO(data)) as archive:

            def text(name: str) -> str:
                if archive.getinfo(name).file_size > MAX_FILE_SIZE:
                    raise InvalidPackage(f"{name} is too large")
                return archive.read(name).decode()

            card = text(f"config/{CARD_FILE}")
            theme = text(f"config/{THEME_FILE}")
            dashboard = yaml.safe_load(text("dashboard.yaml"))
            themes = yaml.safe_load(theme)
    except (zipfile.BadZipFile, KeyError, UnicodeDecodeError, yaml.YAMLError) as err:
        raise InvalidPackage(f"the package cannot be read: {err}") from err
    if version_of_card(card) != version:
        raise InvalidPackage(f"the card in the package is not version {version}")
    if not isinstance(themes, dict):
        raise InvalidPackage("the theme is empty")
    if not isinstance(dashboard, dict) or not dashboard.get("views"):
        raise InvalidPackage("the dashboard has no views")
    return Package(version, card, theme, dashboard)
