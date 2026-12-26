/**
 * Base class for everything on the dashboard. One feature = one folder with logic, view and CSS.
 *
 * Lifecycle, called by the card:
 *   init()            once, after the HTML exists
 *   connect()         every time the card enters the page
 *   update(previous)  Home Assistant sent new states; previous = the old hass object
 *   tick()            every 5 seconds
 *   disconnect()      the card left the page: stop timers and subscriptions
 *
 * Features talk to each other only through public methods: this.card.<feature>.<method>()
 */
export class Feature {
  /** @param {import('../card.js').HomeCard} card */
  constructor(card) {
    this.card = card;
  }

  init() {}
  connect() {}
  update(_previous) {}
  tick() {}
  disconnect() {}

  /** Current Home Assistant object */
  get hass() {
    return this.card.hass;
  }

  /** Card options from the dashboard YAML */
  get config() {
    return this.card.config;
  }

  get home() {
    return this.card.home;
  }

  get scene() {
    return this.card.scene;
  }

  /** Texts in the chosen language */
  get text() {
    return this.card.text;
  }

  /** Finds an element of the card. */
  $(selector) {
    return this.card.shadowRoot.querySelector(selector);
  }

  /** Has the state of an entity changed since the last update? */
  changed(entity, previous) {
    return !!entity && previous.states[entity] !== this.hass.states[entity];
  }
}
