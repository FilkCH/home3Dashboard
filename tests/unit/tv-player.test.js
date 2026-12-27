import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playTime, progressOf, trackOf } from '../../src/ha/media-player.js';
import { findTvPlayers, isLit, tapAction, volumeOf } from '../../src/features/tv/tv-player.js';

const findTvPlayer = (...options) => findTvPlayers(...options)[0] ?? null;

const PLACES = [
  { id: 'wohnzimmer', name: 'Wohnzimmer', group: 'light.wohnzimmer_wohnzimmer' },
  { id: 'schlafzimmer', name: 'Schlafzimmer', group: 'light.schlafzimmer_schlafzimmer' },
];
const ROOM = 'wohnzimmer';
const PAUSE = 1;
const PLAY = 16384;

/** @param {Record<string, [state: string, attributes?: object, area?: string]>} players */
const home = (players) => ({
  areas: {
    living: { area_id: 'living', name: 'Wohnzimmer' },
    bed: { area_id: 'bed', name: 'Schlafzimmer' },
    other: { area_id: 'other', name: 'Living Room' },
  },
  entities: Object.fromEntries(Object.entries(players).map(([id, [, , area_id]]) => [id, { area_id }])),
  states: Object.fromEntries(
    Object.entries(players).map(([id, [state, attributes = {}]]) => [id, { state, attributes }]),
  ),
});

test('recognises a TV by type or name, never a speaker', () => {
  assert.equal(findTvPlayer(home({ 'media_player.kitchen': ['playing'] }), PLACES, ROOM), null);
  assert.equal(
    findTvPlayer(
      home({ 'media_player.a': ['playing'], 'media_player.b': ['off', { device_class: 'tv' }] }),
      PLACES,
      ROOM,
    ),
    'media_player.b',
  );
  assert.equal(
    findTvPlayer(home({ 'media_player.living_tv': ['off'] }), PLACES, ROOM),
    'media_player.living_tv',
  );
  assert.equal(
    findTvPlayer(home({ 'media_player.x': ['off', { friendly_name: 'Fernseher' }] }), PLACES, ROOM),
    'media_player.x',
  );
});

test('a TV in another room is not shown', () => {
  const states = {
    'media_player.tv_bed': ['playing', {}, 'bed'],
    'media_player.tv_living': ['off', {}, 'living'],
  };
  assert.equal(findTvPlayer(home(states), PLACES, ROOM), 'media_player.tv_living');
  delete states['media_player.tv_living'];
  assert.equal(findTvPlayer(home(states), PLACES, ROOM), null);
});

test('the setting wins, and of several players the one that is playing', () => {
  const hass = home({
    'media_player.tv': ['on'],
    'media_player.box': ['playing'],
    'media_player.speaker': ['paused'],
  });
  assert.equal(findTvPlayer(hass, PLACES, ROOM, 'media_player.speaker'), 'media_player.speaker');
  assert.equal(findTvPlayer(hass, PLACES, ROOM, ['media_player.tv', 'media_player.box']), 'media_player.box');
  assert.equal(findTvPlayer(hass, PLACES, ROOM, 'media_player.missing'), null);
});

test('a tap only does what the player can do', () => {
  const tap = (state, supported_features) =>
    tapAction(home({ 'media_player.tv': [state, { supported_features }] }), ['media_player.tv'])?.service ??
    null;
  assert.equal(tap('playing', PAUSE), 'media_pause');
  assert.equal(tap('paused', PLAY), 'media_play');
  assert.equal(tap('on', PAUSE | PLAY), 'media_play_pause');
  assert.equal(tap('playing', 0), null);
  assert.equal(tap('on', undefined), null);
  assert.equal(tap('off', PAUSE | PLAY), null);
  assert.equal(tapAction(home({}), []), null);
});

test('recognises a Chromecast, but no casting speaker or smart display', () => {
  const cast = (id, state, attributes = {}, model = 'Chromecast') => {
    const hass = home({ [id]: [state, attributes] });
    hass.entities[id] = { platform: 'cast', device_id: 'd' };
    hass.devices = { d: { model } };
    return findTvPlayer(hass, PLACES, ROOM);
  };
  assert.equal(cast('media_player.anything', 'playing'), 'media_player.anything');
  assert.equal(cast('media_player.anything', 'playing', { device_class: 'speaker' }), null);
  assert.equal(cast('media_player.anything', 'playing', {}, 'Google Nest Hub'), null);
});

