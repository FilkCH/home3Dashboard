import { readLocal, writeLocal } from '../core/local-store.js';

const KEY = 'wohnung3d_layout';

/**
 * Loads the arrangement from Home Assistant: for all users or for this user, in that order.
 * @returns {Promise<{ scope: 'system' | 'user', layout: object } | null>}
 */
export async function loadSharedLayout(hass) {
  for (const scope of ['system', 'user'])
    try {
      const result = await hass.callWS({ type: `frontend/get_${scope}_data`, key: KEY });
      if (result?.value) return { scope, layout: result.value };
    } catch {
      // older Home Assistant versions do not know every scope
    }
  return null;
}

/** The copy in this browser. @returns {object | null} */
export function loadLocalLayout() {
  try {
    return JSON.parse(readLocal(KEY));
  } catch {
    return null;
  }
}

/** @returns {Promise<'system' | 'user' | 'local'>} where it could be saved */
export async function saveLayout(hass, layout) {
  const value = JSON.parse(JSON.stringify(layout));
  writeLocal(KEY, JSON.stringify(value));
  for (const scope of ['system', 'user'])
    try {
      await hass.callWS({ type: `frontend/set_${scope}_data`, key: KEY, value });
      return scope;
    } catch {
      // saving for all users may need an admin
    }
  return 'local';
}
