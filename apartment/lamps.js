/**
 * Lamps with their starting positions. Moving them in arrange mode overrides these.
 *
 * id      Home Assistant entity without "light."
 * type    shape, see SHAPES in src/engine/models/lamps.js
 * u, v    position in the room, 0 to 1 from left to right and top to bottom
 * length  light strips and chains, in metres
 * rot     quarter turns
 * height  light strips: height above the floor in metres
 *
 * New Hue lamps appear in the middle of their room by themselves, they do not have to be listed.
 */
export const LAMPS = [
  // wohnzimmer
  { id: 'wohnzimmer_halo_lamp', room: 'wohnzimmer', type: 'halo', u: 0.05, v: 0.12 },
  { id: 'wohnzimmer_pilzlampe', room: 'wohnzimmer', type: 'mushroom', u: 0.395, v: 0.13 },
  { id: 'wohnzimmer_signe_gradient_links', room: 'wohnzimmer', type: 'tower', u: 0.022, v: 0.71 },
  { id: 'wohnzimmer_signe_gradient_rechts', room: 'wohnzimmer', type: 'tower', u: 0.022, v: 0.24 },
  { id: 'wohnzimmer_go', room: 'wohnzimmer', type: 'go', u: 0.8, v: 0.33 },
  { id: 'wohnzimmer_tv_gradient_strip', room: 'wohnzimmer', type: 'strip', u: 0.012, v: 0.475, length: 1.5, rot: 1, height: 0.78 },
  { id: 'wohnzimmer_go_tischlampe_schwarz', room: 'wohnzimmer', type: 'table', u: 0.585, v: 0.33 },
  { id: 'wohnzimmer_lightstrip_sofa', room: 'wohnzimmer', type: 'strip', u: 0.4, v: 0.475, length: 2.0, rot: 1, height: 0.05 },
  { id: 'wohnzimmer_ringleuchte', room: 'wohnzimmer', type: 'ring', u: 0.585, v: 0.5 },
  { id: 'wohnzimmer_tropfenlampe', room: 'wohnzimmer', type: 'drop', u: 0.2, v: 0.9 },
  { id: 'wohnzimmer_stehlampe', room: 'wohnzimmer', type: 'floor', u: 0.36, v: 0.88 },

  // buero
  { id: 'buro_hue_lightstrip_plus_1', room: 'buero', type: 'strip', u: 0.5, v: 0.985, length: 2.4 },
  { id: 'buro_go_1', room: 'buero', type: 'go', u: 0.93, v: 0.62 },
  { id: 'buro_signe_gradient_rechts', room: 'buero', type: 'tower', u: 0.95, v: 0.2 },
  { id: 'buro_hue_play_philip_left', room: 'buero', type: 'play', u: 0.09, v: 0.05 },
  { id: 'buro_hue_play_philip_right', room: 'buero', type: 'play', u: 0.4, v: 0.05 },
  { id: 'buro_hue_play_sara_left', room: 'buero', type: 'play', u: 0.56, v: 0.05 },
  { id: 'buro_hue_play_sara_right', room: 'buero', type: 'play', u: 0.87, v: 0.05 },
  { id: 'buro_pilzlampe', room: 'buero', type: 'mushroom', u: 0.93, v: 0.45 },
  { id: 'buro_halo_mini', room: 'buero', type: 'halo', u: 0.06, v: 0.42 },
  { id: 'buro_hue_lightguide_bulb', room: 'buero', type: 'drop', u: 0.5, v: 0.5 },
  { id: 'buro_go_lampe_weiss', room: 'buero', type: 'table', u: 0.48, v: 0.12 },
  { id: 'buro_hue_color_floor_1', room: 'buero', type: 'floor', u: 0.92, v: 0.92 },

  // schlafzimmer
  { id: 'schlafzimmer_signe_gradient', room: 'schlafzimmer', type: 'tower', u: 0.05, v: 0.93 },
  { id: 'schlafzimmer_hue_smart_plug_1', room: 'schlafzimmer', type: 'bulb', u: 0.86, v: 0.9 },
  { id: 'schlafzimmer_hue_lightstrip', room: 'schlafzimmer', type: 'strip', u: 0.5, v: 0.97, length: 1.7 },

  // eingangsbereich
  { id: 'eingangsbereich_hue_white_spot_4', room: 'eingangsbereich', type: 'spot', u: 0.2, v: 0.27 },
  { id: 'eingangsbereich_hue_white_spot_5', room: 'eingangsbereich', type: 'spot', u: 0.2, v: 0.75 },
  { id: 'eingangsbereich_hue_white_spot_6', room: 'eingangsbereich', type: 'spot', u: 0.75, v: 0.27 },
  { id: 'eingangsbereich_hue_white_spot_7', room: 'eingangsbereich', type: 'spot', u: 0.75, v: 0.75 },

  // flur
  { id: 'flur_hue_white_spot_2', room: 'flur', type: 'spot', u: 0.34, v: 0.25 },
  { id: 'flur_hue_white_spot_3', room: 'flur', type: 'spot', u: 0.34, v: 0.78 },

  // balkon
  { id: 'balkon_balkon_hangeleuchte', room: 'balkon', type: 'drop', u: 0.32, v: 0.72 },
  { id: 'balkon_festavia_kette', room: 'balkon', type: 'chain', u: 0.5, v: 0.97, length: 8.2 },
];
