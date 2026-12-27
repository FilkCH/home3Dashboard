import { REST_POSE } from '../../engine/models/cat.js';

const pose = (changes) => ({ ...REST_POSE, ...changes });

/** What the numbers mean: see REST_POSE in src/engine/models/cat.js */
export const POSES = {
  stand: pose({}),
  walk: pose({ neck: 0.6, tail: 0.5, tailCurl: 0.8 }),
  run: pose({ hip: 0.175, chest: 0.165, neck: 0.3, tail: 0.25, tailCurl: 0.1 }),
  crouch: pose({ hip: 0.14, chest: 0.09, neck: 0.15, tail: -0.1, tailCurl: 0.5, reach: 0.02 }),
  sit: pose({ hip: 0.085, chest: 0.215, neck: 0.95, tail: -0.5, tailCurl: 0.6, tailWrap: 1.6 }),
  loaf: pose({ hip: 0.085, chest: 0.09, neck: 0.75, tail: -0.4, tailCurl: 0.4, tailWrap: 2.2 }),
  /** the same with eyes closed */
  doze: pose({ hip: 0.08, chest: 0.08, neck: 0.4, headPitch: -0.25, tail: -0.4, tailCurl: 0.4, tailWrap: 2.2, eyes: 0 }),
  curl: pose({ hip: 0.075, chest: 0.07, bend: 2.7, neck: -0.35, headPitch: -0.2, tail: -0.5, tailCurl: 0.5, tailWrap: -2.6, eyes: 0 }),
  sprawl: pose({ hip: 0.072, chest: 0.072, bend: 0.5, roll: 1.4, neck: 0.1, tail: 0, tailCurl: 0.1, tailWrap: 0.5, eyes: 0 }),
  onBack: pose({ hip: 0.08, chest: 0.08, bend: 0.35, roll: 2.9, neck: -0.1, tail: 0, tailCurl: 0, tailWrap: 0.8 }),
  eat: pose({ hip: 0.18, chest: 0.12, neck: -0.55, headPitch: -0.75, tail: -0.1, tailCurl: 0.5 }),
  stretch: pose({ hip: 0.21, chest: 0.075, neck: 0.5, headPitch: 0.2, reach: 0.09, tail: 1.1, tailCurl: 0.7 }),
  groom: pose({ hip: 0.085, chest: 0.2, neck: 0.3, headPitch: -0.6, headYaw: 0.5, paw: 1, tail: -0.5, tailCurl: 0.6, tailWrap: 1.6 }),
  arch: pose({ hip: 0.22, chest: 0.22, arch: 0.075, neck: 0.4, tail: 1.4, tailCurl: 0.2, puff: 2.1 }),
  leap: pose({ hip: 0.17, chest: 0.21, neck: 0.5, tail: 0.2, tailCurl: 0.3, air: 1 }),
  box: pose({ hip: 0.1, chest: 0.27, neck: 0.8, paw: 1, tail: 0, tailCurl: 0.4 }),
}; // prettier-ignore
