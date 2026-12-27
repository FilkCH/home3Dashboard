import { escapeHtml, icon } from '../../core/html.js';
import { clamp } from '../../core/math.js';
import { daysAgo, lastDays, resample, roundTicks, summarize } from '../../core/series.js';
import { axisLabels, lineChart } from './chart.js';

const DAYS = 7;
/** One value for each hour. */
const STEPS = DAYS * 24;
/** Leaves room for the number above the bar, in percent. */
const TALLEST_BAR = 90;

/**
 * The larger view with seven days, on top of the cards. A card describes its content as sections:
 *   { type: 'line', label, unit, digits, color, points, limit?, scale? }  curve
 *   { type: 'bars', label, bars: [{ day, hours }] }                       one bar for each day
 *   { type: 'list', day, items }                                          entries of one day
 */
export class Week {
  /** @param {import('./details.js').Details} details */
  constructor(details) {
    this.details = details;
    this.card = details.card;
    /** what is shown, null = closed */
    this.content = null;
  }

  get #text() {
    return this.card.text.details;
  }

  get element() {
    return this.details.element.querySelector('.week');
  }

  async open(content) {
    this.content = content;
    const { element } = this;
    element.innerHTML = `<header>
        <h2>${escapeHtml(content.title)}<small>${this.#text.sevenDays}</small></h2>
        <button class="week-close" data-close-week aria-label="${this.card.text.panel.close}">${icon('close')}</button>
      </header>
      <div class="week-content"><p class="empty">${this.#text.loading}</p></div>`;
    element.hidden = false;
    let sections = [];
    try {
      sections = await content.load(daysAgo(new Date(), DAYS));
    } catch (error) {
      console.warn('wohnung-3d: history', error);
    }
    // closed or changed while waiting
    if (this.content === content) this.#show(element.querySelector('.week-content'), sections);
  }

  close() {
    if (!this.content) return;
    this.content = null;
    this.element.hidden = true;
    this.details.focus();
  }

  #show(container, sections) {
    const end = Date.now();
    const parts = sections.map((section, i) => this.#sectionHtml(section, i, end));
    container.innerHTML = parts.join('') || `<p class="empty">${this.#text.noHistory}</p>`;
    container.classList.toggle('is-list', sections[0]?.type === 'list');
    container.querySelectorAll('.plot').forEach((plot) => {
      this.#followFinger(plot, sections[plot.dataset.section], end);
    });
  }

  #sectionHtml(section, index, end) {
    const { type, label } = section;
    if (type === 'list')
      return `<section><h3>${this.card.format.date(new Date(section.day))}</h3><ul class="plays">${section.items.join('')}</ul></section>`;
    const html = type === 'bars' ? this.#barsHtml(section) : this.#lineHtml(section, index, end);
    return html || `<section><h3>${label}</h3><p class="empty">${this.#text.noHistory}</p></section>`;
  }

  #lineHtml(section, index, end) {
    const { label, unit, digits, color, limit, scale } = section;
    section.values = resample(section.points, daysAgo(end, DAYS), end, STEPS);
    const range = summarize(section.values);
    if (!range) return '';
    const margin = (range.high - range.low) * 0.1 || 1;
    const { low, high } = scale ? scale(range) : { low: range.low - margin, high: range.high + margin };
    const number = (value) => this.card.format.number(value, digits) + unit;
    const { lowest, highest, average } = this.#text;
    const ticks = roundTicks(low, high).map(
      (tick) =>
        `<i class="tick" style="bottom:${((tick - low) / (high - low)) * 100}%"><small>${this.card.format.number(tick, tick % 1 ? 1 : 0)}</small></i>`,
    );
    return `<section>
      <h3>${label}<small>${lowest} ${number(range.low)}, ${highest} ${number(range.high)}, ${average} ${number(range.average)}</small></h3>
      <div class="plot" data-section="${index}">
        ${ticks.join('')}
        ${lineChart(section.values, { low, high, limit, color })}
        <i class="crosshair" hidden></i><output hidden></output>
      </div>
      ${this.#dayLabels(end)}
    </section>`;
  }

  /** Names each day at its midnight. */
  #dayLabels(end) {
    const start = daysAgo(end, DAYS);
    const labels = lastDays(new Date(end), DAYS)
      .map(({ from }) => ({
        at: (from - start) / (end - start),
        text: this.card.format.weekday(new Date(from)),
      }))
      .filter(({ at }) => at >= 0 && at < 0.98);
    return axisLabels(labels);
  }

  #barsHtml({ label, bars }) {
    if (!bars.length) return '';
    const { format } = this.card;
    const longest = Math.max(1, ...bars.map(({ hours }) => hours));
    const columns = bars.map(
      ({
        day,
        hours,
      }) => `<li><span class="column"><b>${format.number(hours, 1)} h</b><i style="height:${(hours / longest) * TALLEST_BAR}%"></i></span>
        <small>${format.weekday(new Date(day))}</small></li>`,
    );
    return `<section><h3>${label}</h3><ul class="columns">${columns.join('')}</ul></section>`;
  }

  /** Shows the value below the finger or mouse. */
  #followFinger(plot, { values, unit, digits }, end) {
    const line = plot.querySelector('.crosshair');
    const output = plot.querySelector('output');
    const start = daysAgo(end, DAYS);
    const show = (event) => {
      const box = plot.getBoundingClientRect();
      const share = clamp((event.clientX - box.left) / box.width, 0, 1);
      const i = Math.round(share * (values.length - 1));
      const { format } = this.card;
      const time = new Date(start + ((i + 0.5) / values.length) * (end - start));
      const value = values[i] === null ? '–' : format.number(values[i], digits) + unit;
      output.textContent = `${format.weekday(time)} ${format.time(time)}  ${value}`;
      line.style.left = output.style.left = `${share * 100}%`;
      output.classList.toggle('is-left', share > 0.5);
      line.hidden = output.hidden = false;
    };
    plot.onpointerdown = plot.onpointermove = show;
    plot.onpointerleave = plot.onpointercancel = () => (line.hidden = output.hidden = true);
  }
}
