"""Copies new versions of the Wohnung 3D card from GitHub, and connects it to Seerr."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.typing import ConfigType

from .const import DOMAIN, RELOAD_URL, SIGNAL_INSTALLED
from .coordinator import VersionCoordinator, Wohnung3dEntry
from .installer import dashboards_with_card
from .seerr import SeerrError, find_seerr

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
PLATFORMS = [Platform.BUTTON, Platform.UPDATE]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Add the script that reloads open dashboards. It works even if the card itself is broken."""
    script = Path(__file__).parent / "reload.js"
    await hass.http.async_register_static_paths([StaticPathConfig(RELOAD_URL, str(script), False)])
    add_extra_js_url(hass, RELOAD_URL)
    for command in (subscribe, trending, request_title):
        websocket_api.async_register_command(hass, command)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: Wohnung3dEntry) -> bool:
    """Start looking for versions."""
    coordinator = entry.runtime_data = VersionCoordinator(hass, entry)
    await coordinator.async_load()
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    # In the background: going back must also work while GitHub cannot be reached
    entry.async_create_background_task(hass, coordinator.async_refresh(), "wohnung_3d first check")
    return True


async def async_unload_entry(hass: HomeAssistant, entry: Wohnung3dEntry) -> bool:
    """Stop looking for versions. The installed files stay."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)


@websocket_api.websocket_command({vol.Required("type"): "wohnung_3d/subscribe"})
@websocket_api.async_response
async def subscribe(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Tell a page which build is installed, now and after every installation."""
    if _coordinator(hass) is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "Not set up")
        return

    async def send() -> None:
        paths = list(await dashboards_with_card(hass))
        if coordinator := _coordinator(hass):
            event = {"build": coordinator.build, "dashboards": paths}
            connection.send_message(websocket_api.event_message(msg["id"], event))

    @callback
    def installed() -> None:
        hass.async_create_task(send())

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(
        hass, SIGNAL_INSTALLED, installed
    )
    connection.send_result(msg["id"])
    await send()


@websocket_api.websocket_command(
    {vol.Required("type"): "wohnung_3d/trending", vol.Required("language"): str}
)
@websocket_api.async_response
async def trending(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send the movies and shows that are trending today."""
    try:
        connection.send_result(msg["id"], await find_seerr(hass).trending(msg["language"]))
    except SeerrError as err:
        connection.send_error(msg["id"], err.code, str(err))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "wohnung_3d/request",
        vol.Required("media_type"): vol.In(["movie", "tv"]),
        vol.Required("media_id"): cv.positive_int,
        vol.Optional("seasons", default="all"): vol.Any("all", [cv.positive_int]),
    }
)
@websocket_api.async_response
async def request_title(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Request a movie or show in Seerr."""
    try:
        await find_seerr(hass).request(msg["media_type"], msg["media_id"], msg["seasons"])
        connection.send_result(msg["id"])
    except SeerrError as err:
        connection.send_error(msg["id"], err.code, str(err))


def _coordinator(hass: HomeAssistant) -> VersionCoordinator | None:
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.state is ConfigEntryState.LOADED:
            return entry.runtime_data
    return None
