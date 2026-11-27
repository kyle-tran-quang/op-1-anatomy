import { BG } from './helpers.js';
import { film, display, encoders } from './geometry-top.js';
import { keys, plate, pcb } from './geometry-middle.js';
import { battery, io, shell } from './geometry-bottom.js';

/*
 * Procedural geometry for every part of the OP-1, rebuilt to match
 * reference/op1-reference.svg. Positions come from layout.js, drawing helpers
 * from helpers.js, and the builders are split by stack position:
 *
 *   geometry-top.js     film, display (+ speaker), encoders (+ master knob)
 *   geometry-middle.js  keys, plate, pcb
 *   geometry-bottom.js  battery, io, shell
 */

export { BG };
export const BUILDERS = { film, display, encoders, keys, plate, pcb, battery, io, shell };
