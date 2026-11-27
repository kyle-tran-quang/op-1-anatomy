import {
  THREE,
  BG,
  LINE,
  fillMat,
  lineMat,
  solid,
  slab,
  boxAt,
  holeCircle,
  holeRect,
  holeRounded,
  roundedRect,
  extrudeUp,
} from './helpers.js';
import { isPolished, polishedMat } from './look.js';
import {
  W,
  D,
  CELL,
  SPEAKER,
  DISPLAY,
  ENCODERS,
  ENCODER_TILE,
  MASTER_KNOB,
  ROUND_KEYS,
  ROUND_KEY_R,
  ROUND_KEY_RING_R,
  KEY_TILE,
  KEY_TILE_R,
  SHARPS,
  SHARP_R,
  SHARP_DISC_R,
  sharpTile,
  WHITE_KEYS,
  WHITE_PILL,
  edgeX,
  edgeZ,
  COLS,
  ROWS,
} from './layout.js';

/*
 * MIDDLE GROUP: keys, plate, pcb.
 *
 * Local y values (relative to each part's own origin):
 *   keys  origin sits at asmY 12.1, the plate top is at 13.4, so key caps start
 *         at y 0.4 and poke up through the plate cutouts.
 *   plate is 1.8 thick, pcb is 1.6 thick.
 */

const KEY_BASE = 0.4;
const TILE_TOP = 1.7; // top of every key tile (plate top is at 1.3)
const ROUND_TOP = 2.8; // top of the round bump on function keys
const SHARP_TOP = 3.4; // top of the round bump on sharps
const WHITE_TOP = 2.5; // top of the pill on white keys
const HOLE_GAP = 0.25; // clearance between a key tile and its plate cutout

const PLATE_T = 1.8;
const PCB_T = 1.6;
const PAD_H = 0.3;

/* ------------------------------------------------------------------ keys */

/*
 * Polished glyph artwork. assets/keys/icons.png is the Figma "icons" layer
 * (node 303:2071, 1330 x 422 Figma px, exported at 2x). The layer sits at (42, 56)
 * in the 1495 px wide device frame, one grid cell is 81 Figma px = CELL mm, and
 * key (col, row) is centred at layer px (21.5 + 81 col, 9.5 + 81 row). Each round
 * key gets its own small plane whose UVs window that cell, so the print presses
 * with the key and all planes share one texture and one material.
 */
const ICON_W = 1330;
const ICON_H = 422;
const ICON_CELL_PX = 81;
const MM_PER_PX = CELL / ICON_CELL_PX;
const ICON_HALF_PX = 27; // half the window, a little over the bump radius in px
const GLYPH_LIFT = 0.04;

let iconTexture = null;
function glyphTexture() {
  if (!iconTexture) {
    iconTexture = new THREE.TextureLoader().load('./assets/keys/icons.png');
    iconTexture.colorSpace = THREE.SRGBColorSpace;
    iconTexture.anisotropy = 8;
  }
  return iconTexture;
}

/** Flat plane in the key's local space showing the icon-layer window around (col, row). */
function glyphPlane(col, row, y) {
  const cx = 21.5 + ICON_CELL_PX * col;
  const cy = 9.5 + ICON_CELL_PX * row;
  // clamp to the texture so the mic key (top edge) never smears the border pixels
  const x0 = Math.max(cx - ICON_HALF_PX, 0);
  const x1 = Math.min(cx + ICON_HALF_PX, ICON_W);
  const y0 = Math.max(cy - ICON_HALF_PX, 0);
  const y1 = Math.min(cy + ICON_HALF_PX, ICON_H);

  const geo = new THREE.PlaneGeometry((x1 - x0) * MM_PER_PX, (y1 - y0) * MM_PER_PX);
  const u0 = x0 / ICON_W;
  const u1 = x1 / ICON_W;
  const vTop = 1 - y0 / ICON_H;
  const vBot = 1 - y1 / ICON_H;
  // PlaneGeometry vertex order: top-left, top-right, bottom-left, bottom-right
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([u0, vTop, u1, vTop, u0, vBot, u1, vBot], 2));
  geo.rotateX(-Math.PI / 2); // image up = -z (toward the back)
  geo.translate(((x0 + x1) / 2 - cx) * MM_PER_PX, y, ((y0 + y1) / 2 - cy) * MM_PER_PX);
  return geo;
}

/**
 * Square key tile (rounded rectangle) from KEY_BASE up to TILE_TOP. `x0` shifts it
 * sideways so a sharp's bump can sit off centre. Bevel only applies when polished.
 */
function tileGeometry(w, d, x0 = 0) {
  const geo = extrudeUp(roundedRect(w, d, KEY_TILE_R), TILE_TOP - KEY_BASE, KEY_BASE, 0.35);
  geo.translate(x0, 0, 0);
  return geo;
}

