import { detailsOf } from '../../config.js';
import { Feature } from '../../core/feature.js';
import { escapeHtml } from '../../core/html.js';
import { numericState, registryChanged } from '../../ha/entities.js';
import { rackIcon } from './rack-icon.js';
import { detectServerSensors, SENSOR_NAMES } from './sensor-detection.js';
import { toBytesPerSecond, toGigabytes } from './units.js';

/** From these values on, something is too high. */
const LIMITS = { cpu: 90, memory: 92, disk: 90, temperature: 85 };
const DEFAULT_STORAGE_WARNING = 50;
const DEFAULT_ROWS = ['temperature', 'cpu', 'storage'];
const USEFUL_ROWS = ['cpu', 'temperature', 'memory'];
const NOT_RUNNING = ['off', 'exited', 'dead', 'stopped', 'unavailable', 'unhealthy', 'not_running'];

/** Row -> the sensors it needs; one of them is enough. */
const ROW_SENSORS = {
  cpu: ['cpu'],
  memory: ['memory'],
  disk: ['disk'],
  temperature: ['temperature'],
  storage: ['storage_free'],
  network: ['network_in', 'network_out'],
  blocked: ['blocked'],
  containers: ['containers_running'],
};

/** Server values, status and a small rack with lights that follow the load. */
export class Server extends Feature {
  init() {
    this.element = this.$('.server');
    this.element.onclick = (event) => {
      if (event.target.closest('[data-mute]')) this.card.alarm.toggleMute();
      const entity = event.target.closest('[data-entity]')?.dataset.entity;
      if (entity) this.#showHistory(entity);
    };
    /** what #checkHealth found, null = no server */
    this.health = null;
    this.#detect();
  }

  update(previous) {
    if (registryChanged(previous, this.hass)) this.#detect();
    else if (
      [...Object.values(this.sensors).flat(), ...this.containers].some((e) => this.changed(e, previous))
    )
      this.render();
  }

  get options() {
    return detailsOf(this.config.server);
  }

