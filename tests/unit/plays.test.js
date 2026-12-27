import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findPlays } from '../../src/features/details/plays.js';

const MINUTE = 60000;
const at = (minute, state, attributes) => ({ time: minute * MINUTE, state, attributes });
const song = (title) => ({ media_title: title, media_artist: 'Band' });
const film = { media_title: 'Film', media_content_type: 'movie' };

test('songs in a row become one entry', () => {
  const rows = [at(0, 'playing', song('One')), at(3, 'playing', song('Two')), at(7, 'idle', {})];
  const [play, ...others] = findPlays({ 'media_player.speaker': rows }, 60 * MINUTE);
  assert.equal(others.length, 0);
  assert.deepEqual(play.titles, ['One', 'Two']);
  assert.deepEqual(play.subtitles, ['Band']);
  assert.equal(play.played, 7 * MINUTE);
});

test('a pause does not count, the film continues', () => {
  const rows = [at(0, 'playing', film), at(30, 'paused', film), at(40, 'playing', film)];
  const plays = findPlays({ 'media_player.tv': rows }, 60 * MINUTE);
  assert.equal(plays.length, 1);
  assert.equal(plays[0].played, 50 * MINUTE);
});

test('newest first, short tries and nameless things are left out', () => {
  const rows = [
    at(0, 'playing', film),
    at(30, 'off', {}),
    at(100, 'playing', { media_title: 'Clip', media_content_type: 'video' }),
    at(100.5, 'off', {}),
    at(110, 'playing', {}),
    at(150, 'playing', { media_title: 'Series', media_content_type: 'tvshow' }),
  ];
  const plays = findPlays({ 'media_player.tv': rows }, 200 * MINUTE);
  assert.deepEqual(
    plays.map(({ titles }) => titles[0]),
    ['Series', 'Film'],
  );
});

test('the same film on two players of one TV appears once', () => {
  const plays = findPlays(
    {
      'media_player.tv': [at(0, 'playing', film), at(50, 'off', {})],
      'media_player.emby': [at(1, 'playing', film), at(60, 'off', {})],
    },
    90 * MINUTE,
  );
  assert.deepEqual(
    plays.map(({ player }) => player),
    ['media_player.emby'],
  );
});