test('a playing Chromecast without a room wins over the TV that is just on', () => {
  const hass = home({ 'media_player.tv': ['on', {}, 'living'], 'media_player.stick': ['playing'] });
  hass.entities['media_player.stick'] = { platform: 'cast' };
  assert.equal(findTvPlayer(hass, PLACES, ROOM), 'media_player.stick');
  hass.states['media_player.stick'].state = 'off';
  assert.equal(findTvPlayer(hass, PLACES, ROOM), 'media_player.tv');
});

test('rooms with other names in Home Assistant do not hide the TV', () => {
  const find = (hass) => findTvPlayer(hass, PLACES, ROOM);
  const hass = home({ 'media_player.tv': ['playing', {}, 'other'] });
  assert.equal(find(hass), 'media_player.tv');
  // the lights tell which room of the plan it is
  hass.entities['light.schlafzimmer_schlafzimmer'] = { area_id: 'other' };
  assert.equal(find(hass), null);
  // a TV in the right room is preferred
  const both = home({
    'media_player.tv': ['playing', {}, 'other'],
    'media_player.tv_2': ['off', {}, 'living'],
  });
  assert.equal(find(both), 'media_player.tv_2');
});

test('an idle Chromecast stays dark, its app name can be left over from the last cast', () => {
  assert.equal(isLit({ state: 'idle', attributes: { app_name: 'Sample app' } }), false);
  assert.equal(isLit({ state: 'on', attributes: {} }), true);
  assert.equal(isLit({ state: 'on', attributes: { app_id: 'com.google.android.apps.tv.launcherx' } }), false);
  assert.equal(isLit(undefined), false);
});

/** An app on the Chromecast: the cast knows nothing, the media server knows the film, the remote can pause. */
const appOnChromecast = (platform, name, film = 'playing') => {
  const hass = home({
    'media_player.wohnzimmer': [
      'idle',
      { friendly_name: 'Wohnzimmer', app_name: 'Sample app', supported_features: PAUSE | PLAY },
    ],
    'media_player.wohnzimmer_2': ['on', { device_class: 'tv', supported_features: PAUSE | PLAY }],
    'media_player.session': [film, { friendly_name: name, supported_features: 0 }],
    'media_player.phone': ['playing', { friendly_name: 'Plex (Sample app - Phone)' }],
  });
  hass.entities['media_player.wohnzimmer'] = { platform: 'cast' };
  hass.entities['media_player.wohnzimmer_2'] = { platform: 'androidtv_remote' };
  hass.entities['media_player.session'] = { platform };
  hass.entities['media_player.phone'] = { platform: 'plex' };
  return hass;
};

test('a film from a media server is shown, and paused through the remote', () => {
  for (const [platform, name] of [
    ['plex', 'Plex (Sample app - Wohnzimmer)'],
    ['emby', 'Emby Wohnzimmer'],
    ['jellyfin', 'google Chromecast'],
  ]) {
    const hass = appOnChromecast(platform, name);
    const players = findTvPlayers(hass, PLACES, ROOM);
    assert.equal(players[0], 'media_player.session', name);
    assert.ok(!players.includes('media_player.phone'));
    assert.deepEqual(tapAction(hass, players), {
      entity: 'media_player.wohnzimmer_2',
      service: 'media_pause',
    });
  }
  const paused = appOnChromecast('plex', 'Plex (Sample app - Wohnzimmer)', 'paused');
  assert.equal(tapAction(paused, findTvPlayers(paused, PLACES, ROOM)).service, 'media_play');
});

test('apps on other devices never appear on the TV', () => {
  for (const name of ['Plex (Sample app - Phone)', 'Plex (Sample app - Wohnzimmerlampe)']) {
    const players = findTvPlayers(appOnChromecast('plex', name), PLACES, ROOM);
    assert.equal(players[0], 'media_player.wohnzimmer_2');
    assert.ok(!players.includes('media_player.session'));
  }
});

test('an app that is only known by its package has no title', () => {
  const title = (app_name) => trackOf({ attributes: { app_name } }).title;
  assert.equal(title('com.sample.app'), '');
  assert.equal(title('com.google.android.youtube.tvmusic'), 'YouTube Music');
  assert.equal(title('Sample app'), 'Sample app');
  assert.equal(title('Netflix'), 'Netflix');
});

