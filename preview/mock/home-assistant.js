import { applyLightService, applyScene, createLights } from './lights.js';
import { applyMediaService, createMediaPlayers } from './media.js';
import { createSensors } from './sensors.js';
import { MockVacuum } from './vacuum.js';
import { createForecast, createWeather } from './weather.js';

const ADGUARD = 'switch.adguard_home_schutz';
/** Time until Home Assistant reports a change. */
const RESPONSE_TIME = 60;

/** Pretends to be Home Assistant: holds states, answers services and reports changes. */
export class MockHomeAssistant {
  constructor() {
    /** receives a new hass object after every change */
    this.onChange = () => {};
    /** all service calls as [domain, service, data], for tests */
    this.calls = [];
    this.storage = {};
    /** entities that do not exist right now, see setStates */
    this.removed = {};
    this.forecastSubscriptions = new Set();
    this.reset();
  }

  reset() {
    clearTimeout(this.vacuum?.timer);
    this.vacuum = null;
    const { states, entities, areas } = createSensors();
    this.entities = {
      ...entities,
      [ADGUARD]: { platform: 'adguard', translation_key: 'protection' },
    };
    this.areas = areas;
    this.states = {
      ...createLights(),
      ...createWeather(),
      ...states,
      [ADGUARD]: { entity_id: ADGUARD, state: 'on', attributes: { friendly_name: 'AdGuard Home Schutz' } },
      ...createMediaPlayers(),
    };
    this.onChange(this.hass);
  }

  /** @param {Record<string, string | null>} changes entity -> new state, null removes the entity */
  setStates(changes) {
    this.states = { ...this.states };
    for (const [entity, state] of Object.entries(changes)) {
      const before = this.states[entity] || this.removed[entity];
      if (state === null) {
        this.removed[entity] = before;
        delete this.states[entity];
      } else this.states[entity] = { ...before, state };
    }
    // like Home Assistant, which forgets subscriptions when the integration goes away
    for (const subscription of this.forecastSubscriptions)
      if (!this.#isAvailable(subscription.entity)) this.forecastSubscriptions.delete(subscription);
    this.onChange(this.hass);
  }

  /** A home without a vacuum shows nothing of it, so it is added only where it is wanted. */
  addVacuum() {
    this.vacuum = new MockVacuum(this);
    return this.vacuum;
  }

  /** The object that Home Assistant gives to cards. */
  get hass() {
    return {
      config: { latitude: 47, longitude: 8.3 },
      states: this.states,
      entities: this.entities,
      areas: this.areas,
      devices: {},
      services: { adguard: { pause_protection: {} } },
      connection: { subscribeMessage: (...call) => this.#subscribeForecast(...call) },
      language: 'de',
      locale: { language: 'de', time_format: '24' },
      callWS: async (message) => this.#answer(message),
      callService: async (...call) => this.#callService(...call),
    };
  }

  #isAvailable(entity) {
    return !!this.states[entity] && this.states[entity].state !== 'unavailable';
  }

  async #subscribeForecast(callback, { entity_id: entity }) {
    if (!this.#isAvailable(entity)) throw { code: 'invalid_entity_id', message: 'Weather entity not found' };
    const subscription = { entity };
    this.forecastSubscriptions.add(subscription);
    setTimeout(() => {
      if (this.forecastSubscriptions.has(subscription)) callback({ forecast: createForecast() });
    }, 50);
    return () => this.forecastSubscriptions.delete(subscription);
  }

  #answer({ type, key, value }) {
    if (type === 'frontend/get_system_data') return { value: this.storage[key] ?? null };
    if (type === 'frontend/set_system_data') this.storage[key] = value;
    return { value: null };
  }

  #callService(domain, service, data) {
    this.calls.push([domain, service, data]);
    const entity = [data.entity_id].flat()[0];
    if (domain === 'light') this.states = applyLightService(this.states, service, data);
    if (domain === 'scene') this.states = applyScene(this.states, entity);
    if (domain === 'media_player')
      this.states = { ...this.states, [entity]: applyMediaService(this.states[entity], service) };
    if (domain === 'vacuum' || domain === 'dreame_vacuum')
      setTimeout(() => this.vacuum?.callService(service, data), RESPONSE_TIME);
    if (domain === 'switch' || domain === 'adguard')
      this.states = {
        ...this.states,
        [ADGUARD]: { ...this.states[ADGUARD], state: service === 'turn_on' ? 'on' : 'off' },
      };
    setTimeout(() => this.onChange(this.hass), RESPONSE_TIME);
  }

  /** Lets the server values change, so that the rack has something to show. */
  simulateServerLoad() {
    setInterval(() => {
      if (this.states['sensor.systemmonitor_processor_use'].state === 'unavailable') return;
      const blocked = +this.states['sensor.adguard_dns_queries_blocked'].state;
      this.setStates({
        'sensor.systemmonitor_processor_use': String(Math.round(12 + Math.random() * 55)),
        'sensor.systemmonitor_throughput_network_in': (Math.random() * 9).toFixed(1),
        'sensor.adguard_dns_queries_blocked': String(blocked + Math.floor(Math.random() * 4)),
      });
    }, 4000);
  }
}
