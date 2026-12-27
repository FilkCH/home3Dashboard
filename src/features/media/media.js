import { Feature } from '../../core/feature.js';
import { escapeHtml, icon } from '../../core/html.js';
import { entitiesOfDomain, registryChanged } from '../../ha/entities.js';
import { CAN, pictureUrl, trackOf } from '../../ha/media-player.js';

/** States worth showing, most important first. */
const ACTIVE_STATES = ['playing', 'buffering', 'paused'];

/** What is playing, with previous, play or pause, and next. */
export class Media extends Feature {
  constructor(card) {
    super(card);
    /** player the user switched to */
    this.selected = null;
    /** element -> what it shows */
    this.lastHtml = new WeakMap();
  }

  init() {
    this.$('.media').onclick = (event) => {
      const action = event.target.closest('button')?.dataset.media;
      if (action) this.run(action);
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

  /** The player to show, undefined when nothing is playing. */
  get player() {
    const { players } = this;
    if (!players.includes(this.selected)) this.selected = null;
    return this.selected || players[0];
  }

  /** @param {'previous' | 'play-pause' | 'next' | 'next-player'} action */
  run(action) {
    const { players, player } = this;
    if (!player) return;
    if (action === 'next-player') {
      this.selected = players[(players.indexOf(player) + 1) % players.length];
      this.render();
      return;
    }
    this.selected = player;
    const { service, entity } = this.#commands(player)[action];
    if (entity) this.hass.callService('media_player', service, { entity_id: entity });
  }

  /** What each button does. Without an entity it is disabled. */
  #commands(player) {
    const command = (service, feature) => ({ service, entity: this.card.tv.controllerOf(player, feature) });
    const pause = command('media_pause', CAN.PAUSE);
    return {
      previous: command('media_previous_track', CAN.PREVIOUS),
      next: command('media_next_track', CAN.NEXT),
      'play-pause':
        this.hass.states[player].state === 'paused'
          ? command('media_play', CAN.PLAY)
          : pause.entity
            ? pause
            : command('media_stop', CAN.STOP),
    };
  }

  render() {
    const element = this.$('.media');
    const { player } = this;
    const wasHidden = element.hidden;
    element.hidden = !player || this.card.arrange.active;
    if (player) this.renderPlayer(element);
    if (wasHidden !== element.hidden) this.card.viewport.resize();
  }

  /** Shows the player inside an element, on both pages the same way. */
  renderPlayer(element) {
    const { players, player } = this;
    const { media: text } = this.text;
    const { state, attributes } = this.hass.states[player];
    const commands = this.#commands(player);
    const playing = state !== 'paused';
    const name = escapeHtml(attributes.friendly_name || player);
    const track = trackOf(this.hass.states[player]);
    const title = escapeHtml(track.title) || name;
    const subtitle = escapeHtml(track.subtitle);
    const cover = escapeHtml(pictureUrl(this.hass, attributes.entity_picture) || '');

    let device = '';
    if (players.length > 1)
      device = `<button class="player-switch" data-media="next-player" aria-label="${text.nextPlayer}: ${name}">
          <em>${name}</em><i>${players.indexOf(player) + 1}/${players.length}</i>
        </button>`;
    else if (title !== name) device = `<span>${name}</span>`;

    const button = (action, iconName, label) =>
      `<button data-media="${action}" aria-label="${label}"${commands[action].entity ? '' : ' disabled'}>${icon(iconName)}</button>`;
    const html = `
      <div class="track">
        ${cover ? `<img alt="" src="${cover}">` : ''}
        <div><b>${title}</b>${subtitle ? `<span>${subtitle}</span>` : ''}${device}</div>
      </div>
      <div class="media-buttons">
        ${button('previous', 'previous', text.previous)}
        ${playing ? button('play-pause', 'pause', text.pause) : button('play-pause', 'play', text.play)}
        ${button('next', 'next', text.next)}
      </div>`;
    if (this.lastHtml.get(element) === html) return;
    this.lastHtml.set(element, html);
    const { activeElement } = this.card.shadowRoot;
    const focused = element.contains(activeElement) && activeElement.dataset.media;
    element.innerHTML = html;
    if (focused) element.querySelector(`[data-media="${focused}"]`)?.focus();
    const image = element.querySelector('img');
    if (image) image.onerror = () => image.remove();
  }
}