/** Revolved cap: flat top with a rounded shoulder of radius b. Bottom at KEY_BASE. */
function capGeometry(r, top, b) {
  const pts = [new THREE.Vector2(0, KEY_BASE), new THREE.Vector2(r, KEY_BASE), new THREE.Vector2(r, top - b)];
  const n = 6;
  for (let i = 1; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r - b + b * Math.cos(a), top - b + b * Math.sin(a)));
  }
  pts.push(new THREE.Vector2(0, top));
  return new THREE.LatheGeometry(pts, 40);
}

function flatDisc(r, y, h = 0.2) {
  const geo = new THREE.CylinderGeometry(r, r, h, 36);
  geo.translate(0, y, 0);
  return geo;
}

function polishedKeys() {
  const root = new THREE.Group();
  const key = (x, z) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.userData.action = 'press';
    root.add(g);
    return g;
  };

  const glyphMat = new THREE.MeshBasicMaterial({
    map: glyphTexture(),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  /* 30 function keys: square tile with a round bump */
  const squareTile = tileGeometry(KEY_TILE, KEY_TILE);
  const roundGeo = capGeometry(ROUND_KEY_R, ROUND_TOP, 0.5);
  const recDisc = flatDisc(ROUND_KEY_R - 0.7, ROUND_TOP + 0.01);
  const recDot = flatDisc(1.2, ROUND_TOP + 0.02, 0.2);
  const recRing = new THREE.TorusGeometry(ROUND_KEY_R - 0.2, 0.2, 8, 40);
  recRing.rotateX(-Math.PI / 2);
  recRing.translate(0, ROUND_TOP + 0.08, 0);
  ROUND_KEYS.forEach((k) => {
    const g = key(k.x, k.z);
    g.add(solid(squareTile, BG, { role: 'tile' }));
    g.add(solid(roundGeo, BG, { role: 'key' }));
    if (k.glyph === 'record') {
      g.add(solid(recDisc, BG, { role: 'key', tint: 0xe8622a }));
      g.add(solid(recRing, BG, { role: 'key', tint: 0xffffff }));
      g.add(solid(recDot, BG, { role: 'key', tint: 0xffffff }));
    } else {
      const m = new THREE.Mesh(glyphPlane(k.col, k.row, ROUND_TOP + GLYPH_LIFT), glyphMat);
      m.renderOrder = 2;
      g.add(m);
    }
  });

  /* 10 sharps: tile (1.5 cells at the end of a group, 1 in the middle) with a
     white-rimmed black well, off centre toward the inside of the group */
  const sharpTiles = {};
  ['left', 'mid', 'right'].forEach((kind) => {
    const t = sharpTile(kind);
    sharpTiles[kind] = tileGeometry(t.w, KEY_TILE, t.x0);
  });
  const sharpGeo = capGeometry(SHARP_R, SHARP_TOP, 0.5);
  const wellGeo = flatDisc(SHARP_DISC_R, SHARP_TOP + 0.01);
  SHARPS.forEach((s) => {
    const g = key(s.x, s.z);
    g.add(solid(sharpTiles[s.kind], BG, { role: 'tile' }));
    g.add(solid(sharpGeo, BG, { role: 'key' }));
    g.add(solid(wellGeo, BG, { role: 'keyDark' }));
  });

  /* 14 white keys: tall tile with a raised pill */
  const wk = WHITE_KEYS[0];
  const whiteTile = tileGeometry(wk.w, wk.d);
  const pillGeo = extrudeUp(
    roundedRect(WHITE_PILL.w, WHITE_PILL.d, WHITE_PILL.w / 2),
    WHITE_TOP - TILE_TOP + 0.2,
    TILE_TOP - 0.2,
    0.3,
  );
  WHITE_KEYS.forEach((k) => {
    const g = key(k.x, k.z);
    g.add(solid(whiteTile, BG, { role: 'tile' }));
    g.add(solid(pillGeo, BG, { role: 'key' }));
  });

  return root;
}

/** Closed loop in the XZ plane at height y (points are shape x / y). */
function loopAt(points, y, mat) {
  const geo = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(p.x, y, -p.y)));
  return new THREE.LineLoop(geo, mat);
}

function circlePoints(r, n = 28) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  return pts;
}

function discAt(r, y, mat) {
  const geo = new THREE.CircleGeometry(r, 28);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y, 0);
  return new THREE.Mesh(geo, mat);
}

