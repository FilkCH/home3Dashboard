import { detailsOf } from '../../config.js';
import { Feature } from '../../core/feature.js';
import { readLocal, writeLocal } from '../../core/local-store.js';

const MUTE_KEY = 'wohnung3d_mute';
const MINUTE = 60000;
const DEFAULT_INTERVAL = 5;
/** These alarm at once. Others must last a minute, so load peaks and restarts do not count. */
const IMMEDIATE = ['storage'];

/** Blinks red and beeps while the server has a problem. */
export class Alarm extends Feature {
  constructor(card) {
    super(card);
    /** @type {{ kind: string, since: number } | null} */
    this.problem = null;
    this.lastBeepAt = 0;
    /** problem whose sound the user switched off */
    this.mutedKind = readLocal(MUTE_KEY) || '';
  }

  tick() {
    const corner = this.$('.corner');
    const { ringing, muted } = this;
    corner.classList.toggle('alarm', ringing);
    corner.classList.toggle('is-muted', muted);
    corner.querySelector('[data-mute]')?.setAttribute('aria-pressed', muted);
    if (!ringing || muted) return;

    const { beep_minutes: interval = DEFAULT_INTERVAL, beep_night: beepAtNight } = detailsOf(
      this.config.server,
    );
    if (!(+interval > 0) || (this.card.night.isNightTime && !beepAtNight)) return;
    if (Date.now() - this.lastBeepAt >= interval * MINUTE && this.beep()) this.lastBeepAt = Date.now();
  }

  /** @param {string} kind what is wrong, empty = everything is fine */
  report(kind) {
    if ((this.problem?.kind || '') !== kind) {
      this.problem = kind ? { kind, since: Date.now() } : null;
      this.lastBeepAt = 0;
      if (!kind) this.#mute('');
    }
    this.tick();
  }

  get ringing() {
    if (!this.problem) return false;
    return IMMEDIATE.includes(this.problem.kind) || Date.now() - this.problem.since >= MINUTE;
  }

  get muted() {
    return this.ringing && this.mutedKind === this.problem.kind;
  }

  toggleMute() {
    const kind = this.problem?.kind || '';
    this.#mute(this.mutedKind === kind ? '' : kind);
    this.tick();
  }

  #mute(kind) {
    this.mutedKind = kind;
    writeLocal(MUTE_KEY, kind || null);
  }

  /** Browsers only allow sound after the page was touched, so this runs on every touch. */
  unlockAudio() {
    try {
      this.audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (this.audio.state !== 'running')
        this.audio
          .resume()
          .then(() => this.tick())
          .catch(() => {});
    } catch {
      // no sound on this device
    }
  }

  /** @returns {boolean} false while the browser does not allow sound yet */
  beep() {
    const { audio } = this;
    if (audio?.state !== 'running') {
      this.unlockAudio();
      return false;
    }
    const start = audio.currentTime;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.3, start + 0.01);
    volume.gain.setValueAtTime(0.3, start + 0.16);
    volume.gain.linearRampToValueAtTime(0, start + 0.2);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.22);
    return true;
  }
}
