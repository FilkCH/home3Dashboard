import { trackOf } from '../../ha/media-player.js';

const MINUTE = 60000;
const PLAYING = ['playing', 'buffering'];
/** Something that continues after a shorter break is the same entry. */
const LONGEST_BREAK = 15 * MINUTE;
const SHORTEST_PLAY = MINUTE;

/** Speakers name the artist, films and series do not. */
const isMusic = ({ media_content_type: type, media_artist: artist }) =>
  type === 'music' || (!!artist && !['movie', 'tvshow', 'episode', 'video'].includes(type));

/**
 * What was played, newest first. Songs that follow each other become one entry.
 * @param {Record<string, object[]>} history player -> changes with attributes
 * @param {number} now
 * @returns {{ player: string, from: number, played: number, titles: string[], subtitles: string[], music: boolean }[]}
 */
export function findPlays(history, now) {
  const plays = Object.entries(history).flatMap(([player, rows]) => playsOf(player, rows, now));
  plays.sort((a, b) => a.from - b.from);
  const unique = [];
  for (const play of plays) {
    // a group of speakers, or a TV and the box connected to it, report the same twice
    const same = unique.find(
      (other) => other.player !== play.player && other.to > play.from && other.titles[0] === play.titles[0],
    );
    if (!same) unique.push(play);
    else if (play.played > same.played) unique[unique.indexOf(same)] = play;
  }
  return unique.reverse();
}

function playsOf(player, rows, now) {
  const plays = [];
  rows.forEach(({ time, state, attributes = {} }, i) => {
    if (!PLAYING.includes(state)) return;
    const { title, subtitle } = trackOf({ attributes });
    if (!title) return;
    const to = rows[i + 1]?.time ?? now;
    const music = isMusic(attributes);
    let play = plays.at(-1);
    const continues =
      play && time - play.to < LONGEST_BREAK && ((music && play.music) || play.titles.includes(title));
    if (!continues) {
      play = { player, from: time, to, played: 0, titles: [], subtitles: [], music };
      plays.push(play);
    }
    play.to = to;
    play.played += to - time;
    if (!play.titles.includes(title)) play.titles.push(title);
    if (subtitle && !play.subtitles.includes(subtitle)) play.subtitles.push(subtitle);
  });
  return plays.filter(({ played }) => played >= SHORTEST_PLAY);
}
