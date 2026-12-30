import { detailsOf } from '../../config.js';
import { Feature } from '../../core/feature.js';
import { icon } from '../../core/html.js';
import { clamp } from '../../core/math.js';
import { ClimateCard } from './cards/climate-card.js';
import { LightsCard } from './cards/lights-card.js';
import { MediaCard } from './cards/media-card.js';
import { ServerCard } from './cards/server-card.js';
import { WeatherCard } from './cards/weather-card.js';
import { onSwipe } from './swipe.js';
import { Week } from './week.js';

const DEFAULT_RETURN = 60;
/** How often the history is read again while the page stays open. */
const HISTORY_AGE = 5 * 60000;
const RENDER_DELAY = 200;
/** As long as the CSS transition. */
const SLIDE_TIME = 340;
/** Letting go after this part of the way finishes the swipe. */
const ENOUGH = 0.25;

/**
 * Second page with cards and curves. A handle at the right edge pulls it over the 3D view,
 * because a swipe on the 3D view itself turns the home.
 */
export class Details extends Feature {
  constructor(card) {
    super(card);
    /** open, or on the way there */
    this.isOpen = false;
    this.loadedAt = 0;
    this.week = new Week(this);
    this.cards = [ClimateCard, WeatherCard, LightsCard, MediaCard, ServerCard].map((Card) => new Card(this));
    /** what a swipe moves: the page on top of the cards, or null for this whole page */
    this.swiped = null;
    /** card name -> HTML that is shown */
    this.shown = {};
  }

  init() {
    this.element = this.$('.details');
    this.overview = this.$('.overview');
    this.handle = this.$('.details-handle');
    this.element.innerHTML = `
      <div class="details-page">
        <header class="details-head">
          <strong class="details-time"></strong><span class="details-date"></span>
          <button class="details-back">${icon('left')}${this.text.details.back}</button>
        </header>
        <div class="details-cards">
          ${this.cards.map(({ name }) => `<section class="detail-card" data-card="${name}" hidden></section>`).join('')}
        </div>
      </div>
      <div class="week" hidden></div>
      <div class="trending" hidden></div>`;
    this.element.onclick = (event) => this.#click(event);
    this.#listenToSwipes();
  }

  connect() {
    this.handle.hidden = this.config.details === false;
  }

  disconnect() {
    this.#settle(false);
    clearTimeout(this.renderTimer);
    this.renderTimer = 0;
  }

  /** Seconds without a touch until the 3D view returns, 0 = never. */
  get returnSeconds() {
    return +(detailsOf(this.config.details).return_seconds ?? DEFAULT_RETURN);
  }

  update() {
    if (!this.element.hidden) this.renderSoon();
  }

  tick() {
    this.handle.hidden = this.config.details === false;
    if (this.element.hidden) return;
    this.#load();
    this.renderSoon();
  }

  /* ---- Opening and closing ---- */

  open() {
    this.#prepare();
    this.#slideTo(true);
  }

  close() {
    if (this.isOpen) this.#slideTo(false);
  }

  /** Keys like Escape should reach this page. */
  focus() {
    this.element.focus({ preventScroll: true });
  }

  /** One step back: from seven days to the cards, from there to the 3D view. */
  back() {
    if (this.card.trending.isOpen) this.card.trending.back();
    else if (this.week.content) this.week.close();
    else this.close();
  }

