/*
 * Shared layout for the OP-1 top face, measured from reference/op1-reference.svg.
 *
 * The face is a 17 column x 6 row grid of square cells (15.4 mm). Device
 * space: x along the 282 mm length, z along the 102 mm depth (+z toward the
 * player), origin at the centre of the body. The grid is not centred: the
 * right-hand ~16 mm of the body is blank (the "OP-1" mark sits there).
 *
 *   col:   0 1   | 2 3     | 4 5 6 7   | 8 9  | 10 11 | 12 13 | 14 15 | 16
 *   row 0: speaker| master   | display   | enc1 | enc2  | enc3  | enc4  | mic
 *   row 1: speaker| chat met | display   | enc1 | enc2  | enc3  | enc4  | com
 *   row 2: 17 round function keys across the full width
 *   row 3: 3 keys | 10 round sharps straddling the seams of the white keys
 *   row 4: 3 keys | 14 long white keys, cols 3-16, spanning rows 4-5
 *   row 5: 3 keys |
 *
 * Every part builder positions things from this file so that plate holes, PCB
 * pads and key caps line up.
 */

export const W = 282;
export const D = 102;

export const CELL = 15.4;
export const COLS = 17;
export const ROWS = 6;
export const GRID_X0 = -136.7; // left edge of column 0
export const GRID_Z0 = -46.2; // back edge of row 0

/** Centre of a grid column / row. Fractions are allowed. */
export const cellX = (col) => GRID_X0 + (col + 0.5) * CELL;
export const cellZ = (row) => GRID_Z0 + (row + 0.5) * CELL;
/** Left / back edge of a column / row boundary. */
export const edgeX = (col) => GRID_X0 + col * CELL;
export const edgeZ = (row) => GRID_Z0 + row * CELL;

/** Centre of a block spanning `cols` x `rows` cells from (col, row). */
const block = (col, row, cols, rows) => ({
  x: edgeX(col) + (cols * CELL) / 2,
  z: edgeZ(row) + (rows * CELL) / 2,
  w: cols * CELL,
  d: rows * CELL,
});

/* ------------------------------------------------------ speaker, display */

/** Speaker: 2 x 2 cells at top left, a circular dot field inside. */
export const SPEAKER = block(0, 0, 2, 2);

/** Display: 4 x 2 cells. */
export const DISPLAY = block(4, 0, 4, 2);

/* ------------------------------------------------------------------ knobs */

/**
 * Small master knob in the 2 x 1 cell at cols 2-3, row 0. In the Figma render the
 * cap sits at the left end of its tile (about 7.2 mm in from the edge), not centred.
 */
export const MASTER_KNOB = { ...block(2, 0, 2, 1), x: edgeX(2) + 7.2, r: 5.1 };

/** Four big encoders, each in a 2 x 2 cell. Colours follow the OP-1. */
export const ENCODERS = [
  { ...block(8, 0, 2, 2), color: 0x3a6fc4 }, // blue
  { ...block(10, 0, 2, 2), color: 0x3f9a63 }, // green
  { ...block(12, 0, 2, 2), color: 0xdcdcdc }, // white
  { ...block(14, 0, 2, 2), color: 0xe0702f }, // orange
];
export const ENCODER_KNOB_R = 4.8; // knob cap radius (about 0.31 of the 2 cell tile, as in Figma)
export const ENCODER_RING_R = 9.1; // thin ring outer radius (about 0.59 of the tile)
export const ENCODER_RING_W = 0.9; // ring width

/* ------------------------------------------------------------- round keys */

/*
 * 30 round function keys. `glyph` names a mark a builder may draw on the cap;
 * it is decorative only.
 */
export const ROUND_KEYS = [];
const rk = (col, row, glyph) => ROUND_KEYS.push({ x: cellX(col), z: cellZ(row), col, row, glyph });

rk(16, 0, 'mic');
rk(2, 1, 'chat');
rk(3, 1, 'metronome');
rk(16, 1, 'com');
[
  'synth', 'drum', 'tape', 'mixer', '1', '2', '3', '4', 'in', 'out', 'loop', 'rec4', 'r', 'dots', 'm1', 'm2', 'misc',
].forEach((g, c) => rk(c, 2, g));
['export', 'import', 'join'].forEach((g, c) => rk(c, 3, g));
['record', 'play', 'stop'].forEach((g, c) => rk(c, 4, g));
['left', 'right', 'shift'].forEach((g, c) => rk(c, 5, g));

/*
 * Every key is a rounded-square tile (KEY_TILE, one cell minus a gap) with a raised
 * circular bump on it, as in the Figma render. The bump is 0.65 x the tile width.
 */
export const KEY_GAP = 1.0; // gap between neighbouring tiles
export const KEY_TILE = CELL - KEY_GAP; // tile side for a one cell key
export const KEY_TILE_R = 1.6; // tile corner radius
export const ENCODER_TILE = 2 * CELL - KEY_GAP; // each encoder sits on its own 2 x 2 cell tile
export const ROUND_KEY_R = 4.7; // bump radius (0.65 x tile)
export const ROUND_KEY_RING_R = 3.6; // inner ring radius (line style)

/* ------------------------------------------------------------- piano keys */

/** 14 long white keys, cols 3-16, spanning rows 4-5 (two cells tall). w x d is the tile. */
export const WHITE_KEYS = [];
for (let i = 0; i < 14; i++) {
  WHITE_KEYS.push({ x: cellX(3 + i), z: edgeZ(4) + CELL, w: KEY_TILE, d: 2 * CELL - KEY_GAP, index: i });
}
/** The raised pill on each white key tile. */
export const WHITE_PILL = { w: 9.4, d: 25.1 }; // 0.65 x 0.84 of the tile, as in Figma

/**
 * 10 round sharps in row 3, on the seam after white key `index`. They are tiled in
 * groups that share the seams of the white keys: the end tile of a group is 1.5
 * cells wide with its bump on the inner side, a middle tile is one cell with a
 * centred bump. `kind` says which: 'left' tiles extend left of the bump, 'right'
 * tiles extend right of it.
 */
export const SHARP_GROUPS = [[0, 1, 2], [4, 5], [7, 8, 9], [11, 12]];
export const SHARP_SEAMS = SHARP_GROUPS.flat();
export const SHARPS = SHARP_GROUPS.flatMap((group) =>
  group.map((i, n) => ({
    x: cellX(3 + i) + CELL / 2,
    z: cellZ(3),
    index: i,
    kind: n === 0 ? 'left' : n === group.length - 1 ? 'right' : 'mid',
  })),
);
export const SHARP_R = 4.7; // bump (white rim) radius
export const SHARP_DISC_R = 4.25; // inner well / disc radius

/** Tile rectangle of a sharp in key-local space: { w, x0 } (x0 = tile centre offset). */
export const sharpTile = (kind) =>
  kind === 'mid'
    ? { w: KEY_TILE, x0: 0 }
    : { w: 1.5 * CELL - KEY_GAP, x0: (kind === 'left' ? -1 : 1) * (CELL / 4) };
