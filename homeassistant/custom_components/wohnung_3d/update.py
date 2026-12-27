"""Shows the installed and the newest version."""

from __future__ import annotations

from typing import Any

from homeassistant.components.update import UpdateEntity, UpdateEntityFeature
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import Wohnung3dEntry
from .entity import Wohnung3dEntity


async def async_setup_entry(
    hass: HomeAssistant, entry: Wohnung3dEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Add the update."""
    async_add_entities([CardUpdate(entry.runtime_data, "card")])


class CardUpdate(Wohnung3dEntity, UpdateEntity):
    """New versions install themselves. Installing by hand is for after going back."""

    _attr_auto_update = True
    _attr_supported_features = UpdateEntityFeature.INSTALL | UpdateEntityFeature.RELEASE_NOTES
    _attr_title = "Wohnung 3D"

    @property
    def available(self) -> bool:
        """Stay available without internet."""
        return True

    @property
    def installed_version(self) -> str | None:
        """Version of the files in Home Assistant."""
        installed = self.coordinator.installed
        return installed and installed.version

    @property
    def latest_version(self) -> str | None:
        """Newest published version."""
        release = self.coordinator.data
        return release.version if release else self.installed_version

    @property
    def release_url(self) -> str | None:
        """Page of the newest version."""
        release = self.coordinator.data
        return release and release.page

    async def async_release_notes(self) -> str | None:
        """Part of the changelog about the newest version."""
        release = self.coordinator.data
        return release and release.notes

    async def async_install(self, version: str | None, backup: bool, **kwargs: Any) -> None:
        """Install the newest version."""
        await self.coordinator.async_install_latest()
