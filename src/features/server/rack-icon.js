const UNITS = [1, 2, 3, 4];
const LEDS = [0, 1, 2, 3, 4];

const led = (unit, i) =>
  `<circle class="led" cx="${3.6 + i * 3.9}" cy="6.5" r="1.65" style="--delay:${(i * 0.37 + unit * 0.21) % 1}"/>`;

const unit = (n) => `
  <g class="unit-${n}" transform="translate(4 ${n * 17 - 12})">
    <rect width="42" height="13" rx="1.5" fill="#22354b"/>
    <path d="M24 4h14M24 6.5h14M24 9h14" stroke="#38506b" stroke-width="1"/>
    ${LEDS.map((i) => led(n, i)).join('')}
  </g>`;

/** Small server rack in the style of the 3D model: top, front and side. */
export const rackIcon = () => `
  <svg class="rack" viewBox="0 0 80 98" aria-hidden="true">
    <path d="M4 15 26 4 76 14 54 26z" fill="#7d93ad"/>
    <g transform="translate(4 15) skewY(12.4)">
      <rect width="50" height="72" fill="#4b627c"/>
      ${UNITS.map(unit).join('')}
    </g>
    <path d="M54 26 76 14V86L54 98z" fill="#33475f"/>
    <path d="M59 36 71 29.5M59 43 71 36.5M59 50 71 43.5" stroke="#46607c" stroke-width="1.6"/>
  </svg>`;
