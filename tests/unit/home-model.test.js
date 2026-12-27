import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_FURNITURE, FLOORS, LAMPS, ROOMS } from '#apartment';
import { HomeModel } from '../../src/core/home-model.js';
import { boundsOf } from '../../src/engine/polygon.js';

const create = (states = {}) => new HomeModel(states, {}, 'en');

test('apartment data is consistent', () => {
  const rooms = new Set(ROOMS.map((room) => room.id));
  const floors = new Set(FLOORS.map((floor) => floor.id));
  for (const room of ROOMS) assert.ok(floors.has(room.floor), `floor of ${room.id}`);
  for (const item of [...LAMPS, ...DEFAULT_FURNITURE]) assert.ok(rooms.has(item.room), `room of ${item.id}`);
  const ids = [...LAMPS, ...DEFAULT_FURNITURE].map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
});

test('lamps added to Hue later appear by themselves, segments do not', () => {
  const home = create({
    'light.flur_new_lamp': {},
    'light.flur_new_lamp_segment_1': {},
    'light.elsewhere': {},
  });
  assert.deepEqual(
    home.lamps.slice(LAMPS.length).map((lamp) => [lamp.entity, lamp.room]),
    [['light.flur_new_lamp', 'flur']],
  );
});

test('items stay inside their room', () => {
  const home = create();
  const [item] = home.furniture;
  const [, , right] = boundsOf(home.outlineOf(item.room));
  home.setPosition(item, 999, 0);
  const [x, , rotation] = home.positionOf(item);
  const halfWidth = (rotation % 2 ? item.d : item.w) / 2;
  assert.ok(Math.abs(x + halfWidth - right) < 0.01);
});

test('swapping two rooms moves their content along', () => {
  const home = create();
  const lamp = home.lamps.find((l) => l.room === 'buero');
  const before = home.outlineOf('schlafzimmer');
  home.layout.swap = true;
  assert.equal(home.outlineOf('buero'), before);
  const [x0, , x1] = boundsOf(before);
  const [x] = home.positionOf(lamp);
  assert.ok(x >= x0 && x <= x1);
});

test('reset brings back the default furniture of one room only', () => {
  const home = create();
  home.furniture = [];
  home.resetRoom('buero');
  const expected = DEFAULT_FURNITURE.filter((item) => item.room === 'buero').map((item) => item.id);
  expected.push('bowls'); // the cats always have theirs
  assert.deepEqual(
    home.furniture.map((item) => item.id),
    expected,
  );
});

test('cat bowls are there without being in the saved list, and only with cats', () => {
  const home = create();
  home.layout.furn = [];
  home.loadFurniture();
  assert.deepEqual(
    home.furniture.map((item) => item.id),
    ['bowls'],
  );
  assert.equal(
    new HomeModel({}, { cats: false }, 'en').furniture.some((item) => item.id === 'bowls'),
    false,
  );
});
