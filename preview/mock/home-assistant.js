import { afterRequest } from '../../src/ha/seerr.js';
import { recordedHistory, recordedStatistics } from './history.js';
import { applyLightService, applyScene, createLights } from './lights.js';
import { applyMediaService, createMediaPlayers } from './media.js';
import { createTrending } from './trending.js';
import { createSensors } from './sensors.js';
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
    /** integrations that are set up */
    this.components = ['wohnung_3d', 'overseerr'];
    /** code and message with which Seerr refuses, for tests */
    this.seerrError = null;
    this.trending = createTrending();
    this.storage = {};
    this.userStorage = {};
    /** cards that wait for changes of the storage: { scope, key, report } */
    this.storageSubscriptions = new Set();
    /** entities that do not exist right now, see setStates */
    this.removed = {};
    this.forecastSubscriptions = new Set();
    this.reset();
  }

  reset() {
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

  /**
   * @param {Record<string, string | object | null>} changes entity -> new state, null removes the entity,
   *   { state, attributes } also changes some of its attributes
   */
  setStates(changes) {
    this.states = { ...this.states };
    for (const [entity, state] of Object.entries(changes)) {
      const before = this.states[entity] || this.removed[entity];
      if (state === null) {
        this.removed[entity] = before;
        delete this.states[entity];
      } else if (typeof state === 'object')
        this.states[entity] = {
          ...before,
          ...state,
          attributes: { ...before?.attributes, ...state.attributes },
        };
      else this.states[entity] = { ...before, state };
    }
    // like Home Assistant, which forgets subscriptions when the integration goes away
    for (const subscription of this.forecastSubscriptions)
      if (!this.#isAvailable(subscription.entity)) this.forecastSubscriptions.delete(subscription);
    this.onChange(this.hass);
  }

  /** The object that Home Assistant gives to cards. */
  get hass() {
    return {
      config: { latitude: 47, longitude: 8.3, components: this.components },
      states: this.states,
      entities: this.entities,
      areas: this.areas,
      devices: {},
      services: { adguard: { pause_protection: {} } },
      connection: { subscribeMessage: (...call) => this.#subscribe(...call) },
      language: 'de',
      locale: { language: 'de', time_format: '24' },
      callWS: async (message) => this.#answer(message),
      callService: async (...call) => this.#callService(...call),
    };
  }

  #isAvailable(entity) {
    return !!this.states[entity] && this.states[entity].state !== 'unavailable';
  }

  async #subscribe(callback, message) {
    if (message.type === 'weather/subscribe_forecast') return this.#subscribeForecast(callback, message);
    const [, scope] = message.type.match(/^frontend\/subscribe_(system|user)_data$/) || [];
    if (!scope) throw { code: 'unknown_command', message: 'Unknown command.' };
    const { key } = message;
    const subscription = {
      scope,
      key,
      report: () => callback({ value: this.#storageOf(scope)[key] ?? null }),
    };
    this.storageSubscriptions.add(subscription);
    subscription.report();
    return () => this.storageSubscriptions.delete(subscription);
  }

  #storageOf(scope) {
    return scope === 'user' ? this.userStorage : this.storage;
  }

  async #subscribeForecast(callback, { entity_id: entity, forecast_type: type }) {
    if (!this.#isAvailable(entity)) throw { code: 'invalid_entity_id', message: 'Weather entity not found' };
    const subscription = { entity };
    this.forecastSubscriptions.add(subscription);
    setTimeout(() => {
      if (this.forecastSubscriptions.has(subscription)) callback({ forecast: createForecast(type) });
    }, 50);
    return () => this.forecastSubscriptions.delete(subscription);
  }

  #answer({ type, key, value, ...request }) {
    if (type.startsWith('wohnung_3d/')) return this.#answerSeerr(type, request);
    if (type === 'history/history_during_period') return recordedHistory(this.states, request);
    if (type === 'recorder/statistics_during_period') return recordedStatistics(this.states, request);
    const [, action, scope] = type.match(/^frontend\/(get|set)_(system|user)_data$/) || [];
    if (action === 'get') return { value: this.#storageOf(scope)[key] ?? null };
    if (action === 'set') {
      this.#storageOf(scope)[key] = value;
      for (const subscription of this.storageSubscriptions)
        if (subscription.scope === scope && subscription.key === key) subscription.report();
    }
    return { value: null };
  }

  #answerSeerr(type, request) {
    if (this.seerrError) throw this.seerrError;
    if (type === 'wohnung_3d/trending') return structuredClone(this.trending);
    this.calls.push(['wohnung_3d', 'request', request]);
    const titles = this.trending[request.media_type === 'movie' ? 'movies' : 'shows'];
    const index = titles.findIndex(({ id }) => id === request.media_id);
    titles[index] = afterRequest(titles[index], request.seasons ?? 'all');
    return null;
  }

  #callService(domain, service, data) {
    this.calls.push([domain, service, data]);
    const entity = [data.entity_id].flat()[0];
    if (domain === 'light') this.states = applyLightService(this.states, service, data);
    if (domain === 'scene') this.states = applyScene(this.states, entity);
    if (domain === 'media_player')
      this.states = { ...this.states, [entity]: applyMediaService(this.states[entity], service, data) };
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
