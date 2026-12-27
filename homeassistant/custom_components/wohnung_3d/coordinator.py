"""Looks for new versions, installs them and goes back when asked."""

from __future__ import annotations

import asyncio
from dataclasses import asdict, replace
import logging
from pathlib import Path
import time
from typing import Any

from awesomeversion import AwesomeVersion

from homeassistant.config_entries import SOURCE_REAUTH, ConfigEntry
from homeassistant.const import CONF_TOKEN
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.storage import Store
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .const import CHECK_INTERVAL, DOMAIN, SIGNAL_INSTALLED
from .github import GitHub, GitHubError, NoAccess, Release, TokenRejected
from .installer import install, read_copied_by_hand
from .package import InvalidPackage, Package, read_package

_LOGGER = logging.getLogger(__name__)

type Wohnung3dEntry = ConfigEntry[VersionCoordinator]


class VersionCoordinator(DataUpdateCoordinator[Release | None]):
    """Its data is the newest published version."""

    config_entry: Wohnung3dEntry

    def __init__(self, hass: HomeAssistant, entry: Wohnung3dEntry) -> None:
        """Prepare, without contacting GitHub yet."""
        super().__init__(
            hass, _LOGGER, config_entry=entry, name=DOMAIN, update_interval=CHECK_INTERVAL
        )
        self._github = GitHub(async_get_clientsession(hass), entry.data[CONF_TOKEN])
        self._store: Store[dict[str, Any]] = Store(hass, 1, DOMAIN)
        self._lock = asyncio.Lock()
        self.installed: Package | None = None
        self.previous: Package | None = None
        # the version somebody went back from; it is not installed again by itself
        self.rejected: str | None = None
        # differs after every installation, open pages reload when it changes
        self.build = ""

    async def async_load(self) -> None:
        """Restore what was installed before the restart."""
        if not (stored := await self._store.async_load()):
            return
        self.installed = Package(**stored["installed"]) if stored["installed"] else None
        self.previous = Package(**stored["previous"]) if stored["previous"] else None
        self.rejected = stored["rejected"]
        self.build = stored["build"]

    async def _async_update_data(self) -> Release | None:
        try:
            release = await self._github.latest()
            async with self._lock:
                if self.installed is None:
                    await self._adopt()
                if release and self._is_wanted(release.version):
                    await self._install(release)
        except (TokenRejected, NoAccess) as err:
            # Not ConfigEntryAuthFailed: Home Assistant would then never look again by itself,
            # but GitHub also answers like this during an outage
            self.config_entry.async_start_reauth(self.hass)
            raise UpdateFailed(str(err)) from err
        except (GitHubError, InvalidPackage, HomeAssistantError, OSError) as err:
            raise UpdateFailed(str(err)) from err
        self._stop_asking_for_token()
        return release

    def _stop_asking_for_token(self) -> None:
        """The token works after all."""
        for flow in list(self.config_entry.async_get_active_flows(self.hass, {SOURCE_REAUTH})):
            self.hass.config_entries.flow.async_abort(flow["flow_id"])

    def _is_wanted(self, version: str) -> bool:
        if version == self.rejected:
            return False
        return self.installed is None or AwesomeVersion(version) > AwesomeVersion(
            self.installed.version
        )

    async def _adopt(self) -> None:
        """Take over a version that was copied by hand, to be able to go back to it."""
        package = await self.hass.async_add_executor_job(
            read_copied_by_hand, Path(self.hass.config.config_dir)
        )
        if package is None:
            return
        # Its original dashboard shows which parts of the current one are own edits
        if release := await self._github.find(package.version):
            original = await self._download(release)
            package = replace(package, dashboard=original.dashboard)
        self.installed = package
        await self._save()

    async def _download(self, release: Release) -> Package:
        data = await self._github.download(release)
        return await self.hass.async_add_executor_job(read_package, data, release.version)

    async def _install(self, release: Release) -> None:
        package = await self._download(release)
        await self._switch_to(package, previous=self.installed, rejected=None)

    async def _switch_to(
        self, package: Package, previous: Package | None, rejected: str | None
    ) -> None:
        build = f"{package.version}-{int(time.time())}"
        await install(self.hass, package, self.installed, build)
        self.installed, self.previous = package, previous
        self.rejected, self.build = rejected, build
        await self._save()
        _LOGGER.info("Version %s is installed", package.version)
        async_dispatcher_send(self.hass, SIGNAL_INSTALLED)

    async def _save(self) -> None:
        await self._store.async_save(
            {
                "installed": self.installed and asdict(self.installed),
                "previous": self.previous and asdict(self.previous),
                "rejected": self.rejected,
                "build": self.build,
            }
        )

    async def async_install_latest(self) -> None:
        """Install the newest version now, also one that somebody went back from."""
        try:
            async with self._lock:
                if self.data and (
                    self.installed is None or self.data.version != self.installed.version
                ):
                    await self._install(self.data)
        except (GitHubError, InvalidPackage, OSError) as err:
            raise HomeAssistantError(f"Installing failed: {err}") from err
        self.async_update_listeners()

    async def async_go_back(self) -> None:
        """Return to the version before. Works without internet."""
        try:
            async with self._lock:
                if self.previous is None or self.installed is None:
                    raise HomeAssistantError("There is no version to go back to")
                await self._switch_to(
                    self.previous, previous=None, rejected=self.installed.version
                )
        except OSError as err:
            raise HomeAssistantError(f"Going back failed: {err}") from err
        self.async_update_listeners()
