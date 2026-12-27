/**
 * Runs on every page of Home Assistant and reloads the apartment dashboard after an update.
 * Separate from the card, so it still works when a version of the card does not start.
 */
const RETRY = 30000;

let loadedBuild = null;
let current = null;

function reloadIfOutdated() {
  if (!current || current.build === loadedBuild) return;
  const [, dashboard] = location.pathname.split('/');
  // Other pages and the dashboard editor may hold unsaved input. They follow when left.
  const isEditing = new URLSearchParams(location.search).get('edit') === '1';
  if (current.dashboards.includes(dashboard) && !isEditing) location.reload();
}

function receive(message) {
  loadedBuild ??= message.build;
  current = message;
  reloadIfOutdated();
}

async function subscribe(connection) {
  try {
    await connection.subscribeMessage(receive, { type: 'wohnung_3d/subscribe' }, { resubscribe: false });
  } catch {
    // Home Assistant is still starting, or the connection broke again ("ready" follows then)
    if (connection.connected) setTimeout(subscribe, RETRY, connection);
  }
}

async function start() {
  if (!window.hassConnection) {
    setTimeout(start, 500);
    return;
  }
  const { conn } = await window.hassConnection;
  conn.addEventListener('ready', () => subscribe(conn));
  window.addEventListener('location-changed', reloadIfOutdated);
  window.addEventListener('popstate', reloadIfOutdated);
  await subscribe(conn);
}

start();
