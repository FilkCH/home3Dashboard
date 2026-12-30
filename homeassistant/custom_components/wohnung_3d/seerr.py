"""Reads what is trending from Seerr and requests it, with the connection of its own integration."""

from __future__ import annotations

import asyncio
from typing import Any

from aiohttp import ClientError, ClientSession, ClientTimeout
from yarl import URL

from homeassistant.const import CONF_API_KEY, CONF_HOST, CONF_PORT, CONF_SSL
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession

SEERR_DOMAIN = "overseerr"
TOP = 10
# Seerr's numbers for the state of a title or season
STATUS = {2: "requested", 3: "requested", 4: "partial", 5: "available"}
BLOCKLISTED = 6
# Seerr's numbers for requests that are waiting or approved
OPEN_REQUESTS = (1, 2)
POSTERS = "https://image.tmdb.org/t/p/w342"


class SeerrError(Exception):
    """Has a code that the card translates, and Seerr's own words if there are any."""

    def __init__(self, code: str, message: str = "") -> None:
        """Remember both."""
        super().__init__(message or code)
        self.code = code


class Seerr:
    """The few requests that are needed. The API key never leaves Home Assistant."""

    def __init__(self, session: ClientSession, url: URL, key: str) -> None:
        """Prepare, without contacting Seerr yet."""
        self._session = session
        self._url = url / "api/v1"
        self._headers = {"X-Api-Key": key, "Accept": "application/json"}

    async def trending(self, language: str) -> dict[str, list[dict[str, Any]]]:
        """Return the movies and shows of today, the most popular first."""
        movies, shows = await asyncio.gather(
            self._top("movie", language), self._top("tv", language)
        )
        seasons = await asyncio.gather(*(self._seasons(show["id"]) for show in shows))
        for show, found in zip(shows, seasons, strict=True):
            show["seasons"] = found
        return {"movies": movies, "shows": shows}

    async def request(self, media_type: str, media_id: int, seasons: str | list[int]) -> None:
        """Request a movie, or seasons of a show."""
        body: dict[str, Any] = {"mediaType": media_type, "mediaId": media_id}
        if media_type == "tv":
            body["seasons"] = seasons
        status, answer = await self._send("POST", "request", json=body)
        # 202 = accepted, but there was nothing left to request
        if status != 201:
            raise SeerrError("refused", _message(answer))

    async def _top(self, media_type: str, language: str) -> list[dict[str, Any]]:
        query = {"page": 1, "language": language, "mediaType": media_type, "timeWindow": "day"}
        status, answer = await self._send("GET", "discover/trending", params=query)
        if status == 400:  # it does not know mediaType and timeWindow
            raise SeerrError("too_old", _message(answer))
        if status != 200:
            raise SeerrError("cannot_connect", _message(answer))
        titles = [_title(result) for result in answer["results"] if not _is_blocked(result)]
        return titles[:TOP]

    async def _seasons(self, show: int) -> list[dict[str, Any]] | None:
        """Return the number and state of each season. The list works without them."""
        try:
            status, answer = await self._send("GET", f"tv/{show}")
        except SeerrError:
            return None
        return _seasons_of(answer) if status == 200 else None

    async def _send(self, method: str, path: str, **options: Any) -> tuple[int, dict[str, Any]]:
        try:
            async with self._session.request(
                method,
                self._url / path,
                headers=self._headers,
                timeout=ClientTimeout(total=20),
                **options,
            ) as response:
                answer = await response.json()
                return response.status, answer if isinstance(answer, dict) else {}
        except (ClientError, TimeoutError, ValueError) as err:
            raise SeerrError("cannot_connect", f"Seerr cannot be reached: {err!r}") from err


def find_seerr(hass: HomeAssistant) -> Seerr:
    """Use the address and key that were entered in Home Assistant's integration for Seerr."""
    # Also while that integration is not running: then the request says what is wrong
    for entry in hass.config_entries.async_entries(SEERR_DOMAIN, include_disabled=False):
        data = entry.data
        url = URL.build(
            scheme="https" if data[CONF_SSL] else "http",
            host=data[CONF_HOST],
            port=data[CONF_PORT],
        )
        return Seerr(async_get_clientsession(hass), url, data[CONF_API_KEY])
    raise SeerrError("not_connected", "Seerr is not set up in Home Assistant")


def _is_blocked(result: dict[str, Any]) -> bool:
    return (result.get("mediaInfo") or {}).get("status") == BLOCKLISTED


def _title(result: dict[str, Any]) -> dict[str, Any]:
    """Only what the card shows."""
    poster = result.get("posterPath")
    date = result.get("releaseDate") or result.get("firstAirDate") or ""
    return {
        "id": result["id"],
        "title": result.get("title") or result.get("name") or "",
        "year": date[:4],
        "rating": result.get("voteAverage") or 0,
        "overview": result.get("overview") or "",
        "poster": f"{POSTERS}{poster}" if poster else None,
        "status": STATUS.get((result.get("mediaInfo") or {}).get("status")),
    }


def _seasons_of(show: dict[str, Any]) -> list[dict[str, Any]]:
    """Without season 0, which holds the specials."""
    media = show.get("mediaInfo") or {}
    states = {
        season["seasonNumber"]: "requested"
        for request in media.get("requests") or []
        if request.get("status") in OPEN_REQUESTS and not request.get("is4k")
        for season in request.get("seasons") or []
    }
    for season in media.get("seasons") or []:
        if state := STATUS.get(season.get("status")):
            states[season["seasonNumber"]] = state
    numbers = sorted(season["seasonNumber"] for season in show.get("seasons") or [])
    return [{"number": n, "status": states.get(n)} for n in numbers if n > 0]


def _message(answer: dict[str, Any]) -> str:
    return str(answer.get("message") or "")
