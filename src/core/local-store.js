/** localStorage that never throws: some browsers block it, for example in private windows. */
export function readLocal(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** @param {string | null} value null removes the entry */
export function writeLocal(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // nothing to do, the setting then only lasts until the page reloads
  }
}