/** Plezy plays from Emby, Google Cast is idle, Android TV Remote names the app. */
const plezyFromEmby = (embyName) => {
  const hass = home({
    'media_player.wohnzimmer': [
      'idle',
      { friendly_name: 'Wohnzimmer', app_name: 'Spotify', supported_features: 152449 },
    ],
    'media_player.wohnzimmer_2': [
      'on',
      {
        friendly_name: 'Wohnzimmer',
        device_class: 'tv',
        app_id: 'com.edde746.plezy',
        app_name: 'com.edde746.plezy',
        supported_features: PAUSE | PLAY,
      },
    ],
    'media_player.emby': [
      'playing',
      { friendly_name: embyName, media_title: 'Sample film', supported_features: 0 },
    ],
    'media_player.emby_phone': ['idle', { friendly_name: 'Emby Phone', supported_features: 0 }],
  });
  const platforms = {
    wohnzimmer: 'cast',
    wohnzimmer_2: 'androidtv_remote',
    emby: 'emby',
    emby_phone: 'emby',
  };
  for (const [id, platform] of Object.entries(platforms)) hass.entities[`media_player.${id}`] = { platform };
  return hass;
};

test('Plezy with Emby: the film wins over the app name, whatever Emby calls the Chromecast', () => {
  for (const name of ['Emby Wohnzimmer', 'Emby Google Chromecast HD', 'Emby Sample box']) {
    const hass = plezyFromEmby(name);
    const players = findTvPlayers(hass, PLACES, ROOM);
    assert.equal(players[0], 'media_player.emby', name);
    assert.equal(trackOf(hass.states[players[0]]).title, 'Sample film');
    assert.deepEqual(tapAction(hass, players), {
      entity: 'media_player.wohnzimmer_2',
      service: 'media_pause',
    });
  }
});

test('with an unknown name, a second device that plays leaves the TV with the app name', () => {
  const hass = plezyFromEmby('Emby Sample box');
  hass.states['media_player.emby_phone'].state = 'playing';
  const [shown] = findTvPlayers(hass, PLACES, ROOM);
  assert.equal(shown, 'media_player.wohnzimmer_2');
  assert.equal(trackOf(hass.states[shown]).title, 'Plezy');
});

test('the position moves on while playing, and never past the end', () => {
  const now = Date.parse('2026-12-26T12:01:00Z');
  const at = (state, more) =>
    progressOf(
      {
        state,
        attributes: {
          media_position: 100,
          media_duration: 200,
          media_position_updated_at: '2026-12-26T12:00:00Z',
          ...more,
        },
      },
      now,
    )?.position;
  assert.equal(at('playing'), 160);
  assert.equal(at('paused'), 100);
  assert.equal(at('playing', { media_duration: 150 }), 150);
  assert.equal(at('playing', { media_position_updated_at: '2026-12-26T12:05:00Z' }), 100);
  assert.equal(at('playing', { media_position_updated_at: undefined }), 100);
  assert.equal(at('playing', { media_duration: 0 }), undefined);
  assert.equal(at('playing', { media_position: undefined }), undefined);
  assert.deepEqual([playTime(65), playTime(3785)], ['1:05', '1:03:05']);
});

test('the volume of the TV can be set by any of its players', () => {
  const [SET, STEP] = [4, 1024];
  const hass = home({
    'media_player.emby': ['playing', { supported_features: 0 }],
    'media_player.remote': ['on', { supported_features: STEP, volume_level: 0.2 }],
    'media_player.chromecast': ['idle', { supported_features: SET, volume_level: 0.5 }],
    'media_player.other': ['playing', { supported_features: 0 }],
  });
  const players = ['media_player.emby', 'media_player.remote', 'media_player.chromecast'];
  assert.deepEqual(volumeOf(hass, players, players[0]), {
    entity: 'media_player.chromecast',
    level: 0.5,
    muted: false,
  });
  hass.states['media_player.chromecast'].state = 'off';
  assert.deepEqual(volumeOf(hass, players, players[0]), {
    entity: 'media_player.remote',
    level: null,
    muted: false,
  });
  assert.equal(volumeOf(hass, players, 'media_player.other'), null);
});
