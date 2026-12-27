import {
  BUILT_INS,
  CAT_BOWLS,
  DEFAULT_FURNITURE,
  EXTRA_PLACES,
  FLOORS,
  LAMPS,
  ROOMS,
  SWAPPABLE_ROOMS,
} from '#apartment';
import { boundsOf } from '../engine/polygon.js';
import { FURNITURE_CATALOG } from '../engine/models/furniture.js';

const SEGMENTED_LAMPS = ['tower', 'strip', 'chain'];
/** Item size used for lamps without a length, in metres. */
const SMALL = 0.12;

/** The home as data: rooms, lamps and furniture, and where everything stands. */
export class HomeModel {
  /**
   * @param {object} states Home Assistant states
   * @param {object} config card options
   * @param {'de' | 'en'} language
   */
  constructor(states, config, language) {
    this.language = language;
    this.hasCats = config.cats !== false;
    /**
     * What the user arranged, exactly as it is saved.
     * pos: item id -> [u, v, quarter turns], furn: own furniture list, clim: chosen sensors
     */
    this.layout = { swap: false, pos: {} };
    /** rooms with Hue lights */
    this.rooms = ROOMS.map((room) => ({
      ...room,
      group: `light.${room.slug}_${room.slug}`,
      ...(config.rooms?.[room.id] || {}),
    }));
    /** all rooms, also those without lights */
    this.places = [
      ...this.rooms,
      ...EXTRA_PLACES.map((place) => ({ ...place, name: place.names[language] })),
    ];
    this.lamps = this.#findLamps(states);
    /** all light entities that change the picture */
    this.watchedEntities = [
      ...this.rooms.map((room) => room.group),
      ...this.lamps.flatMap((lamp) => [lamp.entity, ...lamp.segments]),
    ];
    this.loadFurniture();
  }

