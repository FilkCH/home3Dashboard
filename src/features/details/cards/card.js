/**
 * One card of the details page. A card reads its history in load() and shows it in render().
 * Both run only while the page is open.
 */
export class DetailCard {
  /** @param {import('../details.js').Details} details */
  constructor(details) {
    this.details = details;
    this.card = details.card;
  }

  get hass() {
    return this.card.hass;
  }

  get home() {
    return this.card.home;
  }

  get format() {
    return this.card.format;
  }

  get text() {
    return this.card.text.details;
  }

  /** Reads what is needed from Home Assistant's history. */
  async load() {}

  /** @returns {string} HTML, empty = there is nothing to show, the card disappears */
  render() {
    return '';
  }

  /** For parts that are not plain HTML. Runs after every render(). */
  rendered(_element) {}

  /**
   * The larger view with seven days.
   * @param {string} _id what was tapped, from data-week="card:id"
   * @returns {{ title: string, load: () => Promise<object[]> } | null} see week.js
   */
  week(_id) {
    return null;
  }

  weekButton(id = '') {
    return `<button class="week-button" data-week="${this.name}:${id}">${this.text.sevenDays}<i>›</i></button>`;
  }

  header(title, aside = '') {
    return `<header><h3>${title}</h3>${aside}</header>`;
  }
}
