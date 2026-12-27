/** Living room and kitchen share one floor. The kitchen begins left of its island. */
const LIVING_ZONE = [[0, 0], [7.6, 0], [7.6, 4.08], [6.58, 4.08], [5.09, 5.54], [2.19, 5.54], [2.19, 5.42], [0, 5.42]];
const KITCHEN_ZONE = [[7.6, 0], [10.855, 0], [10.855, 3.945], [10.15, 3.945], [10.15, 4.08], [7.6, 4.08]];

/**
 * Rooms with Hue lights.
 *
 * slug     start of the Home Assistant entity names, also the light group: light.<slug>_<slug>
 * floor    id of an area in floorplan.js
 * labelAt  position of the label [x, z], default: middle of the room
 * outdoor  gets Netatmo's outdoor module
 * zone     part of the floor, when the vacuum knows several rooms on the same one
 * vacuumNames  other names the vacuum may use for this room
 */
export const ROOMS = [
  { id: 'wohnzimmer', name: 'Wohnzimmer', slug: 'wohnzimmer', floor: 'wohnen', labelAt: [4.7, 4.1], zone: LIVING_ZONE, vacuumNames: /^(living ?room|lounge)$/i },
  { id: 'buero', name: 'Büro', slug: 'buro', floor: 'z2', vacuumNames: /^(office|study|arbeitszimmer)$/i },
  { id: 'schlafzimmer', name: 'Schlafzimmer', slug: 'schlafzimmer', floor: 'z1', vacuumNames: /^((primary |master )?bedroom|hauptschlafzimmer)$/i },
  { id: 'eingangsbereich', name: 'Eingangsbereich', slug: 'eingangsbereich', floor: 'eingang', labelAt: [4.3, -3.3], vacuumNames: /^(entrance|entry|hall|eingang|foyer)$/i },
  { id: 'flur', name: 'Flur', slug: 'flur', floor: 'flur', labelAt: [5.75, -1.0], vacuumNames: /^(corridor|hallway|gang|korridor)$/i },
  { id: 'balkon', name: 'Balkon', slug: 'balkon', floor: 'balkon', labelAt: [7.6, 5.9], outdoor: true },
];

/**
 * Areas without Hue lights. Their label only appears when a climate sensor belongs to them.
 * matches = names of Home Assistant areas and sensors that belong here
 */
export const EXTRA_PLACES = [
  { id: 'kueche', names: { de: 'Küche', en: 'Kitchen' }, floor: 'wohnen', labelAt: [9.5, 2.3], matches: /k(ü|ue|u)che|kitchen/i, zone: KITCHEN_ZONE, vacuumNames: /^(kitchen|k(ü|ue)che)$/i },
  { id: 'bad', names: { de: 'Bad', en: 'Bathroom' }, floor: 'du', labelAt: [6.3, -7.7], matches: /\bbad(ezimmer)?\b|bathroom/i, vacuumNames: /^(badezimmer|(primary )?bathroom)$/i },
  { id: 'du', names: { de: 'Bad 2', en: 'Bathroom 2' }, floor: 'bad', labelAt: [4.0, -6.6], matches: /dusche|shower|g(ä|ae|a)ste-?_?wc/i, vacuumNames: /^(dusche|shower|g(ä|ae)ste-?wc|bathroom 2|bad(ezimmer)? 2)$/i },
];

/** These two rooms can trade places with one button in arrange mode. */
export const SWAPPABLE_ROOMS = ['buero', 'schlafzimmer'];