  #findLamps(states) {
    const lamps = LAMPS.map((lamp) => ({ length: 0, rot: 0, entity: `light.${lamp.id}`, ...lamp }));
    // lamps added to Hue later appear in the middle of their room
    const known = new Set([...lamps.map((l) => l.entity), ...this.rooms.map((r) => r.group)]);
    for (const entity of Object.keys(states)) {
      if (!entity.startsWith('light.') || known.has(entity) || /_segment_\d+$/.test(entity)) continue;
      const room = this.rooms.find((r) => entity.startsWith(`light.${r.slug}_`));
      if (!room) continue;
      const id = entity.slice('light.'.length);
      lamps.push({ id, entity, room: room.id, type: 'bulb', u: 0.5, v: 0.5, length: 0, rot: 0 });
    }
    for (const lamp of lamps)
      lamp.segments = SEGMENTED_LAMPS.includes(lamp.type)
        ? [1, 2, 3, 4, 5].map((i) => `${lamp.entity}_segment_${i}`).filter((e) => states[e])
        : [];
    return lamps;
  }

  /** Without an own list the default furniture applies. */
  loadFurniture() {
    this.furniture = this.#furnitureOf(this.layout);
  }

  #furnitureOf(layout) {
    const list = layout.furn || DEFAULT_FURNITURE;
    // saved arrangements can be older than the cats, and cats need their bowls
    const bowls = this.hasCats && !list.some(({ type }) => type === CAT_BOWLS.type) ? [CAT_BOWLS] : [];
    return [...list, ...bowls]
      .filter((item) => FURNITURE_CATALOG[item.type])
      .map((item) => ({
        rot: 0,
        u: 0.5,
        v: 0.5,
        ...item,
        parts: FURNITURE_CATALOG[item.type].parts,
        screen: FURNITURE_CATALOG[item.type].screen,
        perches: FURNITURE_CATALOG[item.type].perches,
        name: FURNITURE_CATALOG[item.type].names[this.language],
      }));
  }

  /** Copies the furniture into the layout, so that it gets saved. */
  storeFurniture() {
    this.layout.furn = this.furniture.map(savedFurniture);
  }

  /** A complete copy of a layout, always in the same form, so that two copies can be compared. */
  snapshot(layout = this.layout) {
    const furn = this.#furnitureOf(layout).map(savedFurniture);
    return structuredClone({ swap: !!layout.swap, pos: layout.pos || {}, furn, clim: layout.clim || {} });
  }

  /** Puts lamps and furniture of a room back to the defaults. */
  resetRoom(roomId) {
    for (const item of [...this.lamps, ...this.furniture])
      if (item.room === roomId) delete this.layout.pos[item.id];
    this.furniture = this.furniture
      .filter((item) => item.room !== roomId)
      .concat(DEFAULT_FURNITURE.filter((item) => item.room === roomId));
    this.storeFurniture();
    this.loadFurniture();
  }

  place(id) {
    return this.places.find((place) => place.id === id);
  }

  lampsIn(room) {
    return this.lamps.filter((lamp) => lamp.room === room.id);
  }

  /** Outline of a room as [x, z] points. */
  outlineOf(roomId) {
    const [a, b] = SWAPPABLE_ROOMS;
    const source = !this.layout.swap ? roomId : roomId === a ? b : roomId === b ? a : roomId;
    const { floor } = this.place(source);
    return FLOORS.find((area) => area.id === floor).outline;
  }

  /** Where a lamp or piece of furniture stands: [x, z, quarter turns] */
  positionOf(item) {
    const [x0, z0, x1, z1] = boundsOf(this.outlineOf(item.room));
    const [u, v, rotation] = this.layout.pos[item.id] || [item.u, item.v, item.rot];
    return [x0 + u * (x1 - x0), z0 + v * (z1 - z0), rotation];
  }

  /**
   * Moves an item and keeps it inside its room. Positions are stored relative to the room,
   * so swapping rooms keeps the arrangement.
   */
  setPosition(item, x, z, rotation = this.positionOf(item)[2]) {
    const [x0, z0, x1, z1] = boundsOf(this.outlineOf(item.room));
    const cos = Math.abs(Math.cos((rotation * Math.PI) / 2));
    const sin = Math.abs(Math.sin((rotation * Math.PI) / 2));
    const width = item.parts ? item.w : item.length || SMALL;
    const depth = item.parts ? item.d : item.length ? 0 : SMALL;
    const keepInside = (value, min, max, half) =>
      min + half > max - half ? (min + max) / 2 : Math.max(min + half, Math.min(max - half, value));
    const px = keepInside(x, x0, x1, (cos * width + sin * depth) / 2);
    const pz = keepInside(z, z0, z1, (sin * width + cos * depth) / 2);
    this.layout.pos[item.id] = [
      +((px - x0) / (x1 - x0)).toFixed(4),
      +((pz - z0) / (z1 - z0)).toFixed(4),
      +(((rotation % 4) + 4) % 4).toFixed(4),
    ];
  }

  /** Height of what stands at this spot, so that lamps sit on tables. */
  surfaceHeight(roomId, x, z) {
    for (const item of this.furniture) {
      if (item.room !== roomId) continue;
      const [cx, cz, rotation] = this.positionOf(item);
      const cos = Math.cos((rotation * Math.PI) / 2);
      const sin = Math.sin((rotation * Math.PI) / 2);
      const [dx, dz] = [x - cx, z - cz];
      if (Math.abs(dx * cos + dz * sin) < item.w / 2 && Math.abs(dz * cos - dx * sin) < item.d / 2)
        return item.parts[0][5];
    }
    const builtIn = BUILT_INS.find(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
    return builtIn ? builtIn[5] : 0;
  }

  /** The points a lamp shines from: one, or several along a strip. */
  lampPoints(lamp) {
    const [x, z, rotation] = this.positionOf(lamp);
    if (!lamp.length) return [[x, z]];
    const count = lamp.type === 'chain' ? 16 : Math.max(4, Math.round(lamp.length * 3));
    const angle = (rotation * Math.PI) / 2;
    return Array.from({ length: count }, (_, i) => {
      const offset = (i / (count - 1) - 0.5) * lamp.length;
      return [x + offset * Math.cos(angle), z + offset * Math.sin(angle)];
    });
  }
}

/** The part of a piece of furniture that gets saved. */
function savedFurniture({ id, type, room, u, v, w, d, rot }) {
  return { id, type, room, u, v, w, d, rot };
}

/** Friendly name without the room in front of it. */
export function shortName(state, fallback, room) {
  const name = state?.attributes.name || state?.attributes.friendly_name || fallback;
  return name.startsWith(`${room.name} `) ? name.slice(room.name.length + 1) : name;
}
