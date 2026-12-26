import { kelvinToRgb } from '../../src/core/color.js';
import list from './lights.txt?raw';

/**
 * Simulated Hue lights. A light value is { brightness, kelvin } or { brightness, hs }.
 * lights.txt lists the real entities: room | entity | name
 */
const ROOMS_ON = {
  wohnzimmer: { brightness: 170, kelvin: 2400 },
  buro: { brightness: 150, hs: [285, 75] },
  eingangsbereich: { brightness: 190, kelvin: 3000 },
  balkon: { brightness: 200, kelvin: 2200 },
};
const gradient = (entity, brightness, main, hues, saturation) => ({
  [entity]: { brightness, hs: main },
  ...Object.fromEntries(
    hues.map((hue, i) => [`${entity}_segment_${i + 1}`, { brightness, hs: [hue, saturation] }]),
  ),
});
const LAMPS_ON = {
  ...gradient('light.wohnzimmer_signe_gradient_links', 210, [335, 75], [12, 24, 330, 300, 275], 80),
  ...gradient('light.wohnzimmer_signe_gradient_rechts', 210, [310, 70], [275, 300, 330, 20, 34], 80),
  ...gradient('light.wohnzimmer_tv_gradient_strip', 200, [265, 75], [230, 250, 275, 300, 325], 80),
  ...gradient('light.buro_signe_gradient_rechts', 220, [190, 85], [192, 214, 236, 258, 280], 85),
  'light.buro_hue_play_sara_left': { brightness: 190, hs: [320, 80] },
  'light.buro_hue_play_sara_right': { brightness: 190, hs: [320, 80] },
  'light.buro_hue_play_philip_left': { brightness: 190, hs: [200, 85] },
  'light.buro_hue_play_philip_right': { brightness: 190, hs: [200, 85] },
};
const SCENES = {
  Entspannen: { brightness: 140, kelvin: 2200 },
  Konzentrieren: { brightness: 255, kelvin: 4300 },
  Nachtlicht: { brightness: 15, kelvin: 2000 },
  Tropendämmerung: { brightness: 170, hs: [18, 85] },
};
const ROOMS_WITH_SCENES = ['Wohnzimmer', 'Büro', 'Schlafzimmer'];
const slugOf = (name) => name.toLowerCase().replace('ü', 'u').replace('ä', 'a');
const roomOf = (entity) => entity.split('.')[1].split('_')[0];

function hsToRgb([hue, saturation]) {
  const channel = (n) => {
    const k = (n + hue / 60) % 6;
    return Math.round(255 * (1 - (saturation / 100) * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [channel(5), channel(3), channel(1)];
}

function colorAttributes({ brightness, kelvin, hs }) {
  if (hs) return { brightness, hs_color: hs, rgb_color: hsToRgb(hs), color_temp_kelvin: null };
  if (kelvin)
    return {
      brightness,
      color_temp_kelvin: kelvin,
      rgb_color: kelvinToRgb(kelvin).map(Math.round),
      hs_color: [30, 50],
    };
  return { brightness };
}

function colorModes(entity) {
  if (/plug/.test(entity)) return ['onoff'];
  if (/white_spot|^light\.(flur_flur|eingangsbereich_eingangsbereich)$/.test(entity)) return ['color_temp'];
  return ['color_temp', 'xy'];
}

/** @returns {object} states of all lights and Hue scenes */
export function createLights() {
  const states = {};
  for (const line of list.split('\n').filter((l) => l.trim())) {
    const [area, entity, name] = line.trim().split(' | ');
    const value = LAMPS_ON[entity] || ROOMS_ON[roomOf(entity)];
    states[entity] = {
      entity_id: entity,
      state: value ? 'on' : 'off',
      attributes: {
        friendly_name: name === area ? area : `${area} ${name}`,
        supported_color_modes: colorModes(entity),
        min_color_temp_kelvin: 2000,
        max_color_temp_kelvin: 6535,
        ...(value && colorAttributes(value)),
      },
    };
  }
  for (const room of ROOMS_WITH_SCENES)
    for (const name of Object.keys(SCENES)) {
      const entity = `scene.${slugOf(room)}_${slugOf(name)}`;
      states[entity] = {
        entity_id: entity,
        state: 'unknown',
        attributes: { friendly_name: `${room} ${name}` },
      };
    }
  return states;
}

function switchLight(state, on, value = {}) {
  const { attributes } = state;
  if (!on) return { ...state, state: 'off' };
  const kelvin = value.kelvin || (!value.hs && !attributes.rgb_color ? 2700 : null);
  const brightness = value.brightness || attributes.brightness || 200;
  return {
    ...state,
    state: 'on',
    attributes: { ...attributes, ...colorAttributes({ ...value, brightness, kelvin }) },
  };
}

/** Changed states after light.turn_on or light.turn_off. Groups switch their whole room. */
export function applyLightService(states, service, data) {
  const on = service === 'turn_on';
  const value = {
    brightness: data.brightness_pct ? Math.round(data.brightness_pct * 2.55) : null,
    kelvin: data.color_temp_kelvin,
    hs: data.hs_color,
  };
  const result = { ...states };
  for (const entity of [data.entity_id].flat()) {
    const room = roomOf(entity);
    const group = `light.${room}_${room}`;
    const isPart = (other) =>
      entity === group
        ? other.startsWith(`light.${room}_`)
        : other === entity || other.startsWith(`${entity}_segment_`);
    for (const other of Object.keys(states).filter(isPart))
      result[other] = switchLight(result[other], on, value);
    if (entity !== group && result[group]) {
      const anyOn = Object.keys(result).some(
        (e) =>
          e !== group && e.startsWith(`light.${room}_`) && !/segment/.test(e) && result[e].state === 'on',
      );
      result[group] = { ...result[group], state: anyOn ? 'on' : 'off' };
    }
  }
  return result;
}

export function applyScene(states, entity) {
  const name = Object.keys(SCENES).find((scene) => entity.endsWith(`_${slugOf(scene)}`));
  const result = { ...states };
  for (const light of Object.keys(states).filter((e) => e.startsWith(`light.${roomOf(entity)}_`)))
    result[light] = switchLight(result[light], true, SCENES[name]);
  return result;
}
