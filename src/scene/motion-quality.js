/** Share of the full resolution per level. */
const LEVELS = [1, 0.8, 0.65, 0.5];
/** Slower than 40 pictures per second looks jerky. */
const SLOW_FRAME = 25;
const FRAMES_TO_JUDGE = 8;
/** Right after a change the graphics chip needs a moment. */
const FRAMES_TO_IGNORE = 2;
/** Longer gaps mean that nothing was moving. */
const PAUSE = 1000;
const RETRY_TIME = 60000;

/**
 * Finds the resolution at which the view turns smoothly on this device.
 * Fast devices always keep the full one.
 */
export class MotionQuality {
  constructor() {
    this.level = 0;
    this.changedAt = -Infinity;
    this.lastFrameAt = -Infinity;
    this.intervals = [];
  }

  /** @param {number} now time of this frame in ms @returns {number} share of the full resolution */
  nextFrame(now) {
    const interval = now - this.lastFrameAt;
    this.lastFrameAt = now;
    if (interval > PAUSE) this.#beginMovement(now);
    else this.#judge(interval, now);
    return LEVELS[this.level];
  }

  /** The slow moment may have had another reason, so carefully try a sharper picture again. */
  #beginMovement(now) {
    this.intervals = [];
    if (this.level && now - this.changedAt > RETRY_TIME) this.#changeLevel(-1, now);
  }

  #judge(interval, now) {
    this.intervals.push(interval);
    if (this.intervals.length < FRAMES_TO_IGNORE + FRAMES_TO_JUDGE) return;
    const judged = this.intervals.slice(FRAMES_TO_IGNORE);
    // the middle one, so that a finger pausing for a moment does not count
    const typical = judged.sort((a, b) => a - b)[FRAMES_TO_JUDGE / 2];
    if (typical > SLOW_FRAME && this.level < LEVELS.length - 1) this.#changeLevel(1, now);
    else this.intervals.splice(FRAMES_TO_IGNORE, 1);
  }

  #changeLevel(step, now) {
    this.level += step;
    this.changedAt = now;
    this.intervals = [];
  }
}
