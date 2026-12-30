import { Feature } from '../../core/feature.js';
import { escapeHtml, icon } from '../../core/html.js';
import { onSlide } from '../../core/slider.js';
import { entitiesOfDomain, registryChanged } from '../../ha/entities.js';
import { dropBrokenImages } from '../trending/trending.js';
import { CAN, pictureUrl, playTime, progressOf, trackOf } from '../../ha/media-player.js';

/** States worth showing, most important first. */
const ACTIVE_STATES = ['playing', 'buffering', 'paused'];
const VOLUME_INTERVAL = 250;
/** After dragging, wait for the player before following its state again. */
const SETTLE_TIME = 1500;

/** What is playing, how far it is, with previous, play or pause, next and volume. */
export class Media extends Feature {
  constructor(card) {
    super(card);
    /** player the user switched to */
    this.selected = null;
    /** element -> what it shows */
    this.lastHtml = new WeakMap();
    /** slider below a finger, or just let go: it does not follow the player */
    this.dragged = null;
  }

  init() {
    this.$('.media').onclick = (event) => {
      const { media, trending } = event.target.closest('button')?.dataset || {};
      if (media) this.run(media);
      else if (trending) this.card.trending.run(trending);
    };
    this.render();
  }

  connect() {
    clearInterval(this.clock);
    // when nobody touches the screen, every tick is enough
    this.clock = setInterval(() => !this.card.idle.active && this.#showProgress(), 1000);
  }

  tick() {
    this.#showProgress();
  }

  disconnect() {
    clearInterval(this.clock);
    clearTimeout(this.volumeTimer);
    clearTimeout(this.settleTimer);
    this.dragged = null;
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

  /** @param {'previous' | 'play-pause' | 'next' | 'next-player' | 'louder' | 'quieter'} action */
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
    if (entity) this.#call(service, entity);
  }

  #call(service, entity, data) {
    this.hass.callService('media_player', service, { entity_id: entity, ...data });
  }

  /** What each button does. Without an entity it is disabled. */
  #commands(player) {
    const command = (service, feature) => ({ service, entity: this.card.tv.controllerOf(player, feature) });
    const volume = this.card.tv.volumeOf(player)?.entity;
    const pause = command('media_pause', CAN.PAUSE);
    return {
      previous: command('media_previous_track', CAN.PREVIOUS),
      next: command('media_next_track', CAN.NEXT),
      seek: command('media_seek', CAN.SEEK),
      louder: { service: 'volume_up', entity: volume },
      quieter: { service: 'volume_down', entity: volume },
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
    const { picksHtml } = this.card.trending;
    element.hidden = !(player || picksHtml) || this.card.arrange.active;
    element.classList.toggle('is-trending', !player);
    if (player) this.renderPlayer(element);
    else this.#show(element, picksHtml);
    if (wasHidden !== element.hidden) this.card.viewport.resize();
  }

