import { THREE, BG, slab, solid, extrudeUp, holeCircle, holeRounded, boxAt, cylZ, decal } from './helpers.js';
import { isPolished } from './look.js';
import { W, D } from './layout.js';

/*
 * Bottom of the stack: main board + battery, I/O board, and the shell.
 * Origin at the part underside, y up, device x/z.
 */

const BOARD_T = 1.6;

/* ---------------------------------------------------------------- battery */

// Main board outline in device x/z: 250 x 88, with the I/O board footprint
// (x 60..135, z 26..46) cut away from the front-right corner.
const BOARD = { x0: -135, x1: 115, z0: -44, z1: 44, cutX: 58, cutZ: 24 };

export const battery = () => {
  const g = new THREE.Group();
  const { x0, x1, z0, z1, cutX, cutZ } = BOARD;

  // Shape y = -z (see extrudeUp), so z values are negated here.
  const s = new THREE.Shape();
  s.moveTo(x0, -z0);
  s.lineTo(x1, -z0);
  s.lineTo(x1, -cutZ);
  s.lineTo(cutX, -cutZ);
  s.lineTo(cutX, -z1);
  s.lineTo(x0, -z1);
  s.closePath();
  g.add(solid(extrudeUp(s, BOARD_T), BG, { role: 'pcb' }));

  const top = BOARD_T;

  // Li-ion pack, left-centre.
  const PACK = { x: -75, z: 0, w: 100, d: 56, h: 6.5 };
  g.add(slab(PACK.w, PACK.d, 2, PACK.h, PACK.x, top, PACK.z, BG, [], { role: 'battery', bevel: 0.8 }));
  g.add(decal(60, 30, PACK.x, top + PACK.h, PACK.z, 0x4a4a4a, { polished: true, role: 'body', tint: 0xb8b8c4 }));

  // Chips, kept clear of the pack (x < -25) and the I/O area (x > 58, z > 24).
  const chip = { role: 'chip' };
  g.add(boxAt(14, 1.4, 14, 15, top, -15, BG, chip)); // processor
  g.add(boxAt(12, 1.2, 9, 36, top, -15, BG, chip)); // sdram
  g.add(boxAt(10, 1.1, 7, 15, top, 12, BG, chip)); // flash
  g.add(boxAt(8, 1.1, 8, 36, top, 12, BG, chip)); // audio codec

  // Passives.
  [[-5, -30], [3, -30], [11, -30], [19, -30], [27, -30], [-5, 30], [3, 30], [11, 30], [48, -6], [48, 2], [48, 10]].forEach(
    ([x, z]) => g.add(boxAt(2.4, 0.6, 1.4, x, top, z, BG, { role: 'metal' })),
  );

  return g;
};

/* --------------------------------------------------------------------- io */

export const io = () => {
  const g = new THREE.Group();
  const bx = 97.5; // board centre x
  const bz = 36; // board centre z (z 26..46)

  g.add(slab(75, 20, 1.5, BOARD_T, bx, 0, bz, BG, [], { role: 'pcb' }));
  const top = BOARD_T;

  // 3.5 mm jacks: body + barrel facing +z.
  [72, 86].forEach((x) => {
    g.add(boxAt(9, 6.5, 11, x, top, 38.5, BG, { role: 'metal' }));
    g.add(cylZ(3.2, 3, x, top + 3.25, 45.5, BG, { role: 'rubber' }));
  });

  // Mini USB.
  g.add(boxAt(8, 3.5, 7, 112.5, top, 41.5, BG, { role: 'metal' }));
  // Power switch.
  g.add(boxAt(7, 4, 6, 126, top, 41, BG, { role: 'chip' }));
  g.add(boxAt(3, 2, 3, 126, top + 4, 44, BG, { role: 'metal' }));

  return g;
};

/* ------------------------------------------------------------------ shell */

export const shell = () => {
  const g = new THREE.Group();
  const FLOOR = 1.5;
  const H = 13.5;
  const WALL = 3;
  const R = 9;
  const NOTCH_D = 1.8; // strap cut depth into the right wall
  const NOTCH_W = 8;
  const NOTCH_Z = 28;

  // Polished: soft bevel on the outer lower edge (floor) and wall top. The wall
  // starts WB below the floor top so its own bottom bevel is buried in the floor.
  const WB = 0.8;
  const lift = isPolished() ? WB : 0;

  // Floor with two M6 holes.
  g.add(slab(W, D, R, FLOOR, 0, 0, 0, BG, [holeCircle(3, 0, -32), holeCircle(3, 0, 32)], { role: 'body', bevel: 0.6 }));

  // Wall ring: outer outline with two strap notches on the right edge.
  const x = -W / 2;
  const y = -D / 2;
  const xr = x + W;
  const n0 = NOTCH_Z - NOTCH_W / 2;
  const n1 = NOTCH_Z + NOTCH_W / 2;
  const s = new THREE.Shape();
  s.moveTo(x + R, y);
  s.lineTo(xr - R, y);
  s.quadraticCurveTo(xr, y, xr, y + R);
  s.lineTo(xr, -n1);
  s.lineTo(xr - NOTCH_D, -n1);
  s.lineTo(xr - NOTCH_D, -n0);
  s.lineTo(xr, -n0);
  s.lineTo(xr, n0);
  s.lineTo(xr - NOTCH_D, n0);
  s.lineTo(xr - NOTCH_D, n1);
  s.lineTo(xr, n1);
  s.lineTo(xr, y + D - R);
  s.quadraticCurveTo(xr, y + D, xr - R, y + D);
  s.lineTo(x + R, y + D);
  s.quadraticCurveTo(x, y + D, x, y + D - R);
  s.lineTo(x, y + R);
  s.quadraticCurveTo(x, y, x + R, y);
  s.holes.push(holeRounded(W - 2 * WALL, D - 2 * WALL, R - WALL, 0, 0));
  g.add(solid(extrudeUp(s, H - FLOOR + lift, FLOOR - lift, WB), BG, { role: 'body' }));

  return g;
};