export const keys = () => {
  if (isPolished()) return polishedKeys();
  const root = new THREE.Group();
  const capFill = fillMat(BG);
  const line = lineMat();
  const darkLine = lineMat(1, BG);
  const whiteFill = fillMat(LINE);

  const tapered = (r, top) => {
    const h = top - TILE_TOP;
    const geo = new THREE.CylinderGeometry(r - 0.4, r, h, 24);
    geo.translate(0, TILE_TOP + h / 2, 0);
    return { geo, edges: new THREE.EdgesGeometry(geo, 30) };
  };

  const tile = (w, d, x0 = 0) => {
    const geo = tileGeometry(w, d, x0);
    return { geo, edges: new THREE.EdgesGeometry(geo, 30) };
  };

  const key = (x, z) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.userData.action = 'press';
    root.add(g);
    return g;
  };

  const addCap = (g, shared) => {
    g.add(new THREE.Mesh(shared.geo, capFill));
    g.add(new THREE.LineSegments(shared.edges, line));
  };

  /* 30 function keys: square tile with a round bump and an inner ring */
  const squareTile = tile(KEY_TILE, KEY_TILE);
  const round = tapered(ROUND_KEY_R, ROUND_TOP);
  const ringPts = circlePoints(ROUND_KEY_RING_R);
  ROUND_KEYS.forEach((k) => {
    const g = key(k.x, k.z);
    addCap(g, squareTile);
    addCap(g, round);
    if (k.glyph === 'record') {
      g.add(discAt(ROUND_KEY_RING_R, ROUND_TOP + 0.05, whiteFill));
      g.add(loopAt(ringPts, ROUND_TOP + 0.08, darkLine));
    } else {
      g.add(loopAt(ringPts, ROUND_TOP + 0.05, line));
    }
  });

  /* 10 sharps: tile (1.5 cells at a group end, 1 in the middle), round bump off
     centre, white disc inside */
  const sharpTiles = {};
  ['left', 'mid', 'right'].forEach((kind) => {
    const t = sharpTile(kind);
    sharpTiles[kind] = tile(t.w, KEY_TILE, t.x0);
  });
  const sharp = tapered(SHARP_R, SHARP_TOP);
  const discPts = circlePoints(SHARP_DISC_R);
  SHARPS.forEach((s) => {
    const g = key(s.x, s.z);
    addCap(g, sharpTiles[s.kind]);
    addCap(g, sharp);
    g.add(discAt(SHARP_DISC_R, SHARP_TOP + 0.05, whiteFill));
    g.add(loopAt(discPts, SHARP_TOP + 0.08, line));
  });

  /* 14 white keys: tall tile with a raised pill */
  const wk = WHITE_KEYS[0];
  const whiteTile = tile(wk.w, wk.d);
  const pillGeo = new THREE.ExtrudeGeometry(roundedRect(WHITE_PILL.w, WHITE_PILL.d, WHITE_PILL.w / 2), {
    depth: WHITE_TOP - TILE_TOP,
    bevelEnabled: false,
    curveSegments: 8,
  });
  pillGeo.rotateX(-Math.PI / 2);
  pillGeo.translate(0, TILE_TOP, 0);
  const pill = { geo: pillGeo, edges: new THREE.EdgesGeometry(pillGeo, 30) };
  WHITE_KEYS.forEach((k) => {
    const g = key(k.x, k.z);
    addCap(g, whiteTile);
    addCap(g, pill);
  });

  return root;
};

/* ----------------------------------------------------------------- plate */

export const plate = () => {
  const holes = [];

  // keys in rows 0-1 (mic, chat, metronome, com) get their own tile cutouts
  ROUND_KEYS.filter((k) => k.row < 2).forEach((k) =>
    holes.push(holeRounded(KEY_TILE + 2 * HOLE_GAP, KEY_TILE + 2 * HOLE_GAP, KEY_TILE_R + HOLE_GAP, k.x, k.z)),
  );
  // rows 2-5 are tiles end to end (function keys, sharps, white keys), so they share
  // one cutout the size of the grid, as in the Figma render
  holes.push(
    holeRounded(
      COLS * CELL,
      (ROWS - 2) * CELL,
      KEY_TILE_R + HOLE_GAP,
      edgeX(0) + (COLS * CELL) / 2,
      edgeZ(2) + ((ROWS - 2) * CELL) / 2,
    ),
  );
  // the four encoder tiles share one cutout, like the keys: tiles end to end with thin gaps
  holes.push(
    holeRounded(
      3 * 2 * CELL + ENCODER_TILE + 2 * HOLE_GAP,
      ENCODER_TILE + 2 * HOLE_GAP,
      KEY_TILE_R + HOLE_GAP,
      (ENCODERS[0].x + ENCODERS[3].x) / 2,
      ENCODERS[0].z,
    ),
  );
  holes.push(holeCircle(MASTER_KNOB.r + 1.9, MASTER_KNOB.x, MASTER_KNOB.z));
  holes.push(holeRect(SPEAKER.w - 2, SPEAKER.d - 2, SPEAKER.x, SPEAKER.z));
  holes.push(holeRect(DISPLAY.w - 2, DISPLAY.d - 2, DISPLAY.x, DISPLAY.z));

  // own extrusion (not helpers.slab) so circular holes get 24 points, matching the caps
  const shape = roundedRect(W - 6, D - 6, 6);
  holes.forEach((h) => shape.holes.push(h));

  if (isPolished()) {
    const pg = new THREE.Group();
    pg.add(solid(extrudeUp(shape, PLATE_T, 0, 0.4), BG, { role: 'body' }));
    // near-black inner frame, hidden inside the plate and seen through the cutouts
    pg.add(slab(W - 8, D - 8, 5, 0.3, 0, 0.3, 0, BG, [], { role: 'well' }));
    return pg;
  }

  const geo = new THREE.ExtrudeGeometry(shape, { depth: PLATE_T, bevelEnabled: false, curveSegments: 12 });
  geo.rotateX(-Math.PI / 2);

  const g = new THREE.Group();
  g.add(solid(geo, BG));
  return g;
};

