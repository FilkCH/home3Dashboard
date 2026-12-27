/**
 * Combines the arrangement of this device with the saved one, which another device may have changed.
 * Works per lamp, piece of furniture, sensor and room of the vacuum. If both changed the same one, this device wins.
 * @param {object} base complete snapshot of what this device last loaded or saved
 * @param {object} local complete snapshot of this device now
 * @param {object} saved what is saved now, by any version of the card
 * @returns {object} layout to show and save
 */
export function mergeLayouts(base, local, saved) {
  const merged = {
    swap: local.swap === base.swap ? !!saved.swap : local.swap,
    pos: mergeEntries(base.pos, local.pos, saved.pos),
  };
  const savedFurniture = Array.isArray(saved.furn) ? saved.furn : null;
  if (!same(base.furn, local.furn))
    merged.furn = Object.values(
      mergeEntries(byId(base.furn), byId(local.furn), byId(savedFurniture || base.furn)),
    );
  else if (savedFurniture) merged.furn = savedFurniture;

  const places = new Set([base.clim, local.clim, saved.clim || {}].flatMap(Object.keys));
  if (places.size)
    merged.clim = Object.fromEntries(
      [...places].map((id) => [id, mergeEntries(base.clim[id], local.clim[id], saved.clim?.[id])]),
    );
  const vacuumRooms = mergeEntries(base.vac, local.vac, saved.vac);
  if (Object.keys(vacuumRooms).length) merged.vac = vacuumRooms;
  return merged;
}

/** Compares two complete snapshots. The order of the entries does not matter. */
export function sameLayout(a, b) {
  return (
    a.swap === b.swap &&
    sameEntries(a.pos, b.pos) &&
    sameEntries(a.vac, b.vac) &&
    sameEntries(byId(a.furn), byId(b.furn)) &&
    [...new Set([a.clim, b.clim].flatMap(Object.keys))].every((id) => sameEntries(a.clim[id], b.clim[id]))
  );
}

/** Applies to the saved entries what this device added, changed or removed. */
function mergeEntries(base = {}, local = {}, saved = {}) {
  const merged = { ...saved };
  for (const key of changedKeys(base, local))
    if (local[key] === undefined) delete merged[key];
    else merged[key] = local[key];
  return merged;
}

const changedKeys = (a, b) => Object.keys({ ...a, ...b }).filter((key) => !same(a[key], b[key]));
const sameEntries = (a = {}, b = {}) => !changedKeys(a, b).length;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const byId = (items) => Object.fromEntries(items.map((item) => [item.id, item]));
