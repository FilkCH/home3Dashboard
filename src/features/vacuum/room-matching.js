/** "Büro " and "buro" are the same name. */
const plain = (name) =>
  String(name)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/ß/g, 'ss')
    .trim()
    .toLowerCase();

/** Saved instead of a room when "None" was chosen. */
export const NONE = '-';

/**
 * Which room of the vacuum belongs to which place of the home.
 * What was chosen in arrange mode wins, then the same name, then a usual name for such a room.
 * @param {object[]} places places of the home model
 * @param {{ id: string, name: string }[]} rooms rooms of the vacuum
 * @param {Record<string, string>} [chosen] place id -> vacuum room id or NONE
 * @returns {Record<string, string>} place id -> vacuum room id
 */
export function matchRooms(places, rooms, chosen = {}) {
  const result = {};
  const free = new Map(rooms.map((room) => [room.id, room]));
  const assign = (place, room) => {
    if (!room) return;
    result[place.id] = room.id;
    free.delete(room.id);
  };
  const open = () => places.filter((place) => !result[place.id] && chosen[place.id] !== NONE);
  const find = (test) => [...free.values()].find(test);

  // a chosen room that the vacuum no longer has counts as not chosen
  for (const place of places) assign(place, free.get(chosen[place.id]));
  for (const place of open()) {
    const names = [place.name, place.id, ...Object.values(place.names || {})].map(plain);
    assign(
      place,
      find((room) => names.includes(plain(room.name))),
    );
  }
  for (const place of open())
    assign(
      place,
      find((room) => place.vacuumNames?.test(room.name.trim())),
    );
  return result;
}