/* ------------------------------------------------------------------- pcb */

function pcbPolished() {
  const g = new THREE.Group();
  g.add(slab(W - 10, D - 8, 5, PCB_T, 0, 0, 0, BG, [], { role: 'pcb', bevel: 0.3 }));

  const metal = polishedMat('metal');
  const pad = (geo, x, z) => {
    const m = new THREE.Mesh(geo, metal);
    m.position.set(x, PCB_T, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  };
  const cyl = (r, h) => {
    const geo = new THREE.CylinderGeometry(r, r, h, 20);
    geo.translate(0, h / 2, 0);
    return geo;
  };

  const roundPad = cyl(2.6, PAD_H);
  const sharpPad = cyl(3.0, PAD_H);
  const whitePad = new THREE.BoxGeometry(7, PAD_H, 12);
  whitePad.translate(0, PAD_H / 2, 0);
  const encPad = cyl(6.5, 0.4);
  const masterPad = cyl(3.8, 0.4);

  ROUND_KEYS.forEach((k) => pad(roundPad, k.x, k.z));
  SHARPS.forEach((s) => pad(sharpPad, s.x, s.z));
  WHITE_KEYS.forEach((k) => pad(whitePad, k.x, k.z));
  ENCODERS.forEach((e) => pad(encPad, e.x, e.z));
  pad(masterPad, MASTER_KNOB.x, MASTER_KNOB.z);

  g.add(boxAt(22, 1.4, 5, -75, PCB_T, 40, BG, { role: 'chip' }));
  g.add(boxAt(18, 0.3, 6, -75, PCB_T + 1.4, 43, BG, { role: 'rubber' }));
  return g;
}

export const pcb = () => {
  if (isPolished()) return pcbPolished();
  const g = new THREE.Group();
  g.add(slab(W - 10, D - 8, 5, PCB_T, 0, 0, 0, BG));

  const fill = fillMat(BG);
  const line = lineMat();

  const pad = (geo, x, z) => {
    const edges = pad.cache.get(geo) || new THREE.EdgesGeometry(geo, 30);
    pad.cache.set(geo, edges);
    const m = new THREE.Mesh(geo, fill);
    const l = new THREE.LineSegments(edges, line);
    m.position.set(x, PCB_T, z);
    l.position.copy(m.position);
    g.add(m, l);
  };
  pad.cache = new Map();

  const cyl = (r, h) => {
    const geo = new THREE.CylinderGeometry(r, r, h, 20);
    geo.translate(0, h / 2, 0);
    return geo;
  };

  // one shared geometry per pad type
  const roundPad = cyl(2.6, PAD_H);
  const sharpPad = cyl(3.0, PAD_H);
  const whitePad = new THREE.BoxGeometry(7, PAD_H, 12);
  whitePad.translate(0, PAD_H / 2, 0);
  const encPad = cyl(6.5, 0.4);
  const masterPad = cyl(3.8, 0.4);

  ROUND_KEYS.forEach((k) => pad(roundPad, k.x, k.z));
  SHARPS.forEach((s) => pad(sharpPad, s.x, s.z));
  WHITE_KEYS.forEach((k) => pad(whitePad, k.x, k.z));
  ENCODERS.forEach((e) => pad(encPad, e.x, e.z));
  pad(masterPad, MASTER_KNOB.x, MASTER_KNOB.z);

  // ribbon connector near the front left, with a flat ribbon running to the front edge
  g.add(boxAt(22, 1.4, 5, -75, PCB_T, 40, BG));
  g.add(boxAt(18, 0.3, 6, -75, PCB_T + 1.4, 43, BG));

  return g;
};