  #listenToSwipes() {
    const width = () => this.card.getBoundingClientRect().width;
    onSwipe(this.handle, {
      width,
      narrow: true,
      onStart: () => this.#prepare(),
      onMove: (distance) => this.#place(-distance),
      onEnd: (distance, flick) => this.#slideTo(flick ? flick < 0 : -distance > ENOUGH),
    });
    this.handle.onclick = () => this.open();
    onSwipe(this.element, {
      width,
      // on a curve of the last days, the finger reads values, and on a slider it changes them
      accepts: (event) => !event.target.closest('.plot, .now-playing input'),
      onStart: () => {
        const { trending } = this.card;
        if (trending.isOpen) this.swiped = trending.fromOverview ? null : trending;
        else this.swiped = this.week.content ? this.week : null;
        if (!this.swiped) this.#prepare();
      },
      onMove: (distance) => {
        if (this.swiped) this.swiped.element.style.transform = `translateX(${Math.max(0, distance) * 100}%)`;
        else this.#place(1 - distance);
      },
      onEnd: (distance, flick) => {
        const back = flick ? flick > 0 : distance > ENOUGH;
        if (!this.swiped) {
          this.#slideTo(!back);
          return;
        }
        this.swiped.element.style.transform = '';
        if (back) this.swiped.close();
      },
    });
  }

  /** Both pages have to be visible and up to date before they move. */
  #prepare() {
    clearTimeout(this.settleTimer);
    this.card.adguard.toggleMenu(false);
    const wasHidden = this.element.hidden;
    this.element.hidden = false;
    this.overview.classList.remove('is-covered');
    this.overview.inert = false;
    if (this.scene.paused) {
      this.scene.paused = false;
      this.card.viewport.resize();
      this.scene.requestFrame();
    }
    if (!wasHidden) return;
    this.#place(0);
    this.render();
    this.#load();
    this.element.getBoundingClientRect(); // so that the first movement is animated from here
  }

  /** @param {number} progress 0 = 3D view, 1 = this page */
  #place(progress, animate = false) {
    const share = clamp(progress, 0, 1);
    for (const page of [this.overview, this.element]) page.classList.toggle('is-sliding', animate);
    this.overview.style.transform = `translateX(${-share * 100}%)`;
    this.element.style.transform = `translateX(${(1 - share) * 100}%)`;
  }

  #slideTo(open) {
    this.#prepare();
    this.isOpen = open;
    this.#place(open ? 1 : 0, true);
    this.card.idle.wake();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.settleTimer = setTimeout(() => this.#settle(open), calm ? 0 : SLIDE_TIME);
  }

  /** The movement is over: the page that is out of sight stops working. */
  #settle(open) {
    clearTimeout(this.settleTimer);
    this.isOpen = open;
    for (const page of [this.overview, this.element]) {
      page.classList.remove('is-sliding');
      page.style.transform = '';
    }
    this.element.hidden = !open;
    this.overview.classList.toggle('is-covered', open);
    this.overview.inert = open;
    this.scene.paused = open;
    if (open) {
      this.focus();
      return;
    }
    this.week.close();
    this.card.trending.reset();
    this.scene.requestFrame();
  }

  /* ---- Content ---- */

  /** Reads the history. Every card on its own, so that one without history does not stop the others. */
  #load() {
    if (Date.now() - this.loadedAt < HISTORY_AGE) return;
    this.loadedAt = Date.now();
    for (const card of this.cards)
      card
        .load()
        .catch((error) => console.warn('wohnung-3d: history', card.name, error))
        .then(() => this.renderSoon());
  }

  /** Several changes within a moment are shown together. */
  renderSoon() {
    this.renderTimer ||= setTimeout(() => {
      this.renderTimer = 0;
      if (this.element.hidden) return;
      // replacing what is below a finger would lose its tap; while the page is pulled in, it is on the handle
      if (this.isOpen && this.card.idle.isTouched) this.renderSoon();
      else this.render();
    }, RENDER_DELAY);
  }

  render() {
    const now = this.card.now();
    this.element.querySelector('.details-time').textContent = this.format.time(now);
    this.element.querySelector('.details-date').textContent = this.format.date(now);
    for (const card of this.cards) {
      const element = this.element.querySelector(`[data-card="${card.name}"]`);
      const html = card.render();
      element.hidden = !html;
      if (this.shown[card.name] !== html) {
        this.shown[card.name] = html;
        this.#replace(element, html);
      }
      card.rendered(element);
    }
  }

  #replace(element, html) {
    const { activeElement } = this.card.shadowRoot;
    const focused = element.contains(activeElement) && activeElement.dataset.week;
    element.innerHTML = html;
    if (focused) element.querySelector(`[data-week="${focused}"]`)?.focus();
  }

  get format() {
    return this.card.format;
  }

  #click(event) {
    const button = event.target.closest('button');
    if (!button) return;
    const { media, trending, week } = button.dataset;
    if (button.matches('.details-back')) this.close();
    else if ('closeWeek' in button.dataset) this.week.close();
    else if (trending) this.card.trending.run(trending);
    else if (media) {
      this.card.media.run(media);
      this.renderSoon();
    } else {
      const [name, id] = week ? week.split(':') : button.dataset.entity ? ['server', ''] : [];
      const content = this.cards.find((card) => card.name === name)?.week(id);
      if (content) this.week.open(content);
    }
  }
}
