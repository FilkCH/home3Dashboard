import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findTvPlayer, tapService } from '../../src/features/tv/tv-player.js';

const ROOM = { name: 'Wohnzimmer' };
const PAUSE = 1;
const PLAY = 16384;

/** @param {Record<string, [state: string, attributes?: object, area?: string]>} players */
const home = (players) => ({
  areas: { living: { name: 'Wohnzimmer' }, bed: { name: 'Schlafzimmer' } },
  entities: Object.fromEntries(Object.entries(players).map(([id, [, , area_id]]) => [id, { area_id }])),
  states: Object.fromEntries(
    Object.entries(players).map(([id, [state, attributes = {}]]) => [id, { state, attributes }]),
  ),
});

test('recognises a TV by type or name, never a speaker', () => {
  assert.equal(findTvPlayer(home({ 'media_player.kitchen': ['playing'] }), ROOM), null);
  assert.equal(
    findTvPlayer(
      home({ 'media_player.a': ['playing'], 'media_player.b': ['off', { device_class: 'tv' }] }),
      ROOM,
    ),
    'media_player.b',
  );
  assert.equal(findTvPlayer(home({ 'media_player.living_tv': ['off'] }), ROOM), 'media_player.living_tv');
  assert.equal(
    findTvPlayer(home({ 'media_player.x': ['off', { friendly_name: 'Fernseher' }] }), ROOM),
    'media_player.x',
  );
});

test('a TV in another room is not shown', () => {
  const states = {
    'media_player.tv_bed': ['playing', {}, 'bed'],
    'media_player.tv_living': ['off', {}, 'living'],
  };
  assert.equal(findTvPlayer(home(states), ROOM), 'media_player.tv_living');
  delete states['media_player.tv_living'];
  assert.equal(findTvPlayer(home(states), ROOM), null);
});

test('the setting wins, and of several players the one that is playing', () => {
  const hass = home({
    'media_player.tv': ['on'],
    'media_player.box': ['playing'],
    'media_player.speaker': ['paused'],
  });
  assert.equal(findTvPlayer(hass, ROOM, 'media_player.speaker'), 'media_player.speaker');
  assert.equal(findTvPlayer(hass, ROOM, ['media_player.tv', 'media_player.box']), 'media_player.box');
  assert.equal(findTvPlayer(hass, ROOM, 'media_player.missing'), null);
});

test('a tap only does what the player can do', () => {
  const tap = (state, supported_features) => tapService({ state, attributes: { supported_features } });
  assert.equal(tap('playing', PAUSE), 'media_pause');
  assert.equal(tap('paused', PLAY), 'media_play');
  assert.equal(tap('on', PAUSE | PLAY), 'media_play_pause');
  assert.equal(tap('playing', 0), null);
  assert.equal(tap('on', undefined), null);
  assert.equal(tap('off', PAUSE | PLAY), null);
});

test('recognises a Chromecast, but no casting speaker or smart display', () => {
  const cast = (id, state, attributes = {}, model = 'Chromecast') => {
    const hass = home({ [id]: [state, attributes] });
    hass.entities[id] = { platform: 'cast', device_id: 'd' };
    hass.devices = { d: { model } };
    return findTvPlayer(hass, ROOM);
  };
  assert.equal(cast('media_player.anything', 'playing'), 'media_player.anything');
  assert.equal(cast('media_player.anything', 'playing', { device_class: 'speaker' }), null);
  assert.equal(cast('media_player.anything', 'playing', {}, 'Google Nest Hub'), null);
});

test('a playing Chromecast without a room wins over the TV that is just on', () => {
  const hass = home({ 'media_player.tv': ['on', {}, 'living'], 'media_player.stick': ['playing'] });
  hass.entities['media_player.stick'] = { platform: 'cast' };
  assert.equal(findTvPlayer(hass, ROOM), 'media_player.stick');
  hass.states['media_player.stick'].state = 'off';
  assert.equal(findTvPlayer(hass, ROOM), 'media_player.tv');
});
