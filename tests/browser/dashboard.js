import { test as base } from '@playwright/test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PREVIEW = process.env.PREVIEW || fileURLToPath(new URL('../../dist/preview.html', import.meta.url));

/** The preview page with a clock that only moves when the test says so. */
export class Dashboard {
  constructor(page) {
    this.page = page;
    this.errors = [];
    page.on('pageerror', (error) => this.errors.push(error.message));
    // the card catches mistakes of its features and only reports them
    page.on('console', (message) => {
      if (message.type() === 'error' && message.text().startsWith('wohnung-3d:'))
        this.errors.push(message.text());
    });
  }

  /**
   * @param {{ time?: string, config?: object, states?: object }} options
   *   local time, card options, states before the card loads (null = entity does not exist)
   */
  async open({ time = '2026-12-26T12:30:00', config = {}, states = {} } = {}) {
    await this.page.clock.install({ time });
    await this.page.addInitScript((c) => (window.previewConfig = c), { idle_seconds: 600, ...config });
    await this.page.addInitScript((s) => (window.previewStates = s), states);
    await this.page.goto(`${pathToFileURL(PREVIEW)}#plain`);
    await this.wait(3);
  }

  /** Lets time pass, without really waiting. */
  async wait(seconds) {
    await this.page.clock.runFor(seconds * 1000);
  }

  $(selector) {
    return this.page.locator(selector);
  }

  label(roomId) {
    return this.page.locator('.room-label', {
      has: this.page.locator('b', { hasText: new RegExp(`^${roomId}$`) }),
    });
  }

  /** Clicks at the middle, also while animations run. */
  async click(target) {
    const box = await (typeof target === 'string' ? this.$(target).first() : target).boundingBox();
    await this.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await this.wait(0.7);
  }

  /** Drags from a point, by a distance in pixels. */
  async drag([x, y], [dx, dy], { release = true } = {}) {
    await this.page.mouse.move(x, y);
    await this.page.mouse.down();
    await this.page.mouse.move(x + dx, y + dy, { steps: 6 });
    if (release) await this.page.mouse.up();
    await this.wait(0.7);
  }

  /** Changes states in the simulated Home Assistant. */
  async setStates(states) {
    await this.page.evaluate((s) => window.preview.homeAssistant.setStates(s), states);
    await this.wait(0.3);
  }

  async setTime(iso) {
    await this.page.evaluate((t) => {
      window.preview.card.simulatedTime = new Date(t);
      window.preview.card.tick();
    }, iso);
  }

  /** Service calls so far as [domain, service, data] */
  calls() {
    return this.page.evaluate(() => window.preview.homeAssistant.calls);
  }

  async lastCall() {
    return (await this.calls()).at(-1);
  }

  /** Runs code with the card element. */
  card(fn, argument) {
    return this.page.evaluate(`(${fn})(window.preview.card, ${JSON.stringify(argument)})`);
  }

  /** Screen position of a point on the floor plan. */
  pointOn(x, z) {
    return this.card((card, p) => card.scene.renderer.camera.project(p[0], 0, p[1]), [x, z]);
  }
}

export const test = base.extend({
  dashboard: async ({ page }, use) => {
    const dashboard = new Dashboard(page);
    await use(dashboard);
    if (dashboard.errors.length) throw new Error(`Errors in the page: ${dashboard.errors.join(', ')}`);
  },
});
export { expect } from '@playwright/test';