  #detect() {
    const enabled = this.config.server !== false;
    this.sensors = enabled ? detectServerSensors(this.hass, this.options) : {};
    /** containers to watch, option server.containers */
    this.containers = [this.options.containers || []].flat();
    this.render();
  }

  /** Current value, several sensors added up. null = no sensor or no value. */
  #valueOf(name) {
    const states = (this.sensors[name] || [])
      .map((entity) => numericState(this.hass, entity))
      .filter(Boolean);
    if (!states.length) return null;
    const convert =
      name === 'storage_free'
        ? toGigabytes
        : name.startsWith('network')
          ? toBytesPerSecond
          : (value) => value;
    return states.reduce((sum, s) => sum + convert(+s.state, s.attributes.unit_of_measurement), 0);
  }

  render() {
    const rows = [this.options.show || DEFAULT_ROWS].flat().filter((row) => ROW_SENSORS[row]);
    const visible =
      this.containers.length > 0 || rows.some((row) => ROW_SENSORS[row].some((name) => this.sensors[name]));
    this.element.hidden = !visible;
    this.health = null;
    if (!visible) {
      this.card.alarm.report('');
      this.card.corner.contentChanged();
      return;
    }
    const values = Object.fromEntries(SENSOR_NAMES.map((name) => [name, this.#valueOf(name)]));
    const status = this.#checkHealth(values);
    this.values = values;
    this.health = status;
    if (!this.element.firstChild)
      this.element.innerHTML = `${rackIcon()}<div><p class="server-status"></p><div class="server-rows"></div></div>`;
    this.#renderStatus(status);
    this.#renderRows(rows.map((row) => this.#rowHtml(row, values, status)).join(''));
    this.#animateRack(values, status);
    this.card.alarm.report(status.problem);
    this.card.corner.contentChanged();
  }

  /** All rows of the details page: what was found, and the most useful ones even if they are not enabled. */
  allRowsHtml() {
    return Object.keys(ROW_SENSORS)
      .filter((row) => ROW_SENSORS[row].some((name) => this.sensors[name]) || USEFUL_ROWS.includes(row))
      .map((row) => this.#rowHtml(row, this.values, this.health))
      .join('');
  }

  /** @returns {{ problem: string, level: 'good' | 'mid' | 'bad', text: string, storageLow: boolean }} */
  #checkHealth(values) {
    const { server: text } = this.text;
    const { states } = this.hass;
    const expected = ['cpu', 'memory'].filter((name) => this.sensors[name]);
    const stopped = this.containers.filter(
      (entity) => !states[entity] || NOT_RUNNING.includes(states[entity].state),
    );
    const stoppedCount = Math.max(stopped.length, values.containers_stopped || 0);
    const tooHigh = Object.keys(LIMITS).find((name) => values[name] !== null && values[name] >= LIMITS[name]);
    const limit = this.options.storage_warn ?? DEFAULT_STORAGE_WARNING;
    const storageLow = values.storage_free !== null && values.storage_free <= limit;
    const result = (problem, level, message) => ({ problem, level, text: message, storageLow });

    if (expected.length && expected.every((name) => values[name] === null))
      return result('unavailable', 'bad', text.unavailable);
    if (stoppedCount === 1 && stopped.length === 1) {
      const name = states[stopped[0]]?.attributes.friendly_name || stopped[0];
      return result('stopped', 'bad', `${escapeHtml(name)}: off`);
    }
    if (stoppedCount) return result('stopped', 'bad', text.stopped(stoppedCount));
    if (storageLow) return result('storage', 'mid', text.storageLow);
    if (tooHigh) return result(tooHigh, 'mid', text.high(text.rows[tooHigh]));
    return result('', 'good', text.allGood);
  }

  #renderStatus({ level, text: message }) {
    const { server: text } = this.text;
    const status = this.element.querySelector('.server-status');
    status.className = `server-status status level-${level}`;
    if (this.lastStatus === message) return;
    this.lastStatus = message;
    status.innerHTML = `${text.title}<span>${message}</span>
      <button data-mute aria-label="${text.muteAlarm}" aria-pressed="false">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4"/><path class="mute-slash" d="M4 4l16 16"/>
        </svg>
      </button>`;
  }

  #renderRows(html) {
    if (this.lastRows === html) return;
    this.lastRows = html;
    const rows = this.element.querySelector('.server-rows');
    const focused = this.card.shadowRoot.activeElement?.dataset?.entity;
    rows.innerHTML = html;
    if (focused) rows.querySelector(`[data-entity="${focused}"]`)?.focus();
  }

  #rowHtml(row, values, { storageLow }) {
    const { server: text } = this.text;
    const label = text.rows[row];
    const name = ROW_SENSORS[row].find((n) => values[n] !== null);
    if (!name) {
      const exists = ROW_SENSORS[row].some((n) => this.sensors[n]);
      return `<div class="missing"><span>${label}</span><b>${exists ? '–' : text.notEnabled}</b></div>`;
    }
    const { value, bar, warn = bar >= LIMITS[row] } = this.#rowContent(row, values, storageLow);
    const barHtml =
      bar == null
        ? ''
        : `<i style="--value:${Math.min(100, bar).toFixed(0)}%"${warn ? ' class="is-high"' : ''}></i>`;
    return `<button data-entity="${escapeHtml(this.sensors[name][0])}"><span>${label}</span><b>${value}</b>${barHtml}</button>`;
  }

  /** @returns {{ value: string, bar?: number | null, warn?: boolean }} bar in percent */
  #rowContent(row, values, storageLow) {
    const { format } = this.card;
    const number = (value) => format.number(value, value < 10 ? 1 : 0);
    switch (row) {
      case 'temperature':
        return { value: `${format.number(values.temperature)} °C`, bar: values.temperature };
      case 'storage':
        return {
          value: this.text.server.free(`${number(values.storage_free)} GB`),
          bar: values.storage_percent,
          warn: storageLow,
        };
      case 'network': {
        const rate = (values.network_in || 0) + (values.network_out || 0);
        return { value: rate >= 1e6 ? `${number(rate / 1e6)} MB/s` : `${number(rate / 1e3)} kB/s` };
      }
      case 'blocked': {
        const share = values.blocked_percent;
        const percent = share === null ? '' : ` <small>${format.number(share)} %</small>`;
        return { value: format.number(values.blocked) + percent };
      }
      case 'containers':
        return { value: format.number(values.containers_running) };
      default:
        return { value: `${format.number(values[row])} %`, bar: values[row] };
    }
  }

  /** Lights: CPU and network blink with the load, memory is a level, AdGuard flashes when it blocks. */
  #animateRack(values, { level, problem }) {
    const rack = this.element.querySelector('.rack');
    const traffic = (values.network_in || 0) + (values.network_out || 0);
    const cpuPace = 2.6 - 2.25 * Math.min(1, (values.cpu || 0) / 100);
    const networkPace = 2.4 - 2 * Math.min(1, Math.log10(1 + traffic / 1e3) / 5);
    rack.setAttribute('class', `rack level-${level}${problem === 'unavailable' ? ' is-off' : ''}`);
    rack.style.setProperty('--cpu-pace', `${cpuPace.toFixed(1)}s`);
    rack.style.setProperty('--network-pace', `${networkPace.toFixed(1)}s`);
    rack
      .querySelectorAll('.unit-2 .led')
      .forEach((led, i) => led.classList.toggle('is-filled', (values.memory || 0) > i * 20));

    if (this.lastBlocked != null && values.blocked > this.lastBlocked) {
      const unit = rack.querySelector('.unit-4');
      unit.classList.remove('flash');
      unit.getBoundingClientRect(); // restarts the animation
      unit.classList.add('flash');
    }
    this.lastBlocked = values.blocked;
  }

  #showHistory(entityId) {
    this.card.dispatchEvent(
      new CustomEvent('hass-more-info', { bubbles: true, composed: true, detail: { entityId } }),
    );
  }
}
