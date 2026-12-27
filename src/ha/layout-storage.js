import { readLocal, writeLocal } from '../core/local-store.js';

const KEY = 'wohnung3d_layout';

/**
 * Loads the arrangements from Home Assistant: the one for all users, and the one of this user, which only
 * exists if this user may not save for all.
 * @returns {Promise<{ system: object | null, user: object | null }>}
 */
export async function loadSharedLayouts(hass) {
  const load = async (scope) => {
    try {
      return (await hass.callWS({ type: `frontend/get_${scope}_data`, key: KEY }))?.value || null;
    } catch {
      return null; // older Home Assistant versions do not know every scope
    }
  };
  const [system, user] = await Promise.all(['system', 'user'].map(load));
  return { system, user };
}

/** The copy in this browser. @returns {object | null} */
export function loadLocalLayout() {
  try {
    return JSON.parse(readLocal(KEY));
  } catch {
    return null;
  }
}

/**
 * Saves for all users, or only for this one if that is not allowed.
 * @param {{ system: object | null, user: object | null }} shared what loadSharedLayouts returned just before
 * @returns {Promise<'system' | 'user' | 'local'>} where it could be saved
 */
export async function saveLayout(hass, layout, shared) {
  const value = JSON.parse(JSON.stringify(layout));
  writeLocal(KEY, JSON.stringify(value));
  const save = async (scope, content) => {
    try {
      await hass.callWS({ type: `frontend/set_${scope}_data`, key: KEY, value: content });
      return true;
    } catch {
      return false; // saving for all users needs an admin
    }
  };
  if (await save('system', value)) {
    // now part of the version for all users, and must not hide later changes to it
    if (shared.user) await save('user', null);
    return 'system';
  }
  // "base" tells later which parts are this user's own changes
  if (await save('user', shared.system ? { ...value, base: shared.system } : value)) return 'user';
  return 'local';
}

/**
 * Reports when an arrangement was saved, on this or another device, and once at the beginning.
 * Older Home Assistant versions cannot do this. Then nothing is reported.
 * @returns {() => void} stops it
 */
export function watchSharedLayouts({ connection }, onChange) {
  let stopped = false;
  const stops = ['system', 'user'].map(async (scope) => {
    try {
      return await connection.subscribeMessage(() => !stopped && onChange(), {
        type: `frontend/subscribe_${scope}_data`,
        key: KEY,
      });
    } catch {
      return null;
    }
  });
  return () => {
    stopped = true;
    // the connection may already be closed
    for (const stop of stops) stop.then((unsubscribe) => unsubscribe?.()).catch(() => {});
  };
}
