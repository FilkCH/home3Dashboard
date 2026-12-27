"""Copying new versions and going back, in a real Home Assistant with a simulated GitHub."""

from copy import deepcopy

from homeassistant.config_entries import SOURCE_REAUTH, SOURCE_USER
from homeassistant.exceptions import HomeAssistantError
import pytest

from custom_components.wohnung_3d import installer
from custom_components.wohnung_3d.const import CARD_URL, DOMAIN

from .conftest import DASHBOARD, card, package

NEW_DASHBOARD = deepcopy(DASHBOARD)
NEW_DASHBOARD["views"][0]["cards"][0]["daylight"] = True


async def test_a_new_version_is_copied_by_itself(home, github, hass_ws_client):
    github.publish("1.0.0")
    await home.start()
    assert home.update.state == "off"
    assert await home.resource() == f"{CARD_URL}?v=22"  # nothing to do yet

    client = await hass_ws_client(home.hass)
    await client.send_json_auto_id({"type": "wohnung_3d/subscribe"})
    assert (await client.receive_json())["success"]
    before = (await client.receive_json())["event"]
    assert before["dashboards"] == ["my-home"]

    github.publish("1.1.0", NEW_DASHBOARD)
    await home.check()

    assert home.files == (card("1.1.0"), "Wohnung Nacht:\n  made-for: '1.1.0'\n")
    assert home.hass.data["frontend_themes"]["Wohnung Nacht"]["made-for"] == "1.1.0"
    assert (await home.resource()).startswith(f"{CARD_URL}?v=1.1.0-")
    assert await home.dashboard() == NEW_DASHBOARD
    assert home.update.attributes["installed_version"] == "1.1.0"
    assert (await client.receive_json())["event"]["build"] != before["build"]


async def test_going_back_and_staying_there(home, github):
    github.publish("1.0.0")
    github.publish("1.1.0", NEW_DASHBOARD)
    await home.start()
    edited = await home.dashboard()
    edited = {**edited, "title": "Mine"}
    await home.edit_dashboard(edited)
    new_build = await home.resource()

    github.serve(status=500)  # works without GitHub
    await home.press_back()
    assert home.files == (card("1.0.0"), "Wohnung Nacht:\n  a: b\n")
    assert await home.resource() != new_build
    assert await home.dashboard() == {**DASHBOARD, "title": "Mine"}
    assert home.hass.states.get(home.entity("button")).state == "unavailable"

    github.serve()
    await home.check()
    assert home.update.attributes["installed_version"] == "1.0.0"
    assert home.update.state == "on"  # still offered, but only installed by hand

    github.publish("1.2.0")
    await home.check()
    assert home.update.attributes["installed_version"] == "1.2.0"


async def test_rejected_version_can_be_installed_by_hand(home, github):
    github.publish("1.1.0")
    await home.start()
    await home.press_back()
    await home.hass.services.async_call(
        "update", "install", {"entity_id": home.entity("update")}, blocking=True
    )
    assert home.files[0] == card("1.1.0")


async def test_state_survives_a_restart(home, github):
    github.publish("1.1.0")
    await home.start()
    await home.press_back()
    assert await home.hass.config_entries.async_reload(home.entry.entry_id)
    await home.settle()
    assert home.update.attributes["installed_version"] == "1.0.0"
    assert home.files[0] == card("1.0.0")


async def test_conflicts_are_reported(home, github, hass_ws_client):
    github.publish("1.0.0")
    await home.start()
    mine = deepcopy(DASHBOARD)
    mine["views"][0]["cards"][0]["idle_seconds"] = 60
    await home.edit_dashboard(mine)
    new = deepcopy(DASHBOARD)
    new["views"][0]["cards"][0]["idle_seconds"] = 20
    github.publish("1.1.0", new)
    await home.check()
    assert await home.dashboard() == mine
    client = await hass_ws_client(home.hass)
    await client.send_json_auto_id({"type": "persistent_notification/get"})
    [notification] = (await client.receive_json())["result"]
    assert "/views/1/cards/1/idle_seconds" in notification["message"]


@pytest.mark.parametrize(
    "broken",
    [
        {"sha256": "0" * 64},
        {"data": b"not a zip"},
        {"data": package("1.1.0", card_text=card("9.9.9"))},
        {"data": package("1.1.0", dashboard={})},
    ],
)
async def test_a_broken_download_changes_nothing(home, github, broken):
    github.publish("1.0.0")
    await home.start()
    files = home.files
    github.publish("1.1.0", **broken)
    await home.check()
    assert home.files == files
    assert await home.resource() == f"{CARD_URL}?v=22"
    assert home.update.attributes["installed_version"] == "1.0.0"


async def test_an_interrupted_installation_is_repeated(home, github, monkeypatch):
    github.publish("1.0.0")
    await home.start()
    github.publish("1.1.0", NEW_DASHBOARD)

    async def fail(*args):
        raise HomeAssistantError("disk full")

    with monkeypatch.context() as patch:
        patch.setattr(installer, "_update_dashboards", fail)
        await home.check()
    assert home.update.attributes["installed_version"] == "1.0.0"
    await home.check()
    assert home.update.attributes["installed_version"] == "1.1.0"
    assert await home.dashboard() == NEW_DASHBOARD


async def test_nothing_published_yet(home):
    await home.start()
    assert home.update.attributes["installed_version"] == "1.0.0"
    assert home.update.state == "off"


async def test_an_expired_token_asks_for_a_new_one(home, github):
    github.publish("1.0.0")
    await home.start()
    github.serve(status=401)
    await home.check()
    [flow] = home.hass.config_entries.flow.async_progress()
    assert flow["context"]["source"] == SOURCE_REAUTH

    github.serve()
    result = await home.hass.config_entries.flow.async_configure(
        flow["flow_id"], {"token": " new "}
    )
    await home.settle()
    assert result["reason"] == "reauth_successful"
    assert home.entry.data["token"] == "new"


@pytest.mark.parametrize("status", [401, 403, 404, 500])
async def test_it_keeps_looking_after_a_refusal(home, github, freezer, status):
    github.publish("1.0.0")
    await home.start()
    github.publish("1.1.0")
    github.serve(status=status)
    await home.wait(freezer)
    assert home.update.attributes["installed_version"] == "1.0.0"

    github.serve()
    await home.wait(freezer)
    assert home.update.attributes["installed_version"] == "1.1.0"
    assert not home.hass.config_entries.flow.async_progress()  # no longer asks for a token


@pytest.mark.parametrize(
    ("status", "error"),
    [(401, "invalid_auth"), (404, "no_access"), (403, "no_access"), (500, "cannot_connect")],
)
async def test_the_token_is_checked(home, github, status, error):
    github.serve(status=status)
    flows = home.hass.config_entries.flow
    form = await flows.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await flows.async_configure(form["flow_id"], {"token": "x"})
    assert result["errors"] == {"base": error}

    github.serve()
    result = await flows.async_configure(form["flow_id"], {"token": "x"})
    await home.settle()
    assert result["type"] == "create_entry"
