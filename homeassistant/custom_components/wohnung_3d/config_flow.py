"""Asks for the GitHub token."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult
from homeassistant.const import CONF_TOKEN
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import TextSelector, TextSelectorConfig, TextSelectorType

from .const import DOMAIN
from .github import GitHub, GitHubError, NoAccess, TokenRejected

FORM = vol.Schema(
    {vol.Required(CONF_TOKEN): TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD))}
)
LINKS = {"token_page": "https://github.com/settings/personal-access-tokens/new"}


class Wohnung3dConfigFlow(ConfigFlow, domain=DOMAIN):
    """Set up, and enter a new token once the old one has expired."""

    async def _check(self, token: str) -> dict[str, str]:
        try:
            await GitHub(async_get_clientsession(self.hass), token).check_access()
        except TokenRejected:
            return {"base": "invalid_auth"}
        except NoAccess:
            return {"base": "no_access"}
        except GitHubError:
            return {"base": "cannot_connect"}
        return {}

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Set up."""
        errors = {}
        if user_input:
            token = user_input[CONF_TOKEN].strip()
            if not (errors := await self._check(token)):
                return self.async_create_entry(title="Wohnung 3D", data={CONF_TOKEN: token})
        return self.async_show_form(
            step_id="user", data_schema=FORM, errors=errors, description_placeholders=LINKS
        )

    async def async_step_reauth(self, entry_data: Mapping[str, Any]) -> ConfigFlowResult:
        """GitHub no longer accepts the token."""
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Enter a new token."""
        errors = {}
        if user_input:
            token = user_input[CONF_TOKEN].strip()
            if not (errors := await self._check(token)):
                return self.async_update_reload_and_abort(
                    self._get_reauth_entry(), data={CONF_TOKEN: token}
                )
        return self.async_show_form(
            step_id="reauth_confirm",
            data_schema=FORM,
            errors=errors,
            description_placeholders=LINKS,
        )
