import { Feature } from '../../core/feature.js';
import { readLocal, writeLocal } from '../../core/local-store.js';

const BARS_KEY = 'wohnung3d_bars';
const HOLD_TIME = 900;

const setHomeAssistantKiosk = (enable) =>
  window.dispatchEvent(new CustomEvent('hass-kiosk-mode', { detail: { enable } }));

/** Hides Home Assistant's top bar and sidebar. Holding the clock shows or hides them on this device. */
export class Kiosk extends Feature {
  constructor(card) {
    super(card);
    /** what was changed in Home Assistant's page, null while the bars are visible */
    this.changes = null;
    this.barsWanted = readLocal(BARS_KEY) === '1';
  }

  init() {
    const clock = this.$('time');
    let timer;
    const cancel = () => clearTimeout(timer);
    clock.onpointerdown = () => {
      cancel();
      timer = setTimeout(() => this.#toggle(), HOLD_TIME);
    };
    clock.onpointerup = clock.onpointerleave = clock.onpointercancel = cancel;
    clock.oncontextmenu = (event) => event.preventDefault();
  }

  connect() {
    this.tick();
  }

  disconnect() {
    this.#showBars();
  }

  /** Also notices when somebody starts editing the dashboard. */
  tick() {
    if (!this.card.isConnected) return;
    const root = this.#findDashboard();
    const hide = this.config.kiosk !== false && !this.barsWanted && root && !root.lovelace?.editMode;
    if (hide) this.#hideBars(root);
    else this.#showBars();
  }

  #toggle() {
    this.barsWanted = !this.barsWanted;
    writeLocal(BARS_KEY, this.barsWanted ? '1' : '0');
    this.tick();
  }

  /** Home Assistant's dashboard element around the card. Missing in the card preview. */
  #findDashboard() {
    let node = this.card;
    while (node && node.localName !== 'hui-root') node = node.assignedSlot || node.parentNode || node.host;
    return node;
  }

  #hideBars(root) {
    if (this.changes) return;
    const style = document.createElement('style');
    style.textContent = '.header{display:none!important}';
    (root.shadowRoot || root).append(style);
    root.style.setProperty('--header-height', '0px');
    // the Home Assistant app may have switched kiosk mode on itself, then leave it alone
    const ownKiosk = !document.querySelector('home-assistant')?.hass?.kioskMode;
    this.changes = { root, style, ownKiosk };
    if (ownKiosk) setHomeAssistantKiosk(true);
    this.#resizeSoon();
  }

  #showBars() {
    if (!this.changes) return;
    const { root, style, ownKiosk } = this.changes;
    this.changes = null;
    style.remove();
    root.style.removeProperty('--header-height');
    if (ownKiosk) setHomeAssistantKiosk(false);
    this.#resizeSoon();
  }

  #resizeSoon() {
    requestAnimationFrame(() => {
      if (!this.card.isConnected) return;
      this.card.viewport.resize();
      this.scene.requestFrame();
    });
  }
}
