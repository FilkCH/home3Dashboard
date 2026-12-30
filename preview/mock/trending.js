/** Invented movies and shows, with drawn posters. */

/** [title, year or seasons, rating, status, background, color, drawing] */
const MOVIES = [
  ['The Last Lighthouse', 2026, '7.8', '', '#0f3b57', '#f2b45a', 'light'],
  ['Paper Moons', 2026, '7.1', 'lib', '#3d2a5c', '#f6d9a8', 'moon'],
  ['North of Winter', 2025, '8.0', '', '#dfe9f0', '#27465f', 'peaks'],
  ['Second Harvest', 2026, '6.9', '', '#c9782f', '#3b1f14', 'field'],
  ['Echo Station', 2026, '7.4', 'req', '#0b0f1d', '#5fd0c5', 'rings'],
  ['Velvet Heist', 2026, '7.0', '', '#7c1430', '#f3c6a5', 'cards'],
  ['A Quiet Orbit', 2025, '7.6', '', '#101a3a', '#e8825a', 'orbit'],
  ['Salt and Copper', 2026, '6.7', '', '#1f6b66', '#e9b07a', 'waves'],
  ['The Clockmaker’s Dog', 2026, '7.9', 'lib', '#e8c55b', '#4a2f1b', 'clock'],
  ['Midnight Tram', 2026, '7.2', '', '#1b1f3b', '#ffd45e', 'tram'],
];
const SHOWS = [
  ['Harbour Street', 3, '8.2', '', '#28536b', '#f0d9b5', 'waves'],
  ['The Ninth Floor', 1, '7.7', 'req', '#2b2140', '#ff9d5c', 'rings'],
  ['Glass Kingdom', 2, '8.4', '', '#0e4a4f', '#d8f3ee', 'peaks'],
  ['Late Checkout', 1, '7.0', '', '#b8443a', '#ffe3c2', 'cards'],
  ['Dust Road', 6, '7.9', 'part', '#a8642e', '#4a230f', 'field'],
  ['Signal Lost', 2, '7.5', '', '#0c1220', '#7fb2ff', 'orbit'],
  ['Little Museum', 1, '7.3', '', '#e6cf9c', '#5a3b22', 'clock'],
  ['Blue Hour', 2, '8.0', 'lib', '#1c2c5e', '#ffcf70', 'moon'],
  ['Line Seven', 1, '6.8', '', '#262a45', '#8fe3c0', 'tram'],
  ['Cape Fog', 5, '7.6', '', '#3c5866', '#ffe08a', 'light'],
];

