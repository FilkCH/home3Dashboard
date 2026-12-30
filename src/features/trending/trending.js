import { Feature } from '../../core/feature.js';
import { escapeHtml, icon } from '../../core/html.js';
import {
  afterRequest,
  fetchTrending,
  hasSeerr,
  openSeasons,
  pickTitles,
  requestTitle,
} from '../../ha/seerr.js';

const MAX_AGE = 30 * 60000;
/** After a failure, and when the page is opened again. */
const RETRY = 5 * 60000;
const PICKS = 4;
/** The titles on the 3D view change this often. */
const PICKS_TIME = 3 * 60000;
/** As long as the CSS animation. */
const FADE_TIME = 2000;
const RENDER_DELAY = 200;

/**
 * What is trending in Seerr today, to request it with a tap and a confirmation.
 * The page lies on top of the details page. Its button is on the media card there.
 * On the 3D view, the media card shows a few titles while nothing is playing, and a tap opens the page.
 */
export class Trending extends Feature {
  constructor(card) {
    super(card);
    this.isOpen = false;
    /** opened from the 3D view, so closing it returns there */
    this.fromOverview = false;
    /** @type {{ movies: import('../../ha/seerr.js').Title[], shows: import('../../ha/seerr.js').Title[] } | null} */
    this.titles = null;
    /** code of the last failure while loading */
    this.error = null;
    this.triedAt = 0;
    /** number of the four titles on the 3D view, counted from the start of the list */
    this.turn = 0;
    this.turnedAt = Date.now();
    /** element -> its HTML */
    this.shown = new WeakMap();
    /** the title in the confirmation: { title, seasons: Set of chosen numbers, busy, error } */
    this.question = null;
  }

  get element() {
    return this.$('.trending');
  }

  get available() {
    return hasSeerr(this.hass);
  }

