/**
 * The shape of the home, taken from the architect's floor plan.
 *
 * All sizes in metres. x runs to the right, z runs down, like on the plan.
 * The top of the plan is north, so the balcony faces south.
 * Rectangles are [x0, z0, x1, z1], lines are [fromX, fromZ, toX, toZ].
 */
import { MATERIAL } from '../src/engine/mesh.js';

/** Walls are cut at this height so you can look into the rooms. */
export const MODEL_HEIGHT = 1.25;
/** Real room height, used for sunlight and shadows. */
export const ROOM_HEIGHT = 2.4;

/** Floor grid for the light calculation. Must cover the home and its surroundings. */
export const GRID = { x: -1.8, z: -10.4, cell: 0.08, width: 184, depth: 242 };
/** Box around everything that casts a shadow. */
export const SHADOW_BOUNDS = { x: [-0.4, 11.4], y: [-0.3, 2.7], z: [-8.95, 7.4] };
/** The ground around the building. */
export const GROUND = { x0: -20, z0: -25, x1: 30, z1: 25, y: -0.32 };

/** Rectangles [x0, z0, x1, z1] */
export const WALLS = [
  [2.97,-8.80,4.05,-8.425],[5.05,-8.80,6.08,-8.425],[7.08,-8.80,9.055,-8.425],[10.855,-8.80,11.23,-8.425],
  [2.97,-8.425,3.23,-3.505],[2.97,-2.525,3.23,-2.28],[2.36,-2.28,3.23,-2.04],[2.36,-2.04,2.6,-0.24],
  [-0.26,-0.24,2.6,0],[-0.26,0,0,5.80],
  [5.05,-8.425,5.35,-5.175],[4.14,-5.175,6.17,-5.025],
  [7.08,-8.425,7.23,-4.965],[7.08,-4.085,7.23,-3.42],[7.08,-2.54,7.23,-0.15],
  [7.23,-3.63,10.855,-3.48],
  [3.23,-2.46,5.10,-2.31],[4.95,-2.31,5.10,-1.96],[4.95,-1.08,5.10,-0.15],
  [2.6,-0.15,5.10,0],[6.45,-0.15,10.855,0],
  [10.855,-8.425,11.23,-5.185],[10.855,-4.185,11.23,-2.78],[10.855,-0.98,11.23,4.32],
  [10.15,3.945,10.855,4.32],[10.56,0,10.855,0.28],
  [0,5.42,2.19,5.80],[-0.23,5.80,-0.03,7.26],[-0.03,7.06,2.39,7.26],[2.19,6.73,2.39,7.06],
];

const NORTH = [0, -1];
const EAST = [1, 0];

/** glass = pane, opening = hole in the wall, outside = direction [x, z] */
export const WINDOWS = [
  { glass: [4.05, -8.72, 5.05, -8.5], opening: [4.05, -8.8, 5.05, -8.425], outside: NORTH },
  { glass: [6.08, -8.72, 7.08, -8.5], opening: [6.08, -8.8, 7.08, -8.425], outside: NORTH },
  { glass: [9.055, -8.72, 10.855, -8.5], opening: [9.055, -8.8, 10.855, -8.425], outside: NORTH },
  { glass: [10.95, -5.185, 11.15, -4.185], opening: [10.855, -5.185, 11.23, -4.185], outside: EAST },
  { glass: [10.95, -2.78, 11.15, -0.98], opening: [10.855, -2.78, 11.23, -0.98], outside: EAST },
];

/** Floor-to-ceiling glazing towards the balcony, from left to right (outside is on the south side). */
export const GLAZING = [[2.19,5.54,5.09,5.54],[5.09,5.54,6.58,4.08],[6.58,4.08,10.15,4.08]];
export const COLUMNS = [[4.99,5.32],[6.55,3.85]];
export const RAILING = [[2.39,7.22,11.2,7.22],[11.2,7.22,11.2,4.32]];
/** Balcony posts, [x, z] */
export const POSTS = [[6.73, 7.22], [11.18, 7.22]];
export const SHOWER_GLASS = [[5.4, -7.46, 7.05, -7.46]];
/** Closed when calculating sunlight. */
export const ENTRANCE_DOOR = [2.97, -3.505, 3.23, -2.525];
/** Outer edges of the balcony above. It has the same shape, blocks high sun and is never drawn. */
export const UPPER_BALCONY_EDGES = [[2.39, 7.26, 11.23, 7.26], [11.23, 4.32, 11.23, 7.26]];

const BATHROOM_TILES = [0.15, 0.165, 0.185];

