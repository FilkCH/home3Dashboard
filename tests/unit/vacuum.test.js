import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HomeModel } from '../../src/core/home-model.js';
import { mergeLayouts } from '../../src/core/merge-layouts.js';
import { insetPolygon, insidePolygon } from '../../src/engine/polygon.js';
import { matchRooms, NONE } from '../../src/features/vacuum/room-matching.js';
import { cleanRoomsCall, findVacuum, readVacuum } from '../../src/features/vacuum/vacuum-state.js';
import { freeSpot, placeAt, zoneOf } from '../../src/features/vacuum/zones.js';

const home = new HomeModel({}, {}, 'en');
const rooms = (...names) => names.map((name, i) => ({ id: String(i + 1), name }));
const hassWith = (attributes, state = 'cleaning', more = {}) => ({
  states: { 'vacuum.x40': { state, attributes } },
  ...more,
});
const DREAME = {
  selected_map: 'Home',
  rooms: {
    Attic: [{ id: 9, name: 'Attic' }],
    Home: [
      { id: 3, name: 'Büro' },
      { id: 4, name: 'Flur' },
    ],
  },
  current_segment: 3,
  active_segments: [3, 4],
};

test('rooms are matched by name, in any spelling, then by usual names', () => {
  const found = matchRooms(home.places, rooms('buro', 'WOHNZIMMER ', 'Küche', 'Corridor', 'Primary Bedroom'));
  assert.deepEqual(found, { buero: '1', wohnzimmer: '2', kueche: '3', flur: '4', schlafzimmer: '5' });
});

test('two bathrooms are not mixed up, in any order', () => {
  assert.deepEqual(matchRooms(home.places, rooms('Bad 2', 'Bad')), { du: '1', bad: '2' });
  assert.deepEqual(matchRooms(home.places, rooms('Bathroom', 'Bathroom 2')), { bad: '1', du: '2' });
});

test('a chosen room wins and is not given away twice', () => {
  const list = rooms('Büro', 'Room 2');
  assert.deepEqual(matchRooms(home.places, list, { flur: '1' }), { flur: '1' });
  assert.deepEqual(matchRooms(home.places, list, { buero: '2' }), { buero: '2' });
  assert.deepEqual(matchRooms(home.places, list, { buero: NONE }), {});
  assert.deepEqual(matchRooms(home.places, list, { buero: '77' }), { buero: '1' }, 'no longer exists');
});

test('reads rooms of the current map, the current room and the rest of the job', () => {
  const vacuum = readVacuum(hassWith({ ...DREAME, completed_segments: [3] }), 'vacuum.x40');
  assert.deepEqual(
    vacuum.rooms.map((room) => room.name),
    ['Büro', 'Flur'],
  );
  assert.equal(vacuum.roomId, '3');
  assert.deepEqual(vacuum.queue, ['4']);
  assert.deepEqual(cleanRoomsCall(vacuum, ['3']), [
    'dreame_vacuum',
    'vacuum_clean_segment',
    { entity_id: 'vacuum.x40', segments: [3] },
  ]);
});

test('washing the mop happens at the station, although the state is still cleaning', () => {
  assert.equal(readVacuum(hassWith({ ...DREAME, washing: true }), 'vacuum.x40').atStation, true);
  assert.equal(readVacuum(hassWith(DREAME), 'vacuum.x40').atStation, false);
});

test('a Matter vacuum without own rooms uses the areas of Home Assistant', () => {
  const areas = { office: { area_id: 'office', name: 'Büro' } };
  const vacuum = readVacuum(hassWith({ supported_features: 16384 }, 'docked', { areas }), 'vacuum.x40');
  assert.deepEqual(vacuum.rooms, [{ id: 'office', name: 'Büro' }]);
  assert.equal(vacuum.roomId, null);
  assert.deepEqual(cleanRoomsCall(vacuum, ['office']), [
    'vacuum',
    'clean_area',
    { entity_id: 'vacuum.x40', cleaning_area_id: ['office'] },
  ]);
  const simple = readVacuum(hassWith({ supported_features: 8192 }, 'docked', { areas }), 'vacuum.x40');
  assert.deepEqual(simple.rooms, []);
});

test('with Matter and Dreame side by side, the one that knows its room is used', () => {
  const state = { state: 'docked', attributes: {} };
  const hass = {
    states: { 'vacuum.a': state, 'vacuum.b': state, 'vacuum.c': state },
    entities: {
      'vacuum.b': { platform: 'dreame_vacuum' },
      'vacuum.c': { platform: 'dreame_vacuum', hidden: true },
    },
  };
  assert.equal(findVacuum(hass), 'vacuum.b');
  assert.equal(findVacuum(hass, 'vacuum.a'), 'vacuum.a');
  assert.equal(findVacuum({ states: {} }), null);
});

test('kitchen and living room share the floor only if the vacuum knows both', () => {
  const inKitchen = [9.5, 1.2];
  assert.equal(placeAt(home, inKitchen, ['wohnzimmer', 'kueche']), 'kueche');
  assert.equal(placeAt(home, [2, 2], ['wohnzimmer', 'kueche']), 'wohnzimmer');
  assert.equal(placeAt(home, inKitchen, ['wohnzimmer']), 'wohnzimmer');
  assert.equal(placeAt(home, inKitchen, ['buero']), null);
});

test('every room has a free spot for the robot, not on furniture', () => {
  const ids = home.places.map((place) => place.id);
  for (const id of ids) {
    const outline = zoneOf(home, id, ids);
    const [x, z] = freeSpot(home, id, outline);
    assert.ok(insidePolygon(x, z, outline), id);
    assert.ok(home.surfaceHeight(id, x, z) < 0.05, `${id} is free`);
  }
});

test('the outline moves inwards, whichever way round the points go', () => {
  const square = [[0, 0], [2, 0], [2, 2], [0, 2]]; // prettier-ignore
  const inner = [[0.5, 0.5], [1.5, 0.5], [1.5, 1.5], [0.5, 1.5]]; // prettier-ignore
  assert.deepEqual(insetPolygon(square, 0.5), inner);
  assert.deepEqual(insetPolygon(square.toReversed(), 0.5), inner.toReversed());
});

test('vacuum rooms chosen on two devices are combined', () => {
  const layout = (vac) => home.snapshot({ pos: {}, vac });
  const merged = mergeLayouts(layout({ bad: '1' }), layout({ bad: '1', flur: '2' }), {
    pos: {},
    vac: { bad: '3' },
  });
  assert.deepEqual(merged.vac, { bad: '3', flur: '2' });
});
