import { Feature } from '../../core/feature.js';
import { escapeHtml, icon } from '../../core/html.js';
import { entitiesOfDomain, registryChanged } from '../../ha/entities.js';

/** Home Assistant's feature flags. */
const CAN = { PAUSE: 1, PREVIOUS: 16, NEXT: 32, STOP: 4096, PLAY: 16384 };
/** States worth showing, most important first. */
const ACTIVE_STATES = ['playing', 'buffering', 'paused'];

/** What is playing, with previous, play or pause, and next. */
export class Media extends Feature {
  constructor(card) {
    super(card);
    /** player the user switched to */
    this.selected = null;
  }

  init() {
    this.$('.media').onclick = (event) => {
      const action = event.target.closest('button')?.dataset.media;
      if (action) this.#run(action);
    };
    this.render();
  }

  update(previous) {
    const players = entitiesOfDomain(this.hass, 'media_player');
    if (registryChanged(previous, this.hass) || players.some((p) => this.changed(p, previous))) this.render();
  }

  /** Active players, the most relevant first. */
  get players() {
    const { states, entities } = this.hass;
    const rank = (entity) => ACTIVE_STATES.indexOf(states[entity].state);
    const changedAt = (entity) => new Date(states[entity].last_changed || 0);
    return (this.config.media_players || entitiesOfDomain(this.hass, 'media_player'))
      .filter((entity) => states[entity] && rank(entity) >= 0 && !entities?.[entity]?.hidden)
      .sort((a, b) => rank(a) - rank(b) || changedAt(b) - changedAt(a));
  }

  #run(action) {
    const { players } = this;
    const player = this.selected || players[0];
    if (!player) return;
    if (action === 'next-player') {
      this.selected = players[(players.indexOf(player) + 1) % players.length];
      this.render();
      return;
    }
    this.selected = player;
    const { state, attributes } = this.hass.states[player];
    const canPause = attributes.supported_features & CAN.PAUSE;
    const service = {
      previous: 'media_previous_track',
      next: 'media_next_track',
      'play-pause': state === 'paused' ? 'media_play' : canPause ? 'media_pause' : 'media_stop',
    }[action];
    this.hass.callService('media_player', service, { entity_id: player });
  }

  render() {
    const element = this.$('.media');
    const { players } = this;
    if (!players.includes(this.selected)) this.selected = null;
    const player = this.selected || players[0];
    const wasHidden = element.hidden;
    element.hidden = !player || this.card.arrange.active;
    if (player) this.#renderPlayer(element, player, players);
    if (wasHidden !== element.hidden) this.card.viewport.resize();
  }

  #renderPlayer(element, player, players) {
    const { media: text } = this.text;
    const { state, attributes } = this.hass.states[player];
    const features = attributes.supported_features || 0;
    const playing = state !== 'paused';
    const name = escapeHtml(attributes.friendly_name || player);
    const title = escapeHtml(attributes.media_title || attributes.app_name || attributes.source || name);
    const subtitle = escapeHtml(
      attributes.media_artist ||
        attributes.media_series_title ||
        attributes.media_channel ||
        attributes.media_album_name ||
        '',
    );
    const picture = attributes.entity_picture;
    const pictureUrl = picture && escapeHtml(this.hass.hassUrl ? this.hass.hassUrl(picture) : picture);

    let device = '';
    if (players.length > 1)
      device = `<button class="player-switch" data-media="next-player" aria-label="${text.nextPlayer}: ${name}">
          <em>${name}</em><i>${players.indexOf(player) + 1}/${players.length}</i>
        </button>`;
    else if (title !== name) device = `<span>${name}</span>`;

    const button = (action, iconName, label, enabled) =>
      `<button data-media="${action}" aria-label="${label}"${enabled ? '' : ' disabled'}>${icon(iconName)}</button>`;
    const html = `
      <div class="track">
        ${pictureUrl ? `<img alt="" src="${pictureUrl}">` : ''}
        <div><b>${title}</b>${subtitle ? `<span>${subtitle}</span>` : ''}${device}</div>
      </div>
      <div class="media-buttons">
        ${button('previous', 'previous', text.previous, features & CAN.PREVIOUS)}
        ${
          playing
            ? button('play-pause', 'pause', text.pause, features & (CAN.PAUSE | CAN.STOP))
            : button('play-pause', 'play', text.play, features & CAN.PLAY)
        }
        ${button('next', 'next', text.next, features & CAN.NEXT)}
      </div>`;
    if (this.lastHtml === html) return;
    this.lastHtml = html;
    const focused = this.card.shadowRoot.activeElement?.dataset?.media;
    element.innerHTML = html;
    if (focused) element.querySelector(`[data-media="${focused}"]`)?.focus();
    const image = element.querySelector('img');
    if (image) image.onerror = () => image.remove();
  }
}
