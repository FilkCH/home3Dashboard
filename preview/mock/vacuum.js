/** A simulated Dreame vacuum, with the attributes of the "Dreame Vacuum" integration. */
export const VACUUM = 'vacuum.dreame_x40';
const BATTERY = 'sensor.dreame_x40_battery_level';
const ROOM_TIME = 8000;
const WAY_HOME = 5000;
const STATION_ROOM = 6;

const ROOMS = [
  { id: 1, name: 'Wohnzimmer' },
  { id: 2, name: 'Küche' },
  { id: 3, name: 'Büro' },
  { id: 4, name: 'Schlafzimmer' },
  { id: 5, name: 'Flur' },
  { id: 6, name: 'Eingangsbereich' },
  { id: 7, name: 'Bad' },
  { id: 8, name: 'Reduit' },
];

/** Adds the vacuum to the simulated home and lets it drive from room to room. */
export class MockVacuum {
  constructor(homeAssistant) {
    this.homeAssistant = homeAssistant;
    this.queue = [];
    const device = { device_id: 'vacuum' };
    homeAssistant.entities = {
      ...homeAssistant.entities,
      [VACUUM]: { platform: 'dreame_vacuum', ...device },
      [BATTERY]: { platform: 'dreame_vacuum', entity_category: 'diagnostic', ...device },
    };
    homeAssistant.states = {
      ...homeAssistant.states,
      [BATTERY]: { entity_id: BATTERY, state: '86', attributes: { device_class: 'battery' } },
    };
    this.set('docked', STATION_ROOM);
  }

  set(state, room) {
    clearTimeout(this.timer);
    this.state = state;
    this.room = room;
    this.homeAssistant.states = {
      ...this.homeAssistant.states,
      [VACUUM]: {
        entity_id: VACUUM,
        state,
        attributes: {
          friendly_name: 'X40',
          supported_features: 30524,
          selected_map: 'Map 1',
          rooms: { 'Map 1': ROOMS },
          current_segment: room,
          active_segments: this.queue,
          docked: state === 'docked',
        },
      },
    };
    this.homeAssistant.onChange(this.homeAssistant.hass);
  }

  /** @param {number[]} rooms segment ids, in the order they get cleaned */
  clean(rooms) {
    this.queue = rooms;
    if (!rooms.length) {
      this.goHome();
      return;
    }
    this.set('cleaning', rooms[0]);
    this.timer = setTimeout(() => this.clean(rooms.slice(1)), ROOM_TIME);
  }

  goHome() {
    this.queue = [];
    this.set('returning', this.room);
    this.timer = setTimeout(() => this.set('docked', STATION_ROOM), WAY_HOME);
  }

  callService(service, data) {
    if (service === 'vacuum_clean_segment') this.clean(data.segments);
    if (service === 'start') this.clean(this.state === 'paused' ? this.queue : ROOMS.map(({ id }) => id));
    if (service === 'pause') this.set('paused', this.room);
    if (service === 'return_to_base') this.goHome();
  }
}
