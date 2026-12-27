/** Reads what Home Assistant recorded. All times are milliseconds. */

/**
 * Every change of some entities. Home Assistant keeps them for 10 days unless set up otherwise.
 * @param {{ attributes?: boolean }} [options] attributes: also report changes of attributes, for example a new song
 * @returns {Promise<Record<string, { time: number, state: string, attributes?: object }[]>>}
 */
export async function fetchHistory(hass, entities, start, { attributes = false } = {}) {
  if (!entities.length) return {};
  const result = await hass.callWS({
    type: 'history/history_during_period',
    start_time: new Date(start).toISOString(),
    end_time: new Date().toISOString(),
    entity_ids: entities,
    minimal_response: !attributes,
    no_attributes: !attributes,
    significant_changes_only: !attributes,
  });
  return Object.fromEntries(
    Object.entries(result || {}).map(([entity, rows]) => [
      entity,
      rows.map(({ s, a, lu, lc }) => ({ time: (lu ?? lc) * 1000, state: s, attributes: a })),
    ]),
  );
}

const numberIn = (state) => (state === '' || isNaN(state) ? null : +state);

/** Values of sensors over time, null while they were unavailable. */
export async function fetchValues(hass, entities, start) {
  const history = await fetchHistory(hass, entities, start);
  return Object.fromEntries(
    Object.entries(history).map(([entity, rows]) => [
      entity,
      rows.map(({ time, state }) => ({ time, value: numberIn(state) })),
    ]),
  );
}

/**
 * Averages for each hour. Much less data than every change, so use it for several days.
 * Sensors without statistics are read from the history instead.
 */
export async function fetchHourlyValues(hass, entities, start) {
  if (!entities.length) return {};
  const result = await hass.callWS({
    type: 'recorder/statistics_during_period',
    start_time: new Date(start).toISOString(),
    statistic_ids: entities,
    period: 'hour',
    types: ['mean'],
  });
  const values = {};
  for (const entity of entities) {
    const hours = (result?.[entity] || []).filter(({ mean }) => mean != null);
    if (hours.length)
      values[entity] = hours.map((hour) => ({ time: +new Date(hour.start), value: hour.mean }));
  }
  const missing = entities.filter((entity) => !values[entity]);
  return { ...values, ...(await fetchValues(hass, missing, start)) };
}
