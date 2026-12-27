"""What the update and the button have in common."""

from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import VersionCoordinator


class Wohnung3dEntity(CoordinatorEntity[VersionCoordinator]):
    """Belongs to the one device of this integration."""

    _attr_has_entity_name = True

    def __init__(self, coordinator: VersionCoordinator, key: str) -> None:
        """Set names and identity."""
        super().__init__(coordinator)
        self._attr_translation_key = key
        self._attr_unique_id = f"{DOMAIN}_{key}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, DOMAIN)},
            name="Wohnung 3D",
            entry_type=DeviceEntryType.SERVICE,
        )
