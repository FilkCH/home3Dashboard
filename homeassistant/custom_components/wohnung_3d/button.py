"""Goes back to the version before."""

from __future__ import annotations

from typing import Any

from homeassistant.components.button import ButtonEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import Wohnung3dEntry
from .entity import Wohnung3dEntity


async def async_setup_entry(
    hass: HomeAssistant, entry: Wohnung3dEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Add the button."""
    async_add_entities([GoBackButton(entry.runtime_data, "go_back")])


class GoBackButton(Wohnung3dEntity, ButtonEntity):
    """Only available while there is a version to go back to."""

    @property
    def available(self) -> bool:
        """Works without internet, the files are kept in Home Assistant."""
        return self.coordinator.previous is not None

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Tell which version the button leads to."""
        previous = self.coordinator.previous
        return {"version": previous and previous.version}

    async def async_press(self) -> None:
        """Go back."""
        await self.coordinator.async_go_back()
