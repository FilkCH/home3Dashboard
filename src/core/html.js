const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/** Use for every name that comes from Home Assistant before putting it into HTML. */
export const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ENTITIES[c]);

const ICONS = {
  off: 'M12 3v8M7 6.2a8 8 0 1 0 10 0',
  view: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  arrange: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  air: 'M3 8.5h10.5a2.75 2.75 0 1 0-2.6-3.6M3 12.5h15a2.75 2.75 0 1 1-2.6 3.6M3 16.5h7.5a2.25 2.25 0 1 1-2.1 3',
  left: 'M14.5 5.5L8 12l6.5 6.5',
  close: 'M6 6l12 12M18 6L6 18',
  undo: 'M8.5 5L4 9.5 8.5 14M4 9.5h10a5.5 5.5 0 0 1 0 11h-4',
  previous: 'M18 6l-8 6 8 6zM7 6v12',
  next: 'M6 6l8 6-8 6zM17 6v12',
  trending: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8.5 5v14M15.5 5v14',
  volume: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11',
  quieter: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 12h6',
  louder: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 12h6M18.5 9v6',
  shield: 'M12 3l7 2.6v5.6c0 4.4-2.9 7.8-7 9.6-4.1-1.8-7-5.2-7-9.6V5.6z',
};

export const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