/** Rooms find their area by id. Areas without id are door thresholds. */
export const FLOORS = [
  {id:'z2',material: MATERIAL.WOOD,outline: [[7.23,-8.425],[10.855,-8.425],[10.855,-3.63],[7.23,-3.63]]},
  {id:'z1',material: MATERIAL.WOOD,outline: [[7.23,-3.48],[10.855,-3.48],[10.855,-0.15],[7.23,-0.15]]},
  {id:'eingang',material: MATERIAL.TILE,outline: [[3.23,-5.025],[7.08,-5.025],[7.08,-2.46],[3.23,-2.46]]},
  {id:'flur',material: MATERIAL.TILE,outline: [[5.10,-2.46],[7.08,-2.46],[7.08,-0.15],[6.45,-0.15],[6.45,0],[5.10,0]]},
  {id:'wohnen',material: MATERIAL.TILE,outline: [[0,0],[10.855,0],[10.855,3.945],[10.15,3.945],[10.15,4.08],[6.58,4.08],[5.09,5.54],[2.19,5.54],[2.19,5.42],[0,5.42]]},
  {id:'balkon',material: MATERIAL.DECKING,outline: [[2.39,5.62],[5.13,5.62],[6.62,4.16],[10.15,4.16],[10.15,4.32],[11.23,4.32],[11.23,7.26],[2.39,7.26]]},
  {id:'bad',material: MATERIAL.TILE,color: BATHROOM_TILES,outline: [[3.23,-8.425],[5.05,-8.425],[5.05,-5.175],[3.23,-5.175]]},
  {id:'du',material: MATERIAL.TILE,color: BATHROOM_TILES,outline: [[5.35,-8.425],[7.08,-8.425],[7.08,-5.175],[5.35,-5.175]]},
  {id:'reduit',material: MATERIAL.TILE,outline: [[2.6,-2.04],[3.23,-2.04],[3.23,-2.31],[4.95,-2.31],[4.95,-0.15],[2.6,-0.15]]},
  {id:'geraete',material: MATERIAL.TILE,outline: [[-0.03,5.80],[2.19,5.80],[2.19,7.06],[-0.03,7.06]]},
  // door thresholds
  {material: MATERIAL.TILE,outline: [[3.23,-5.175],[4.14,-5.175],[4.14,-5.025],[3.23,-5.025]]},{material: MATERIAL.TILE,outline: [[6.17,-5.175],[7.08,-5.175],[7.08,-5.025],[6.17,-5.025]]},
  {material: MATERIAL.TILE,outline: [[7.08,-4.965],[7.23,-4.965],[7.23,-4.085],[7.08,-4.085]]},{material: MATERIAL.TILE,outline: [[7.08,-3.42],[7.23,-3.42],[7.23,-2.54],[7.08,-2.54]]},
  {material: MATERIAL.TILE,outline: [[4.95,-1.96],[5.10,-1.96],[5.10,-1.08],[4.95,-1.08]]},{material: MATERIAL.TILE,outline: [[2.97,-3.505],[3.23,-3.505],[3.23,-2.525],[2.97,-2.525]]},
  {material: MATERIAL.DECKING,outline: [[2.19,5.80],[2.39,5.80],[2.39,6.73],[2.19,6.73]]},
];

/** Concrete slabs under the floors. */
export const SLABS = [[2.97,-8.8,11.23,-2.28],[2.36,-2.28,11.23,0],[-0.26,-0.24,11.23,7.26]];

const WHITE = [0.62, 0.66, 0.7];
const DARK = [0.16, 0.19, 0.23];
const CERAMIC = [0.8, 0.82, 0.84];
const STEEL = [0.4, 0.44, 0.48];
const WORKTOP = [0.3, 0.33, 0.36];

/** Kitchen, bathrooms and wardrobes: [x0, z0, x1, z1, bottom, top, color] */
export const BUILT_INS = [
  [7.99,0,8.61,.64,0,1.2,WHITE],[8.61,0,10.24,.58,0,.8,WHITE],[8.61,0,10.24,.62,.8,.86,WORKTOP],[9.27,.16,9.76,.5,.855,.87,STEEL],
  [10.28,.28,10.855,3.16,0,.8,WHITE],[10.24,.28,10.855,3.16,.8,.86,WORKTOP],[10.33,1.46,10.8,2.2,.86,.875,DARK],[10.21,3.16,10.855,3.8,0,1.2,WHITE],
  [8.03,1.67,8.96,2.85,0,.8,WHITE],[7.99,1.63,9.0,2.89,.8,.87,WORKTOP],
  [6.46,-2.44,7.08,-.17,0,1.2,WHITE],
  [3.25,-8.42,5.04,-7.60,0,.5,CERAMIC],[3.4,-8.28,4.9,-7.74,.48,.505,STEEL],
  [4.47,-7.34,5.04,-6.97,0,.4,CERAMIC],[4.57,-6.7,5.04,-6.12,.55,.75,CERAMIC],[4.39,-5.83,4.99,-5.25,0,.8,CERAMIC],
  [5.36,-8.42,7.07,-7.47,0,.05,CERAMIC],[5.36,-7.2,5.9,-6.2,.5,.75,CERAMIC],[5.36,-5.8,5.92,-5.45,0,.4,CERAMIC],
  [2.64,-1.88,3.12,-1.33,0,1.1,WHITE],
];
