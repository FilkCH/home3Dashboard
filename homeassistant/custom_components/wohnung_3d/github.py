"""Reads the published versions from GitHub."""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
import hashlib
from typing import Any

from aiohttp import ClientError, ClientResponse, ClientSession, ClientTimeout

from .const import PACKAGE_NAME, REPOSITORY
from .package import InvalidPackage

API = f"https://api.github.com/repos/{REPOSITORY}"
JSON = "application/vnd.github+json"
BINARY = "application/octet-stream"


class GitHubError(Exception):
    """GitHub cannot be reached or answered with an error."""


class TokenRejected(GitHubError):
    """The token is wrong or has expired."""


class NoAccess(GitHubError):
    """The token is valid but does not allow reading this repository."""


@dataclass(frozen=True)
class Release:
    """One published version."""

    version: str
    notes: str
    page: str
    package_url: str
    sha256: str | None


class GitHub:
    """The few requests that are needed, all read-only."""

    def __init__(self, session: ClientSession, token: str) -> None:
        """Remember the token. It is only ever sent to api.github.com."""
        self._session = session
        self._token = token

    async def check_access(self) -> None:
        """Raise if the token cannot read the releases of the repository."""
        # Unlike the repository itself, this needs the permission to read contents
        if await self._get(f"{API}/releases?per_page=1") is None:
            raise NoAccess("the token does not allow reading the repository")

    async def latest(self) -> Release | None:
        """Return the newest version, or None while nothing is published."""
        if (data := await self._get(f"{API}/releases/latest")) is None:
            await self.check_access()
            return None
        return _release(data)

    async def find(self, version: str) -> Release | None:
        """Return a certain version, or None if it was never published."""
        data = await self._get(f"{API}/releases/tags/v{version}")
        return data and _release(data)

    async def download(self, release: Release) -> bytes:
        """Download the package and compare it with GitHub's checksum."""
        data = await self._request(release.package_url, BINARY, lambda response: response.read())
        if data is None:
            raise GitHubError(f"the package of version {release.version} is gone")
        if release.sha256 and hashlib.sha256(data).hexdigest() != release.sha256:
            raise InvalidPackage("the download is damaged")
        return data

    async def _get(self, url: str) -> Any:
        return await self._request(url, JSON, lambda response: response.json())

    async def _request(
        self, url: str, accept: str, read: Callable[[ClientResponse], Awaitable[Any]]
    ) -> Any:
        """Return the answer, or None if GitHub does not know the address."""
        # aiohttp drops the token when a download is redirected to another server
        headers = {"Authorization": f"Bearer {self._token}", "Accept": accept}
        try:
            async with self._session.get(
                url, headers=headers, timeout=ClientTimeout(total=120)
            ) as response:
                if response.status == 401:
                    raise TokenRejected("GitHub rejected the token")
                if response.status == 404:
                    return None
                if response.status == 403 and not _is_rate_limit(response):
                    raise NoAccess("the token does not allow reading the repository")
                if response.status != 200:
                    raise GitHubError(f"GitHub answered with status {response.status}")
                return await read(response)
        except (ClientError, asyncio.TimeoutError, ValueError) as err:
            raise GitHubError(f"GitHub cannot be reached: {err!r}") from err


def _is_rate_limit(response: ClientResponse) -> bool:
    headers = response.headers
    return headers.get("X-RateLimit-Remaining") == "0" or "Retry-After" in headers


def _release(data: dict[str, Any]) -> Release:
    asset = next((a for a in data["assets"] if a["name"] == PACKAGE_NAME), None)
    if asset is None:
        raise GitHubError(f"release {data['tag_name']} has no {PACKAGE_NAME}")
    algorithm, _, digest = (asset.get("digest") or "").partition(":")
    return Release(
        version=data["tag_name"].removeprefix("v"),
        notes=data.get("body") or "",
        page=data["html_url"],
        package_url=asset["url"],
        sha256=digest if algorithm == "sha256" else None,
    )