  get #text() {
    return this.text.trending;
  }

  connect() {
    this.tick();
  }

  disconnect() {
    clearTimeout(this.renderTimer);
    this.renderTimer = 0;
    clearTimeout(this.fadeTimer);
  }

  update(previous) {
    if (hasSeerr(previous) === this.available) return;
    this.triedAt = 0;
    this.tick();
    this.card.media.render();
  }

  tick() {
    const isNeeded = this.isOpen || !this.card.media.player;
    const age = Date.now() - this.triedAt;
    if (this.available && isNeeded && age > (this.error ? RETRY : MAX_AGE)) this.#load();
    if (Date.now() - this.turnedAt > PICKS_TIME) this.#turnPicks();
  }

  async #load() {
    this.triedAt = Date.now();
    try {
      this.titles = await fetchTrending(this.hass, this.text.language);
      this.error = null;
    } catch (error) {
      console.warn('wohnung-3d: trending', error);
      this.error = error?.code || 'unknown';
    }
    this.#renderSoon();
  }

  /* ---- Parts for the media card ---- */

  /** The button that opens the page, empty without Seerr. */
  get buttonHtml() {
    if (!this.available) return '';
    return `<button class="trending-button" data-trending="open">${icon('trending')}${this.#text.button}</button>`;
  }

  /** One large button with a few titles that are not in the library yet, empty if there are none. */
  get picksHtml() {
    const picks = this.#picksOf(this.turn);
    if (!picks.length) return '';
    return `<button class="picks-button" data-trending="open"><b>${this.#text.today}</b>
      <span class="picks">${picks.map(posterHtml).join('')}</span></button>`;
  }

  #picksOf(turn) {
    const all = this.available && this.titles ? pickTitles(this.titles) : [];
    const count = Math.min(PICKS, all.length);
    return Array.from({ length: count }, (_, i) => all[(turn * PICKS + i) % all.length]);
  }

  /** The next titles fade in over the ones before, once their pictures are there. */
  async #turnPicks() {
    this.turnedAt = Date.now();
    const before = this.$('.media .picks');
    if (!before || this.card.details.isOpen || this.card.idle.isTouched) return;
    const turn = this.turn + 1;
    await Promise.allSettled(this.#picksOf(turn).map(({ poster }) => poster && loadImage(poster)));
    this.turn = turn;
    this.card.media.render();
    const now = this.$('.media .picks');
    if (!now || now === before) return;
    before.classList.add('is-leaving');
    before.setAttribute('aria-hidden', 'true');
    now.after(before);
    clearTimeout(this.fadeTimer);
    this.fadeTimer = setTimeout(() => before.remove(), FADE_TIME);
  }

  /* ---- Opening and closing ---- */

  /** @param {string} action from data-trending: open, close, cancel, ask:type:id, season:number, seasons or request */
  run(action) {
    const [name, ...values] = action.split(':');
    if (name === 'open') this.open();
    else if (name === 'close') this.close();
    else if (name === 'cancel') this.back();
    else if (name === 'ask') this.#ask(values[0], +values[1]);
    else if (name === 'season') this.#chooseSeason(+values[0]);
    else if (name === 'seasons') this.#chooseAllSeasons();
    else if (name === 'request') this.#request();
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    this.fromOverview = !this.card.details.isOpen;
    this.render();
    if (Date.now() - this.triedAt > RETRY || this.error) this.#load();
    if (this.fromOverview) this.card.details.open();
  }

  close() {
    if (!this.isOpen) return;
    // it slides away together with the details page, which then calls reset()
    if (this.fromOverview) this.card.details.close();
    else {
      this.reset();
      this.card.details.focus();
    }
  }

  /** One step back: from the confirmation to the list, from there to where it was opened. */
  back() {
    if (!this.question) {
      this.close();
      return;
    }
    this.question = null;
    this.render();
    this.card.details.focus();
  }

  /** Closes the page at once. */
  reset() {
    this.isOpen = false;
    this.question = null;
    this.element.hidden = true;
  }

  /* ---- Requesting ---- */

  #ask(type, id) {
    const title = [...this.titles.movies, ...this.titles.shows].find((t) => t.type === type && t.id === id);
    if (!title) return;
    const open = openSeasons(title);
    // a single one needs no choice
    const seasons = new Set(open.length === 1 ? [open[0].number] : []);
    this.question = { title, seasons, busy: false, error: '' };
    this.open();
    this.render();
    this.element.querySelector('.question').focus({ preventScroll: true });
  }

  #chooseSeason(number) {
    const { seasons } = this.question;
    if (!seasons.delete(number)) seasons.add(number);
    this.render();
  }

  /** Chooses all that are left, or none if all are chosen. */
  #chooseAllSeasons() {
    const { title, seasons } = this.question;
    const open = openSeasons(title);
    this.question.seasons = new Set(seasons.size < open.length ? open.map(({ number }) => number) : []);
    this.render();
  }

  async #request() {
    const { question } = this;
    if (!question || question.busy) return;
    const seasons = question.title.seasons ? [...question.seasons].sort((a, b) => a - b) : 'all';
    question.busy = true;
    question.error = '';
    this.render();
    try {
      await requestTitle(this.hass, question.title, seasons);
      this.#markRequested(question.title, seasons);
      if (this.question === question) this.back();
    } catch (error) {
      console.warn('wohnung-3d: request', error);
      question.busy = false;
      question.error = this.#explain(error?.code, error?.message);
      this.render();
    }
    this.card.media.render();
  }

  /** The list may have been loaded again in the meantime. */
  #markRequested({ type, id }, seasons) {
    const mark = (title) => (title.type === type && title.id === id ? afterRequest(title, seasons) : title);
    this.titles = { movies: this.titles.movies.map(mark), shows: this.titles.shows.map(mark) };
  }

  #explain(code, message) {
    const { errors } = this.#text;
    if (code === 'refused') return message && message !== code ? errors.refused(message) : errors.unknown;
    return errors[code] || errors.unknown;
  }

  /* ---- Page ---- */

  /** Replacing what is below a finger would lose its tap. */
  #renderSoon() {
    clearTimeout(this.renderTimer);
    if (this.card.idle.isTouched) {
      this.renderTimer = setTimeout(() => this.#renderSoon(), RENDER_DELAY);
      return;
    }
    this.render();
    this.card.media.render();
  }

  render() {
    const { element, isOpen, question } = this;
    element.hidden = !isOpen;
    if (!isOpen) return;
    if (!element.firstChild)
      element.innerHTML = '<div class="trending-page"></div><div class="question-back"></div>';
    const [page, back] = element.children;
    this.#show(page, this.#pageHtml());
    back.hidden = !question;
    // the poster stays while seasons are chosen, only what is beside it changes
    this.#show(back, question ? this.#questionHtml(question.title) : '');
    if (question) this.#show(back.querySelector('.question > div'), this.#answerHtml(question));
  }

  /** Replaces the content only if it changed. Keeps the focus and how far a list is scrolled. */
  #show(element, html) {
    if (this.shown.get(element) === html) return;
    this.shown.set(element, html);
    const { activeElement } = this.card.shadowRoot;
    const focused = element.contains(activeElement) && activeElement.dataset.trending;
    const scrolled = element.querySelector('.title-lists')?.scrollTop;
    element.innerHTML = html;
    if (focused) element.querySelector(`[data-trending="${focused}"]`)?.focus({ preventScroll: true });
    if (scrolled) element.querySelector('.title-lists')?.scrollTo(0, scrolled);
    dropBrokenImages(element);
  }

  #pageHtml() {
    const { title, topToday, movies, shows } = this.#text;
    return `<header>
        <h2>${title}<small>${topToday}</small></h2>
        <button class="week-close" data-trending="close" aria-label="${this.text.panel.close}">${icon('close')}</button>
      </header>
      ${
        this.titles
          ? `<div class="title-lists">${this.#listHtml(movies, this.titles.movies)}${this.#listHtml(shows, this.titles.shows)}</div>`
          : `<p class="empty">${this.error ? this.#explain(this.error) : this.text.details.loading}</p>`
      }
      ${this.#linkHtml}`;
  }

  /** Leaves the dashboard: the tablet's browser opens Seerr itself. */
  get #linkHtml() {
    const { seerr_url: url } = this.config;
    if (!url) return '';
    return `<a class="see-all" href="${escapeHtml(url)}" target="_blank" rel="noopener">${this.#text.seeAll}${icon('external')}</a>`;
  }

  #listHtml(name, titles) {
    const items = titles.map(
      (title, i) => `<li><button data-trending="ask:${title.type}:${title.id}">
        <i class="rank">${i + 1}</i>${posterHtml(title)}
        <span><b>${escapeHtml(title.title)}</b>${this.#factsOf(title)
          .map((fact) => `<small>${fact}</small>`)
          .join('')}${this.#statusHtml(title)}</span>
      </button></li>`,
    );
    return `<section><h3>${name}</h3><ul>${items.join('')}</ul></section>`;
  }

  #factsOf({ type, year, seasons, rating }) {
    const text = this.#text;
    const when = type === 'tv' && seasons?.length ? text.seasons(seasons.length) : escapeHtml(year);
    return [when, rating ? text.rated(this.card.format.number(rating, 1)) : ''].filter(Boolean);
  }

  #statusHtml({ status }) {
    return status ? `<em class="title-status is-${status}">${this.#text.status[status]}</em>` : '';
  }

  #questionHtml(title) {
    return `<div class="question" role="dialog" aria-modal="true" aria-label="${escapeHtml(title.title)}" tabindex="-1">
        ${posterHtml(title)}<div></div>
      </div>`;
  }

  #answerHtml({ title, seasons, busy, error }) {
    const label = this.#requestLabel(title, seasons);
    const canRequest = !busy && (!title.seasons || seasons.size > 0);
    return `<h2>${escapeHtml(title.title)}</h2>
      <small>${this.#factsOf(title).join(' · ')}</small>
      ${this.#statusHtml(title)}
      <p>${escapeHtml(title.overview)}</p>
      ${this.#seasonsHtml(title, seasons)}
      ${error ? `<p class="question-error" role="alert">${escapeHtml(error)}</p>` : ''}
      <div class="question-buttons">
        ${label ? `<button class="is-main" data-trending="request"${canRequest ? '' : ' disabled'}>${label}</button>` : ''}
        <button data-trending="cancel">${label ? this.#text.cancel : this.text.panel.close}</button>
      </div>`;
  }

  /** Buttons to choose seasons. Those that are there or requested only show it. */
  #seasonsHtml(title, chosen) {
    const open = openSeasons(title);
    if (!open.length || title.seasons.length < 2) return '';
    const text = this.#text;
    const buttons = title.seasons.map(({ number, status }) => {
      const label = `${text.season(number)}${status ? `, ${text.status[status]}` : ''}`;
      return `<button class="${status ? `is-${status}` : ''}" data-trending="season:${number}" aria-label="${label}"
        aria-pressed="${chosen.has(number)}"${status ? ' disabled' : ''}>${number}</button>`;
    });
    const all = `<button class="is-wide" data-trending="seasons" aria-pressed="${chosen.size === open.length}">${text.all}</button>`;
    const legend = ['available', 'partial', 'requested']
      .filter((status) => title.seasons.some((season) => season.status === status))
      .map((status) => `<small class="is-${status}">${text.status[status]}</small>`);
    return `<h4>${text.chooseSeasons}</h4>
      <div class="season-buttons">${open.length > 1 ? all : ''}${buttons.join('')}</div>
      ${legend.length ? `<div class="season-legend">${legend.join('')}</div>` : ''}`;
  }

  /** Empty if there is nothing left to request. */
  #requestLabel(title, chosen) {
    const text = this.#text;
    if (title.type === 'movie') return !title.status || title.status === 'partial' ? text.requestMovie : '';
    if (!title.seasons) return title.status && title.status !== 'partial' ? '' : text.requestShow;
    if (!openSeasons(title).length) return '';
    return title.seasons.length === 1 ? text.requestShow : text.requestSeasons([...chosen]);
  }
}

/** The name stands behind the picture, for posters that are missing or do not load. */
const posterHtml = ({ title, poster }) =>
  `<span class="poster"><span>${escapeHtml(title)}</span>${poster ? `<img alt="" src="${escapeHtml(poster)}">` : ''}</span>`;

export function dropBrokenImages(element) {
  for (const image of element.querySelectorAll('img')) image.onerror = () => image.remove();
}

function loadImage(url) {
  const image = new Image();
  image.src = url;
  return image.decode();
}