/** Drawings on 200 x 300, by name */
const DRAWINGS = {
  light: (c) =>
    `<path d="M0 235Q60 215 200 240V300H0Z" fill="#071f30"/><path d="M92 90h16l10 145H82z" fill="#f4ece0"/><path d="M89 130h22l2 28H87z" fill="#c2452f"/><rect x="90" y="72" width="20" height="18" fill="${c}"/><path d="M110 78L200 40V118Z" fill="${c}" opacity=".45"/><path d="M90 78L0 50V108Z" fill="${c}" opacity=".25"/><path d="M87 72L100 58 113 72z" fill="#c2452f"/>`,
  moon: (c) =>
    [60, 95, 130]
      .map(
        (y, i) =>
          `<circle cx="${55 + i * 45}" cy="${y + 20}" r="${22 + i * 8}" fill="${c}" opacity="${0.5 + i * 0.25}"/>`,
      )
      .join('') + `<path d="M0 225l40-25 50 30 45-35 65 40v65H0z" fill="#241539"/>`,
  peaks: (c) =>
    `<path d="M-10 240L70 95 115 170 145 125 215 240V300H-10z" fill="${c}"/><path d="M70 95l22 38-16-7-10 12-12-10z" fill="#fff"/><circle cx="150" cy="70" r="16" fill="#d9583f"/>`,
  field: (c) =>
    `<circle cx="100" cy="130" r="48" fill="#f7d488"/>` +
    [0, 1, 2, 3, 4, 5, 6]
      .map((i) => `<path d="M100 150L${-130 + i * 70} 300h32z" fill="${c}" opacity=".85"/>`)
      .join(''),
  rings: (c) =>
    [20, 42, 64, 86]
      .map(
        (r) =>
          `<circle cx="100" cy="130" r="${r}" fill="none" stroke="${c}" stroke-width="3" opacity="${1.1 - r / 100}"/>`,
      )
      .join('') + `<circle cx="100" cy="130" r="7" fill="${c}"/>`,
  cards: (c) =>
    `<g transform="translate(100 140)">${[-24, 0, 24].map((a) => `<rect x="-30" y="-65" width="60" height="92" rx="6" transform="rotate(${a} 0 60)" fill="${c}" stroke="#7c1430" stroke-width="3"/>`).join('')}<path d="M0-45l15 25L0 5-15-20z" fill="#7c1430"/></g>`,
  orbit: (c) =>
    `<circle cx="100" cy="135" r="38" fill="${c}"/><ellipse cx="100" cy="135" rx="82" ry="22" transform="rotate(-18 100 135)" fill="none" stroke="#dfe6ff" stroke-width="3"/><circle cx="176" cy="104" r="7" fill="#fff"/><circle cx="40" cy="50" r="2" fill="#fff"/><circle cx="150" cy="40" r="2" fill="#fff"/><circle cx="30" cy="205" r="2" fill="#fff"/>`,
  waves: (c) =>
    `<circle cx="140" cy="75" r="26" fill="${c}"/>` +
    [0, 1, 2, 3, 4]
      .map(
        (i) =>
          `<path d="M0 ${140 + i * 28}q25-18 50 0t50 0 50 0 50 0V300H0z" fill="${i % 2 ? '#2c8a83' : '#185650'}"/>`,
      )
      .join(''),
  clock: (c) =>
    `<circle cx="100" cy="125" r="62" fill="${c}"/><circle cx="100" cy="125" r="52" fill="#fff6dc"/><path d="M100 125V88M100 125l26 14" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M60 235q0-26 22-26h26l10-14 6 12q16 2 16 14l-14 4v32h-8v-20H80v20h-8v-22q-12 0-12-0z" fill="${c}"/>`,
  tram: (c) =>
    `<path d="M0 90h200" stroke="#5a628f" stroke-width="2"/><path d="M100 90l-14 24h28z" fill="none" stroke="#5a628f" stroke-width="3"/><rect x="45" y="114" width="110" height="92" rx="14" fill="#c43c3c"/><rect x="57" y="128" width="86" height="38" rx="5" fill="${c}"/><circle cx="66" cy="188" r="6" fill="${c}"/><circle cx="134" cy="188" r="6" fill="${c}"/><path d="M60 215L20 300M140 215L180 300" stroke="#8f97c4" stroke-width="4"/>`,
};

/** Lines of a title */
const wrap = (t) => {
  const w = t.split(' ');
  const l = [''];
  for (const x of w)
    (l.at(-1) + ' ' + x).length > 14 && l.at(-1)
      ? l.push(x)
      : (l[l.length - 1] = (l.at(-1) + ' ' + x).trim());
  return l;
};

function posterOf([title, , , , background, color, drawing]) {
  const lines = wrap(title);
  const texts = lines.map(
    (line, i) => `<text x="14" y="${280 - (lines.length - 1 - i) * 20}">${line}</text>`,
  );
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300">
      <rect width="200" height="300" fill="${background}"/>${DRAWINGS[drawing](color)}
      <rect y="215" width="200" height="85" opacity=".5"/>
      <g fill="#fff" font-family="sans-serif" font-weight="700" font-size="18">${texts.join('')}</g>
    </svg>`,
  )}`;
}

const STATUS = { lib: 'available', req: 'requested', part: 'partial' };

/** A show that is partly there has its first season, and the second one is requested. */
const seasonsOf = (count, status = null) =>
  Array.from({ length: count }, (_, i) => ({
    number: i + 1,
    status: status === 'partial' ? (['available', 'requested'][i] ?? null) : status,
  }));

function titlesOf(list, firstId, isShow) {
  return list.map((entry, i) => ({
    id: firstId + i,
    title: entry[0],
    year: isShow ? '2025' : String(entry[1]),
    rating: +entry[2],
    overview:
      'Somebody finds something that should not be there, tells nobody, and has one week to put it back before the others notice.',
    poster: posterOf(entry),
    status: STATUS[entry[3]] ?? null,
    ...(isShow ? { seasons: seasonsOf(entry[1], STATUS[entry[3]]) } : {}),
  }));
}

/** What the integration in Home Assistant answers. */
export const createTrending = () => ({
  movies: titlesOf(MOVIES, 101, false),
  shows: titlesOf(SHOWS, 201, true),
});