  /** Shows the player inside an element, on both pages the same way. */
  renderPlayer(element) {
    if (element.contains(this.dragged)) return; // a new slider would lose the finger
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
      ${this.#progressHtml(player, !!commands.seek.entity)}
      <div class="media-buttons">
        ${button('previous', 'previous', text.previous)}
        ${playing ? button('play-pause', 'pause', text.pause) : button('play-pause', 'play', text.play)}
        ${button('next', 'next', text.next)}
        ${this.#volumeHtml(player, button)}
      </div>`;
    this.#show(element, html);
    this.#showVolume(element);
    this.#showProgress();
  }

  #show(element, html) {
    if (this.lastHtml.get(element) === html) return;
    this.lastHtml.set(element, html);
    const height = element.offsetHeight;
    const { activeElement } = this.card.shadowRoot;
    const focused = element.contains(activeElement) && activeElement.dataset.media;
    element.innerHTML = html;
    if (focused) element.querySelector(`[data-media="${focused}"]`)?.focus();
    dropBrokenImages(element);
    this.#listenToSliders(element);
    if (element.offsetHeight !== height) this.card.viewport.resize();
  }

  /* ---- Progress and volume. Their values are not part of the HTML, because they change all the time. ---- */

  /** Without the right to jump, the slider only shows how far it is. */
  #progressHtml(player, canSeek) {
    if (!progressOf(this.hass.states[player], Date.now())) return '';
    return `<div class="progress">
        <output></output>
        <input type="range" min="0" step="1" data-media="seek" aria-label="${this.text.media.position}"${canSeek ? '' : ' disabled'}>
        <output></output>
      </div>`;
  }

  #volumeHtml(player, button) {
    const { media: text } = this.text;
    const volume = this.card.tv.volumeOf(player);
    if (!volume) return '';
    if (volume.level === null)
      return `<div class="volume">${button('quieter', 'quieter', text.quieter)}${button('louder', 'louder', text.louder)}</div>`;
    return `<label class="volume">${icon('volume')}
        <input type="range" min="0" max="100" data-media="volume" aria-label="${text.volume}">
      </label>`;
  }

  #showProgress() {
    const { player } = this;
    const progress = player && progressOf(this.hass.states[player], Date.now());
    if (!progress) return;
    for (const element of this.card.shadowRoot.querySelectorAll('.progress')) {
      const input = element.querySelector('input');
      if (input === this.dragged) continue;
      input.max = Math.floor(progress.duration);
      input.value = progress.position;
      paintProgress(element);
    }
  }

  #showVolume(element) {
    const input = element.querySelector('[data-media=volume]');
    if (!input || input === this.dragged) return;
    const { level, muted } = this.card.tv.volumeOf(this.player);
    input.value = muted ? 0 : Math.round(level * 100);
    paintSlider(input);
  }

  #listenToSliders(element) {
    const progress = element.querySelector('.progress');
    const seek = progress?.querySelector('input');
    if (seek)
      this.#listenTo(seek, {
        onMove: () => paintProgress(progress),
        onDone: (player) => {
          const { service, entity } = this.#commands(player).seek;
          if (entity) this.#call(service, entity, { seek_position: +seek.value });
        },
      });
    const volume = element.querySelector('[data-media=volume]');
    if (volume)
      this.#listenTo(volume, {
        onMove: (player) => {
          paintSlider(volume);
          this.volumeTimer ||= setTimeout(() => this.#setVolume(player, volume), VOLUME_INTERVAL);
        },
        onDone: (player) => this.#setVolume(player, volume),
      });
  }

  /** The player stays the same until the finger is lifted, also when another one starts. */
  #listenTo(input, { onMove, onDone }) {
    let player = null;
    onSlide(input, {
      onMove: () => {
        clearTimeout(this.settleTimer);
        this.dragged = input;
        player ||= this.player;
        if (player) onMove(player);
      },
      onDone: () => {
        if (player) onDone(player);
        player = null;
        clearTimeout(this.settleTimer);
        this.settleTimer = setTimeout(() => {
          this.dragged = null;
          this.render();
          this.card.details.renderSoon();
        }, SETTLE_TIME);
      },
    });
  }

  #setVolume(player, input) {
    clearTimeout(this.volumeTimer);
    this.volumeTimer = 0;
    const volume = this.hass.states[player] && this.card.tv.volumeOf(player);
    if (!volume) return;
    if (volume.muted && +input.value) this.#call('volume_mute', volume.entity, { is_volume_muted: false });
    this.#call('volume_set', volume.entity, { volume_level: input.value / 100 });
  }
}

function paintSlider(input) {
  const share = (input.value - input.min) / (input.max - input.min || 1);
  input.style.setProperty('--filled', `${share * 100}%`);
}

function paintProgress(element) {
  const input = element.querySelector('input');
  const [position, duration] = element.querySelectorAll('output');
  position.textContent = playTime(+input.value);
  duration.textContent = playTime(+input.max);
  input.setAttribute('aria-valuetext', `${position.textContent} / ${duration.textContent}`);
  paintSlider(input);
}
