/** Home Assistant's feature flags. */
export const FORECAST_FLAGS = { daily: 1, hourly: 2, twice_daily: 4 };

/**
 * Keeps one forecast of a weather entity up to date.
 * Home Assistant forgets the subscription when the weather goes away and refuses a new one
 * until it is back. So call sync() on every change of the weather.
 */
export class ForecastSubscription {
  /**
   * @param {string[]} types wanted kinds of forecast, best first
   * @param {(forecast: object[]) => void} onForecast
   */
  constructor(types, onForecast) {
    this.types = types;
    this.onForecast = onForecast;
    this.current = null;
  }

  /** The best kind this weather entity offers right now, undefined while it is unavailable. */
  typeFor(hass, entity) {
    const state = hass.states[entity];
    if (!state || state.state === 'unavailable') return undefined;
    const features = state.attributes.supported_features || 0;
    return this.types.find((type) => features & FORECAST_FLAGS[type]);
  }

  sync(hass, entity) {
    const type = this.typeFor(hass, entity);
    if (type === this.current?.type) return;
    this.stop();
    if (type) this.#subscribe(hass, entity, type);
  }

  async #subscribe({ connection }, entity, type) {
    if (!connection?.subscribeMessage) return;
    const subscription = (this.current = { type });
    try {
      const stop = await connection.subscribeMessage(
        (message) => {
          if (this.current === subscription) this.onForecast(message.forecast || []);
        },
        { type: 'weather/subscribe_forecast', forecast_type: type, entity_id: entity },
      );
      // it may have been stopped while waiting
      if (this.current === subscription) subscription.stop = stop;
      else await stop();
    } catch (error) {
      console.warn('wohnung-3d: forecast', error);
      // the next change of the weather tries again
      if (this.current === subscription) this.current = null;
    }
  }

  async stop() {
    const { current } = this;
    this.current = null;
    try {
      await current?.stop?.();
    } catch {
      // the connection was already closed
    }
  }
}
