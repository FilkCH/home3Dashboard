/**
 * Rooms with Hue lights.
 *
 * slug     start of the Home Assistant entity names, also the light group: light.<slug>_<slug>
 * floor    id of an area in floorplan.js
 * labelAt  position of the label [x, z], default: middle of the room
 * outdoor  gets Netatmo's outdoor module
 */
export const ROOMS = [
  { id: 'wohnzimmer', name: 'Wohnzimmer', slug: 'wohnzimmer', floor: 'wohnen', labelAt: [4.7, 4.1] },
  { id: 'buero', name: 'Büro', slug: 'buro', floor: 'z2' },
  { id: 'schlafzimmer', name: 'Schlafzimmer', slug: 'schlafzimmer', floor: 'z1' },
  { id: 'eingangsbereich', name: 'Eingangsbereich', slug: 'eingangsbereich', floor: 'eingang', labelAt: [4.3, -3.3] },
  { id: 'flur', name: 'Flur', slug: 'flur', floor: 'flur', labelAt: [5.75, -1.0] },
  { id: 'balkon', name: 'Balkon', slug: 'balkon', floor: 'balkon', labelAt: [7.6, 5.9], outdoor: true },
];

/**
 * Areas without Hue lights. Their label only appears when a climate sensor belongs to them.
 * matches = names of Home Assistant areas and sensors that belong here
 */
export const EXTRA_PLACES = [
  { id: 'kueche', names: { de: 'Küche', en: 'Kitchen' }, floor: 'wohnen', labelAt: [9.5, 2.3], matches: /k(ü|ue|u)che|kitchen/i },
  { id: 'bad', names: { de: 'Bad', en: 'Bathroom' }, floor: 'du', labelAt: [6.3, -7.7], matches: /\bbad(ezimmer)?\b|bathroom/i },
  { id: 'du', names: { de: 'Bad 2', en: 'Bathroom 2' }, floor: 'bad', labelAt: [4.0, -6.6], matches: /dusche|shower|g(ä|ae|a)ste-?_?wc/i },
];

/** These two rooms can trade places with one button in arrange mode. */
export const SWAPPABLE_ROOMS = ['buero', 'schlafzimmer'];
