import { toCss } from '../../core/color.js';
import { Feature } from '../../core/feature.js';
import { mix } from '../../core/math.js';

const WARM_WHITE = [255, 200, 140];

/** Brightness in percent as Home Assistant counts it (0 to 255), at least 1. */
export const toPercent = (brightness) => Math.max(1, Math.round(brightness / 2.55));

/** Reads and switches the lights of whole rooms. */
export class Lights extends Feature {
  init() {
    this.scene.updateColors(true);
    this.render();
  }

  update(previous) {
    const { states } = this.hass;
    const added = Object.keys(previous.states).length !== Object.keys(states).length;
    if (!added && !this.home.watchedEntities.some((entity) => this.changed(entity, previous))) return;
    this.scene.updateColors();
    this.render();
    this.card.roomPanel.refresh();
  }

  /**
   * State of a room. The Hue group decides; without one, the single lamps do.
   * @returns {{ on: boolean, color: number[] | null, percent: number, found: boolean, unavailable: boolean, entities: string[] }}
   */
  stateOf(room) {
    const { states } = this.hass;
    const group = states[room.group];
    const lamps = this.home.lampsIn(room).filter((lamp) => states[lamp.entity]);
    const litLamps = lamps.map((lamp) => states[lamp.entity]).filter((s) => s.state === 'on');
    const groupKnown = group && !['unavailable', 'unknown'].includes(group.state);
    const on = groupKnown ? group.state === 'on' : litLamps.length > 0;

    // average color, bright lamps count more
    let color = [0, 0, 0];
    let weight = 0;
    for (const { attributes } of litLamps) {
      const brightness = attributes.brightness || 128;
      color = color.map((v, i) => v + (attributes.rgb_color || WARM_WHITE)[i] * brightness);
      weight += brightness;
    }
    if (!weight && on) {
      color = group?.attributes.rgb_color || WARM_WHITE;
      weight = 1;
    }

    const brightness = group?.attributes.brightness ?? weight / Math.max(1, litLamps.length);
    return {
      on,
      color: weight ? color.map((v) => v / weight) : null,
      percent: on ? toPercent(brightness) : 0,
      found: !!group || lamps.length > 0,
      unavailable: group?.state === 'unavailable',
      entities: group ? [room.group] : lamps.map((lamp) => lamp.entity),
    };
  }

  render() {
    const { lights: text } = this.text;
    let litRooms = 0;
    for (const room of this.home.rooms) {
      const state = this.stateOf(room);
      const label = this.card.labels.elements[room.id];
      const rocker = label.querySelector('.rocker');
      if (state.on) litRooms++;
      label.classList.toggle('is-on', state.on);
      label.style.setProperty(
        '--lamp-color',
        state.color ? toCss(mix(state.color, [255, 255, 255], 0.12)) : '',
      );
      rocker.setAttribute('aria-checked', state.on);
      rocker.disabled = !state.found || state.unavailable;
      label.querySelector('small').textContent = !state.found
        ? text.notFound
        : state.unavailable
          ? text.unavailable
          : state.on
            ? `${state.percent} %`
            : text.off;
    }
    this.$('.lights-summary').textContent = text.summary(litRooms);
    this.$('[data-tool=off]').disabled = !litRooms;
    this.scene.requestFrame();
  }

  toggle(room) {
    const state = this.stateOf(room);
    if (state.found) this.switch(state.entities, !state.on);
  }

  /** @param {string | string[]} entities */
  switch(entities, on) {
    this.hass.callService('light', on ? 'turn_on' : 'turn_off', { entity_id: entities });
  }

  allOff() {
    this.switch(
      this.home.rooms.map((room) => this.stateOf(room)).flatMap((state) => (state.on ? state.entities : [])),
      false,
    );
  }
}
