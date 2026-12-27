"""A simulated GitHub and a Home Assistant with the dashboard in it."""

from copy import deepcopy
from datetime import timedelta
import hashlib
from io import BytesIO
import json
import zipfile

from homeassistant.components.lovelace.const import LOVELACE_DATA
from homeassistant.setup import async_setup_component
import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)
import yaml

from custom_components.wohnung_3d.const import (
    CARD_FILE,
    CARD_URL,
    CHECK_INTERVAL,
    DOMAIN,
    THEME_FILE,
)
from custom_components.wohnung_3d.github import API

DASHBOARD = {
    "title": "Apartment",
    "views": [
        {
            "path": "wohnung",
            "cards": [{"type": "custom:wohnung-3d-card", "kiosk": True, "idle_seconds": 10}],
        },
        {"path": "geraete", "cards": [{"type": "heading", "heading": "My widgets"}]},
    ],
}


def card(version):
    return f"/* Wohnung 3D {version}, Home Assistant card. */\n"


def package(version, dashboard=DASHBOARD, card_text=None):
    buffer = BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr(f"config/{CARD_FILE}", card_text or card(version))
        archive.writestr(f"config/{THEME_FILE}", f"Wohnung Nacht:\n  made-for: '{version}'\n")
        archive.writestr("dashboard.yaml", yaml.safe_dump(dashboard))
    return buffer.getvalue()


class FakeGitHub:
    """Publishes versions. The last one is the newest."""

    def __init__(self, mock):
        self.mock = mock
        self.releases = []
        self.serve()

    def publish(self, version, dashboard=DASHBOARD, data=None, sha256=None):
        data = data or package(version, dashboard)
        self.releases.append((version, data, sha256 or hashlib.sha256(data).hexdigest()))
        self.serve()

    def serve(self, status=None):
        """Answer like GitHub, or always with this status."""
        self.mock.clear_requests()
        if status:
            for path in ("releases/latest", "releases?per_page=1"):
                self.mock.get(f"{API}/{path}", status=status)
            return
        listed = []
        for version, data, sha256 in self.releases:
            url = f"{API}/releases/assets/{version}"
            asset = {"name": "wohnung-3d-package.zip", "url": url, "digest": f"sha256:{sha256}"}
            release = {
                "tag_name": f"v{version}",
                "body": f"Notes of {version}",
                "html_url": f"https://github.com/{version}",
                "assets": [asset],
            }
            listed.append(release)
            self.mock.get(f"{API}/releases/tags/v{version}", text=json.dumps(release))
            self.mock.get(url, content=data)
        self.mock.get(f"{API}/releases?per_page=1", text=json.dumps(listed))
        if listed:
            self.mock.get(f"{API}/releases/latest", text=json.dumps(listed[-1]))
        else:
            self.mock.get(f"{API}/releases/latest", status=404)
        self.mock.get(f"{API}/releases/tags/v1.0.0", status=404)


class Home:
    """Shortcuts to what the tests look at."""

    def __init__(self, hass, config):
        self.hass = hass
        self.config = config
        self.entry = MockConfigEntry(domain=DOMAIN, data={"token": "secret"})

    async def start(self):
        self.entry.add_to_hass(self.hass)
        assert await async_setup_component(self.hass, DOMAIN, {})
        await self.settle()

    async def settle(self):
        await self.hass.async_block_till_done(wait_background_tasks=True)

    async def check(self):
        await self.entry.runtime_data.async_refresh()
        await self.settle()

    async def wait(self, freezer):
        """Let time pass until the next check by itself."""
        freezer.tick(CHECK_INTERVAL + timedelta(minutes=1))
        async_fire_time_changed(self.hass)
        await self.settle()

    async def press_back(self):
        await self.hass.services.async_call(
            "button", "press", {"entity_id": self.entity("button")}, blocking=True
        )
        await self.settle()

    def entity(self, domain):
        [entity] = self.hass.states.async_entity_ids(domain)
        return entity

    @property
    def update(self):
        return self.hass.states.get(self.entity("update"))

    @property
    def files(self):
        return (self.config / CARD_FILE).read_text(), (self.config / THEME_FILE).read_text()

    @property
    def lovelace(self):
        return self.hass.data[LOVELACE_DATA]

    async def resource(self):
        await self.lovelace.resources.async_get_info()  # loads them
        [item] = self.lovelace.resources.async_items()
        return item["url"]

    async def dashboard(self):
        return await self.lovelace.dashboards["my-home"].async_load(False)

    async def edit_dashboard(self, config):
        await self.lovelace.dashboards["my-home"].async_save(deepcopy(config))


@pytest.fixture(autouse=True)
def integration(enable_custom_integrations):
    """Let Home Assistant find custom_components."""


@pytest.fixture
def github(aioclient_mock):
    return FakeGitHub(aioclient_mock)


@pytest.fixture
async def home(hass, tmp_path, hass_storage, github):
    """Version 1.0.0 was copied by hand, as described in docs/install.md."""
    hass.config.config_dir = str(tmp_path)
    (tmp_path / "configuration.yaml").write_text(
        "frontend:\n  themes: !include_dir_merge_named themes\n"
    )
    for name, text in ((CARD_FILE, card("1.0.0")), (THEME_FILE, "Wohnung Nacht:\n  a: b\n")):
        (tmp_path / name).parent.mkdir(parents=True)
        (tmp_path / name).write_text(text)
    hass_storage["lovelace_dashboards"] = {
        "version": 1,
        "data": {
            "items": [
                {
                    "id": "my_home",
                    "url_path": "my-home",
                    "title": "Home",
                    "mode": "storage",
                    "show_in_sidebar": True,
                    "require_admin": False,
                }
            ]
        },
    }
    hass_storage["lovelace.my_home"] = {"version": 1, "data": {"config": deepcopy(DASHBOARD)}}
    hass_storage["lovelace_resources"] = {
        "version": 1,
        "data": {"items": [{"id": "a", "type": "module", "url": f"{CARD_URL}?v=22"}]},
    }
    assert await async_setup_component(hass, "frontend", {"frontend": {}})
    assert await async_setup_component(hass, "lovelace", {})
    return Home(hass, tmp_path)
