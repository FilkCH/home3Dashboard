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

    const { minutesBetweenBeeps: minutes } = this;
    const quietNow = this.card.night.isNightTime && !detailsOf(this.config.server).beep_night;
    if (!minutes || quietNow) return;
    if (Date.now() - this.lastBeepAt >= minutes * MINUTE && this.beep()) this.lastBeepAt = Date.now();
  }

  /** 0 = never */
  get minutesBetweenBeeps() {
    if (this.config.server === false) return 0;
    const minutes = +(detailsOf(this.config.server).beep_minutes ?? DEFAULT_INTERVAL);
    return minutes > 0 ? minutes : 0;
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

  /**
   * Browsers only allow sound after the page was touched, so this runs on every touch until it worked.
   * The sound system costs power while it runs, so it rests between the beeps.
   */
  unlockAudio() {
    if (this.unlocked || !this.minutesBetweenBeeps) return;
    try {
      this.audio ||= new (window.AudioContext || window.webkitAudioContext)();
      this.audio
        .resume()
        .then(() => {
          if (this.unlocked) return;
          this.unlocked = true;
          this.tick();
          if (!this.beeping) this.audio.suspend();
        })
        .catch(() => {});
    } catch {
      // no sound on this device
    }
  }

  /** @returns {boolean} false while the browser does not allow sound yet */
  beep() {
    if (!this.unlocked) {
      this.unlockAudio();
      return false;
    }
    this.beeping = true;
    this.audio
      .resume()
      .then(() => this.#playTone())
      .catch(() => {
        // the next touch or alarm tries again
        this.beeping = false;
        this.unlocked = false;
      });
    return true;
  }

  #playTone() {
    const { audio } = this;
    const start = audio.currentTime;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.3, start + 0.01);
    volume.gain.setValueAtTime(0.3, start + 0.16);
    volume.gain.linearRampToValueAtTime(0, start + 0.2);
    tone.connect(volume).connect(audio.destination);
    tone.onended = () => {
      this.beeping = false;
      audio.suspend();
    };
    tone.start(start);
    tone.stop(start + 0.22);
  }
}
