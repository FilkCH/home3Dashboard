import { Feature } from '../../core/feature.js';
import { entitiesOfDomain, platformOf, registryChanged } from '../../ha/entities.js';

const MINUTE = 60000;

/** Pauses and resumes AdGuard Home. Timed pauses are ended by AdGuard Home itself. */
export class AdGuard extends Feature {
  constructor(card) {
    super(card);
    /** end of a pause started on this device, 0 = unknown */
    this.pausedUntil = 0;
    this.lastState = null;
  }

  init() {
    this.button = this.$('[data-tool=adguard]');
    this.menu = this.$('.adguard-menu');
    this.menu.onclick = (event) => {
      const choice = event.target.closest('button')?.dataset.choice;
      if (choice) this.#choose(choice);
    };
    this.entity = this.#findSwitch();
    this.render();
  }

  update(previous) {
    if (registryChanged(previous, this.hass)) {
      this.entity ||= this.#findSwitch();
      this.render();
    } else if (this.changed(this.entity, previous)) this.render();
  }

  tick() {
    if (this.pausedUntil) this.render();
  }

  #findSwitch() {
    const { adguard } = this.config;
    if (adguard === false) return null;
    if (adguard) return adguard;
    const switches = entitiesOfDomain(this.hass, 'switch');
    return (
      switches.find(
        (entity) =>
          platformOf(this.hass, entity) === 'adguard' &&
          this.hass.entities[entity].translation_key === 'protection',
      ) || switches.find((entity) => /^switch\.adguard.*(protection|schutz)/.test(entity))
    );
  }

  render() {
    const { adguard: text } = this.text;
    const state = this.hass.states[this.entity]?.state;
    this.button.hidden = !state;
    if (!state) return;
    const on = state === 'on';
    const unavailable = !['on', 'off'].includes(state);
    const switchedOn = on && this.lastState === 'off';
    if (switchedOn || Date.now() > this.pausedUntil + MINUTE) this.pausedUntil = 0;

    let label = text.paused;
    if (unavailable) label = text.unavailable;
    else if (on) label = text.on;
    else if (this.pausedUntil) label = text.pausedUntil(this.card.format.time(new Date(this.pausedUntil)));

    this.button.disabled = unavailable;
    this.button.classList.toggle('is-warning', !on && !unavailable);
    this.button.querySelector('span').textContent = label;
    this.button.setAttribute('aria-label', label);
    if (this.lastState === state) return;
    this.lastState = state;
    this.toggleMenu(false);
  }

  toggleMenu(show) {
    this.menu.hidden = !show;
    this.button.setAttribute('aria-expanded', !!show);
    if (!show) return;
    const { adguard: text } = this.text;
    const button = (choice, label) => `<button data-choice="${choice}">${label}</button>`;
    if (this.hass.states[this.entity].state !== 'on') {
      this.menu.innerHTML = button('resume', text.resume);
      return;
    }
    const canPauseTimed = !!this.hass.services?.adguard?.pause_protection;
    const durations = canPauseTimed ? Object.entries(text.durations).map((d) => button(...d)) : [];
    this.menu.innerHTML = `<b>${text.pause}</b>${durations.join('')}${button('open-ended', text.openEnded)}`;
  }

  /** @param {string} choice "resume", "open-ended" or a duration like "00:30:00" */
  async #choose(choice) {
    this.toggleMenu(false);
    this.button.focus();
    if (choice === 'resume' || choice === 'open-ended') {
      const service = choice === 'resume' ? 'turn_on' : 'turn_off';
      this.hass.callService('switch', service, { entity_id: this.entity });
      return;
    }
    const [hours, minutes] = choice.split(':').map(Number);
    try {
      await this.hass.callService('adguard', 'pause_protection', { duration: choice });
      this.pausedUntil = Date.now() + (hours * 60 + minutes) * MINUTE;
      this.render();
    } catch (error) {
      console.warn('wohnung-3d: adguard', error);
    }
  }
}
