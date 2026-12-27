/**
 * Charts as HTML text. The drawing stretches with its box, while lines keep their width;
 * dots and texts are HTML on top, so that they do not get distorted.
 */

const percent = (share) => `${(share * 100).toFixed(2)}%`;

/** Line through all values, interrupted where one is missing. x and y from 0 to 100. */
function pathOf(values, toY) {
  let pen = 'M';
  const steps = Math.max(1, values.length - 1);
  return values
    .map((value, i) => {
      if (value === null) {
        pen = 'M';
        return '';
      }
      const point = `${pen}${((i / steps) * 100).toFixed(2)} ${toY(value).toFixed(2)}`;
      pen = 'L';
      return point;
    })
    .join('');
}

/** Coloured area below each uninterrupted part of the line. */
function areaOf(values, toY) {
  const steps = Math.max(1, values.length - 1);
  const x = (i) => ((i / steps) * 100).toFixed(2);
  let area = '';
  for (let i = 0; i < values.length; i++) {
    if (values[i] === null) continue;
    const from = i;
    while (i + 1 < values.length && values[i + 1] !== null) i++;
    const line = values.slice(from, i + 1).map((v, n) => `L${x(from + n)} ${toY(v).toFixed(2)}`);
    area += `M${x(from)} 100${line.join('')}L${x(i)} 100Z`;
  }
  return area;
}

/**
 * @param {(number | null)[]} values equally far apart
 * @param {object} options
 * @param {number} options.low value at the lower edge
 * @param {number} options.high value at the upper edge
 * @param {'warm' | 'cool'} options.color
 * @param {number} [options.limit] dashed line at this value
 * @param {boolean} [options.dot] marks the last value
 */
export function lineChart(values, { low, high, color, limit, dot = true }) {
  const toY = (value) => 100 - ((value - low) / (high - low || 1)) * 100;
  const last = values.at(-1);
  return `<span class="line-chart is-${color}" aria-hidden="true">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
      <path class="chart-area" d="${areaOf(values, toY)}"/>
      ${limit === undefined ? '' : `<path class="chart-limit" d="M0 ${toY(limit).toFixed(2)}H100"/>`}
      <path class="chart-line" d="${pathOf(values, toY)}"/>
    </svg>
    ${dot && last != null ? `<i class="chart-dot" style="top:${toY(last).toFixed(2)}%"></i>` : ''}
  </span>`;
}

/** @param {{ at: number, text: string }[]} labels at = position from 0 to 1 */
export const axisLabels = (labels) =>
  `<span class="chart-axis">${labels
    .map(({ at, text }) => {
      const edge = at < 0.04 ? 'is-first' : at > 0.96 ? 'is-last' : '';
      return `<small class="${edge}" style="left:${percent(at)}">${text}</small>`;
    })
    .join('')}</span>`;
