"""Trending titles and requests, in a real Home Assistant with a simulated Seerr."""

import json

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

API = "http://seerr.local:5055/api/v1"
TODAY = "mediaType={}&timeWindow=day&page=1&language=de"
KEY = "secret-key"


def movie(number, status=None):
    return {
        "id": number,
        "mediaType": "movie",
        "title": f"Movie {number}",
        "releaseDate": "2026-05-01",
        "voteAverage": 7.25,
        "overview": "A story.",
        "posterPath": f"/{number}.jpg",
        **({"mediaInfo": {"status": status}} if status else {}),
    }


SHOW = {"id": 7, "mediaType": "tv", "name": "Show", "firstAirDate": "", "posterPath": None}


def request(status, *seasons):
    return {"status": status, "is4k": False, "seasons": [{"seasonNumber": n} for n in seasons]}


SEASONS = {
    "seasons": [{"seasonNumber": n} for n in (0, 1, 2, 3, 4)],
    "mediaInfo": {
        "seasons": [{"seasonNumber": 1, "status": 5}, {"seasonNumber": 2, "status": 3}],
        "requests": [request(1, 4), request(3, 3), request(5, 1)],  # waiting, declined, done
    },
}


class FakeSeerr:
    """Answers like Seerr."""

    def __init__(self, mock, client):
        self.mock = mock
        self.client = client

    def serve(self, movies=(), shows=(), status=200):
        for media_type, results in (("movie", movies), ("tv", shows)):
            self.mock.get(
                f"{API}/discover/trending?{TODAY.format(media_type)}",
                status=status,
                text=json.dumps({"results": list(results), "message": "Unknown query parameter"}),
            )

    async def ask(self, command, **data):
        await self.client.send_json_auto_id({"type": f"wohnung_3d/{command}", **data})
        return await self.client.receive_json()


@pytest.fixture
async def seerr(home, github, aioclient_mock, hass_ws_client):
    github.publish("1.0.0")
    await home.start()
    data = {"host": "seerr.local", "port": 5055, "ssl": False, "api_key": KEY}
    MockConfigEntry(domain="overseerr", data=data).add_to_hass(home.hass)
    return FakeSeerr(aioclient_mock, await hass_ws_client(home.hass))


async def test_the_ten_most_popular_today(seerr):
    seerr.serve([movie(1, 5), movie(2, 6), movie(3, 3), *map(movie, range(4, 21))], [SHOW])
    seerr.mock.get(f"{API}/tv/7", text=json.dumps(SEASONS))
    answer = await seerr.ask("trending", language="de")
    movies = answer["result"]["movies"]
    assert [m["id"] for m in movies] == [1, *range(3, 12)]  # without the blocked one
    assert [m["status"] for m in movies[:3]] == ["available", "requested", None]
    assert movies[0]["poster"] == "https://image.tmdb.org/t/p/w342/1.jpg"
    assert movies[0]["year"] == "2026"
    [show] = answer["result"]["shows"]
    assert (show["title"], show["poster"]) == ("Show", None)
    states = {season["number"]: season["status"] for season in show["seasons"]}
    assert states == {1: "available", 2: "requested", 3: None, 4: "requested"}
    assert KEY not in json.dumps(answer)
    assert seerr.mock.mock_calls[-1][3]["X-Api-Key"] == KEY


async def test_shows_appear_without_their_number_of_seasons(seerr):
    seerr.serve([], [SHOW])
    seerr.mock.get(f"{API}/tv/7", exc=TimeoutError)
    answer = await seerr.ask("trending", language="de")
    assert answer["result"]["shows"][0]["seasons"] is None


@pytest.mark.parametrize(
    ("status", "code"), [(400, "too_old"), (403, "cannot_connect"), (500, "cannot_connect")]
)
async def test_failures_have_a_code(seerr, status, code):
    seerr.serve(status=status)
    answer = await seerr.ask("trending", language="de")
    assert answer["error"]["code"] == code


async def test_without_seerr(home, github, hass_ws_client):
    github.publish("1.0.0")
    await home.start()
    client = await hass_ws_client(home.hass)
    await client.send_json_auto_id({"type": "wohnung_3d/trending", "language": "de"})
    assert (await client.receive_json())["error"]["code"] == "not_connected"


async def test_requesting(seerr):
    seerr.mock.post(f"{API}/request", status=201, text="{}")
    assert (await seerr.ask("request", media_type="movie", media_id=5))["success"]
    assert seerr.mock.mock_calls[-1][2] == {"mediaType": "movie", "mediaId": 5}
    assert (await seerr.ask("request", media_type="tv", media_id=7, seasons=[1]))["success"]
    assert seerr.mock.mock_calls[-1][2] == {"mediaType": "tv", "mediaId": 7, "seasons": [1]}


@pytest.mark.parametrize("status", [202, 403, 409])
async def test_a_refused_request_says_why(seerr, status):
    seerr.mock.post(f"{API}/request", status=status, text=json.dumps({"message": "Quota exceeded"}))
    answer = await seerr.ask("request", media_type="movie", media_id=5)
    assert answer["error"] == {"code": "refused", "message": "Quota exceeded"}
