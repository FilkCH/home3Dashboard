import { escapeHtml } from '../../../core/html.js';
import { lastDays } from '../../../core/series.js';
import { entitiesOfDomain } from '../../../ha/entities.js';
import { fetchHistory } from '../../../ha/history.js';
import { DetailCard } from './card.js';
import { findPlays } from '../plays.js';

const VISIBLE = 4;

/** What is playing, with buttons, and what ran before. */
export class MediaCard extends DetailCard {
  name = 'media';
  plays = null;

  /** All players, also those that are off now. */
  get players() {
    const { states, entities } = this.hass;
    return (this.card.config.media_players || entitiesOfDomain(this.hass, 'media_player')).filter(
      (entity) => states[entity] && !entities?.[entity]?.hidden,
    );
  }

  async #fetchPlays(start) {
    return findPlays(await fetchHistory(this.hass, this.players, start, { attributes: true }), Date.now());
  }

  async load() {
    this.plays = await this.#fetchPlays(lastDays(new Date(), 1)[0].from);
  }

  render() {
    const { players, plays, text } = this;
    if (!players.length) return '';
    const list = plays?.slice(0, VISIBLE).map((play) => this.#playHtml(play));
    return `${this.header(text.media, this.card.trending.buttonHtml + this.weekButton())}
      <div class="now-playing"></div>
      ${this.card.media.player ? '' : `<p class="empty">${text.nothingPlaying}</p>`}
      <h4>${text.today}</h4>
      ${list?.length ? `<ul class="plays">${list.join('')}</ul>` : `<p class="empty">${plays ? text.nothingYet : text.loading}</p>`}`;
  }

  /** The same buttons as on the 3D view. */
  rendered(element) {
    const player = element.querySelector('.now-playing');
    if (player && this.card.media.player) this.card.media.renderPlayer(player);
  }

  #playHtml({ player, from, played, titles, subtitles, music }) {
    const { text, format } = this;
    const mixed = music && titles.length > 1;
    const title = mixed ? (subtitles.length === 1 ? subtitles[0] : text.music) : titles[0];
    const detail = mixed ? text.tracks(titles.length) : subtitles[0];
    const name = this.hass.states[player]?.attributes.friendly_name || player;
    const minutes = Math.round(played / 60000);
    return `<li><time datetime="${new Date(from).toISOString()}">${format.time(new Date(from))}</time>
      <span><b>${escapeHtml(title)}</b><small>${[detail, name].filter(Boolean).map(escapeHtml).join(', ')}</small></span>
      <span class="value">${text.duration(Math.floor(minutes / 60), minutes % 60)}</span></li>`;
  }

  week() {
    return {
      title: this.text.media,
      load: async () => {
        const days = lastDays(new Date(), 7);
        const plays = await this.#fetchPlays(days[0].from);
        return days.reverse().flatMap(({ from, to }) => {
          const items = plays.filter((play) => play.from >= from && play.from < to);
          return items.length
            ? [{ type: 'list', day: from, items: items.map((play) => this.#playHtml(play)) }]
            : [];
        });
      },
    };
  }
}
