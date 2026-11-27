import {
  THREE,
  BG,
  boxAt,
  cylAt,
  slab,
  holeCircle,
  holeRounded,
  roundedRect,
  solid,
  lineMat,
} from './helpers.js';
import { isPolished } from './look.js';
import {
  SPEAKER,
  DISPLAY,
  MASTER_KNOB,
  ENCODERS,
  ENCODER_KNOB_R,
  ENCODER_RING_R,
  ENCODER_RING_W,
  ENCODER_TILE,
  KEY_TILE_R,
} from './layout.js';

/*
 * Top group: film, display (+ speaker), encoders (+ master knob).
 * Every builder returns a Group with its origin at the part underside, X/Z in
 * device coordinates, Y up.
 */

const DISPLAY_H = 1.6; // bezel / speaker slab height
const ENC_BASE_H = 1.8; // flush with the top plate: the cap sits on this
const ENC_RING_H = 2.0; // thin ring, a hair proud of the plate
const ENC_KNOB_H = 5.2; // knob height above the base
const MASTER_BASE_H = 1.6;
const MASTER_KNOB_H = 3.0;

/* ------------------------------------------------------------------- film */

/** Polished protector sheet: clear glossy glass, never casts a shadow. */
function filmPolished() {
  const g = new THREE.Group();
  const { x, z, w, d } = DISPLAY;
  g.add(slab(w, d, 2, 0.15, x, 0, z, BG, [], { role: 'glass', bevel: 0.06 }));

  const tabX = x + w / 2 - 9;
  const tabZ = z - d / 2 - 0.5;
  g.add(slab(10, 5, 1.5, 0.15, tabX, 0, tabZ, BG, [], { role: 'glass', bevel: 0.06 }));

  // a see-through sheet should not shade the screen below it
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = false;
  });
  return g;
}

export const film = () => {
  if (isPolished()) return filmPolished();
  const g = new THREE.Group();
  const { x, z, w, d } = DISPLAY;

  // protector sheet
  g.add(slab(w, d, 2, 0.15, x, 0, z, BG, [], { opacity: 0.1, lineOpacity: 0.6 }));

  // pull tab sticking out past the back edge, right-hand end
  const tabW = 10;
  const tabD = 5;
  const tabX = x + w / 2 - 9;
  const tabZ = z - d / 2 - 0.5;
  g.add(slab(tabW, tabD, 1.5, 0.15, tabX, 0, tabZ, BG, [], { opacity: 0.2, lineOpacity: 0.8 }));

  // two sheen strokes
  const y = 0.2;
  const pts = [
    x - 14, y, z + 9, x - 6, y, z - 9,
    x - 2, y, z + 9, x + 3, y, z - 2,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(geo, lineMat(0.5)));

  return g;
};

/* ---------------------------------------------------------------- display */

/** Tape-UI screen texture, light-grey line art on dark. Null without a DOM. */
function screenTexture(aspect) {
  if (typeof document === 'undefined') return null;
  const H = 500;
  const W = Math.round(H * aspect);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  g.fillStyle = '#101010';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#d6d6d6';
  g.fillStyle = '#d6d6d6';
  g.lineWidth = 5;
  g.lineCap = 'round';

  // reels with spokes
  const ry = H * 0.4;
  const rr = H * 0.25;
  [W * 0.27, W * 0.73].forEach((rx, i) => {
    g.beginPath();
    g.arc(rx, ry, rr, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(rx, ry, rr * 0.22, 0, Math.PI * 2);
    g.stroke();
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3 + (i ? 0.5 : 0);
      g.beginPath();
      g.moveTo(rx + Math.cos(a) * rr * 0.22, ry + Math.sin(a) * rr * 0.22);
      g.lineTo(rx + Math.cos(a) * rr * 0.95, ry + Math.sin(a) * rr * 0.95);
      g.stroke();
    }
  });

  // tape path: down from each reel, across the bottom
  const by = H * 0.74;
  g.beginPath();
  g.moveTo(W * 0.27 - rr, ry);
  g.lineTo(W * 0.27 - rr, by);
  g.lineTo(W * 0.73 + rr, by);
  g.lineTo(W * 0.73 + rr, ry);
  g.stroke();

  // '4' box
  const bw = W * 0.08;
  const bh = H * 0.2;
  g.strokeRect(W / 2 - bw / 2, H * 0.14, bw, bh);
  g.font = `bold ${Math.round(bh * 0.75)}px monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('4', W / 2, H * 0.14 + bh / 2 + 3);

  // clock
  g.font = `${Math.round(H * 0.15)}px monospace`;
  g.fillText('12:50:20', W / 2, H * 0.6);

  // timeline ticks
  const ty = H * 0.9;
  g.lineWidth = 3;
  for (let i = 0; i <= 40; i++) {
    const tx = W * 0.08 + (i / 40) * W * 0.84;
    const big = i % 5 === 0;
    g.beginPath();
    g.moveTo(tx, ty);
    g.lineTo(tx, ty + (big ? H * 0.07 : H * 0.035));
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Circular field of dot holes in hex packing, clipped to a circle. */
function speakerHoles(pitch = 2.4, holeR = 0.7, fieldR = 12.2) {
  const holes = [];
  const rowPitch = pitch * Math.sin(Math.PI / 3);
  for (let row = -6; row <= 6; row++) {
    const z = row * rowPitch;
    const off = row % 2 ? pitch / 2 : 0;
    for (let x = -pitch * 6 + off; x <= pitch * 6; x += pitch) {
      if (Math.hypot(x, z) <= fieldR) holes.push(holeCircle(holeR, x, z));
    }
  }
  return holes;
}

/* Figma 'Screen' frame (321 x 159), exported at 2x. Cached across rebuilds. */
const SCREEN_ASPECT = 321 / 159;
const SCREEN_CORNER_R = 0.8; // corner radius of the screen art, in model units
let screenPng = null;
let screenPngWaiting = null; // callbacks queued while the PNG loads

/** Call `onLoad(texture)` once the Figma screen artwork is available. */
function withScreenPng(onLoad) {
  if (screenPng) {
    onLoad(screenPng);
    return;
  }
  if (typeof document === 'undefined') return;
  if (screenPngWaiting) {
    screenPngWaiting.push(onLoad);
    return;
  }
  screenPngWaiting = [onLoad];
  new THREE.TextureLoader().load(
    new URL('../assets/top/screen.png', import.meta.url).href,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      screenPng = tex;
      const waiting = screenPngWaiting;
      screenPngWaiting = null;
      waiting.forEach((cb) => cb(tex));
    },
    undefined,
    () => {
      screenPngWaiting = null; // keep the canvas fallback, retry on next build
    },
  );
}

/*
 * Polished display: tile bezel with a rounded cut-out, a near-black well inside
 * it, and the Figma screen art on top. Speaker is a tile with a hex hole field
 * over a dark floor. Part height stays DISPLAY_H.
 */
function displayPolished() {
  const g = new THREE.Group();

  // speaker: tile with holes (small bevel, it also grows the holes), dark floor under it
  g.add(
    slab(SPEAKER.w - 2.6, SPEAKER.d - 2.6, 3, 0.6, SPEAKER.x, 0.2, SPEAKER.z, BG, [], { role: 'well' }),
  );
  g.add(
    slab(SPEAKER.w - 2, SPEAKER.d - 2, 3, DISPLAY_H, SPEAKER.x, 0, SPEAKER.z, BG, speakerHoles(), {
      role: 'tile',
      bevel: 0.2,
    }),
  );

  const { x, z, w, d } = DISPLAY;

  // glass size follows the Figma aspect ratio, fitted to the display width
  const sw = 51.2;
  const sd = sw / SCREEN_ASPECT;
  const fw = 52.8; // cut-out in the bezel (the bevel widens it a little at the top)
  const fd = 26.6;

  // display bezel tile with a cut-out
  g.add(
    slab(w - 2, d - 2, 2.5, DISPLAY_H, x, 0, z, BG, [holeRounded(fw, fd, 1.2, 0, 0)], {
      role: 'tile',
      bevel: 0.4,
    }),
  );

  // dark well / frame around the glass, sits just under the bezel top
  g.add(slab(fw + 0.4, fd + 0.4, 1.3, 1.2, x, 0.2, z, BG, [], { role: 'well' }));

  // glass / screen: Figma art once loaded, canvas art until then
  const geo = new THREE.PlaneGeometry(sw, sd);
  geo.rotateX(-Math.PI / 2);
  geo.translate(x, 1.42, z);
  const fallback = screenTexture(sw / sd);
  const mat = new THREE.MeshBasicMaterial({
    color: fallback ? 0xffffff : 0x101010,
    map: fallback,
    toneMapped: false, // keep the screen bright under ACES
    alphaTest: 0.5, // the PNG has rounded, transparent corners
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  withScreenPng((tex) => {
    mat.color.setHex(0xffffff);
    mat.map = tex;
    mat.needsUpdate = true;
    if (fallback && fallback !== tex) fallback.dispose();
  });
  const screen = new THREE.Mesh(geo, mat);
  screen.castShadow = false;
  screen.receiveShadow = true;
  g.add(screen);

  return g;
}

export const display = () => {
  if (isPolished()) return displayPolished();
  const g = new THREE.Group();

  // speaker
  g.add(slab(SPEAKER.w - 2, SPEAKER.d - 2, 3, DISPLAY_H, SPEAKER.x, 0, SPEAKER.z, BG, speakerHoles()));

  // display bezel
  const { x, z, w, d } = DISPLAY;
  g.add(slab(w - 2, d - 2, 2.5, DISPLAY_H, x, 0, z, BG));

  // glass / screen: same Figma art, size and rounded corners as the polished style
  // (canvas art until the PNG has loaded)
  const sw = 51.2;
  const sd = sw / SCREEN_ASPECT;
  const geo = new THREE.PlaneGeometry(sw, sd);
  geo.rotateX(-Math.PI / 2);
  geo.translate(x, DISPLAY_H + 0.03, z);
  const fallback = screenTexture(SCREEN_ASPECT);
  const mat = new THREE.MeshBasicMaterial({
    color: fallback ? 0xffffff : 0x101010,
    map: fallback,
    alphaTest: 0.5, // the PNG has rounded, transparent corners
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  withScreenPng((tex) => {
    mat.color.setHex(0xffffff);
    mat.map = tex;
    mat.needsUpdate = true;
    if (fallback && fallback !== tex) fallback.dispose();
  });
  g.add(new THREE.Mesh(geo, mat));

  // hairline outline that follows the rounded corners
  const outline = roundedRect(sw, sd, SCREEN_CORNER_R)
    .getPoints(6)
    .map((p) => new THREE.Vector3(p.x + x, DISPLAY_H + 0.06, -p.y + z));
  g.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(outline), lineMat()));

  return g;
};

/* --------------------------------------------------------------- encoders */

/** Flat ring (annulus) extruded upward, smooth outline. */
function ringSolid(outerR, innerR, h) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  if (isPolished()) {
    // dark metal bezel with softened edges; total height stays h
    const b = 0.3;
    const pg = new THREE.ExtrudeGeometry(shape, {
      depth: h - 2 * b,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelOffset: -b,
      bevelSegments: 3,
      curveSegments: 32,
    });
    pg.rotateX(-Math.PI / 2);
    pg.translate(0, b, 0);
    return solid(pg, BG, { role: 'ring' });
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 20 });
  geo.rotateX(-Math.PI / 2);
  return solid(geo, BG);
}

/**
 * Polished knob cap: lathe profile with a rounded top edge and a very shallow
 * dome. Axis on the origin, y from 0 to h.
 */
function capGeometry(r, h) {
  const fr = Math.min(1.4, r * 0.3); // top-edge fillet radius
  const rise = 0.2; // dome rise over the flat top
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(r, 0), new THREE.Vector2(r, h - rise - fr)];
  const cy = h - rise - fr;
  for (let i = 1; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r - fr + Math.cos(a) * fr, cy + Math.sin(a) * fr));
  }
  const inner = r - fr;
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    pts.push(new THREE.Vector2(inner * (1 - t), h - rise + rise * (1 - (1 - t) * (1 - t))));
  }
  return new THREE.LatheGeometry(pts, 56);
}

/** Polished spinning knob: ring-role shaft, domed coloured cap, dark inlaid indicator. */
function knobGroupPolished(r, baseH, h, role, barLen) {
  const k = new THREE.Group();
  k.add(cylAt(r * 0.35, baseH, 0, 0, 0, BG, 20, { role: 'ring' })); // shaft through the ring
  const cap = capGeometry(r, h);
  cap.translate(0, baseH, 0);
  k.add(solid(cap, BG, { role }));
  const bar = new THREE.Group();
  bar.add(boxAt(r * 0.13, 0.5, barLen, 0, baseH + h - 0.47, 0, BG, { role: 'keyDark' }));
  bar.rotation.y = Math.PI / 4; // angled indicator bar
  k.add(bar);
  k.userData.action = 'spin';
  return k;
}

/** Spinning knob: shaft + coloured cap, origin on the knob axis. */
function knobGroup(r, baseH, h, color, barLen, role) {
  if (isPolished()) return knobGroupPolished(r, baseH, h, role, barLen);
  const k = new THREE.Group();
  k.add(cylAt(r * 0.35, baseH, 0, 0, 0, BG, 20)); // shaft through the ring
  k.add(cylAt(r, h, 0, baseH, 0, color, 40));
  const bar = new THREE.Group();
  bar.add(boxAt(r * 0.13, 0.3, barLen, 0, baseH + h, 0, BG));
  bar.rotation.y = Math.PI / 4; // angled indicator bar
  k.add(bar);
  k.userData.action = 'spin';
  return k;
}

const ENCODER_ROLES = ['knobBlue', 'knobGreen', 'knobWhite', 'knobOrange'];

/**
 * Master knob: a flat cap with a small round dimple as its indicator (no bar), as in
 * the Figma render. The dimple sits low and to the left of centre and turns with the
 * knob. Origin on the knob axis.
 */
function masterKnobGroup(r, baseH, h) {
  const k = new THREE.Group();
  const DX = -1.2;
  const DZ = 2.0;
  const DR = 1.0;
  if (isPolished()) {
    k.add(cylAt(r * 0.35, baseH, 0, 0, 0, BG, 20, { role: 'ring' }));
    const cap = capGeometry(r, h);
    cap.translate(0, baseH, 0);
    k.add(solid(cap, BG, { role: 'knobMaster' }));
    const dimple = new THREE.CylinderGeometry(DR, DR, 0.1, 24);
    dimple.translate(DX, baseH + h + 0.06, DZ);
    k.add(solid(dimple, BG, { role: 'key', tint: 0xc2c2cc }));
  } else {
    k.add(cylAt(r * 0.35, baseH, 0, 0, 0, BG, 20));
    k.add(cylAt(r, h, 0, baseH, 0, 0xb8b8b8, 40));
    const pts = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      pts.push(new THREE.Vector3(DX + Math.cos(a) * DR, baseH + h + 0.05, DZ + Math.sin(a) * DR));
    }
    k.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), lineMat()));
  }
  k.userData.action = 'spin';
  return k;
}

export const encoders = () => {
  const g = new THREE.Group();

  ENCODERS.forEach((e, i) => {
    const unit = new THREE.Group();
    // own square tile, flush with the plate top and separated from its neighbours by a
    // thin gap, as in the Figma render
    unit.add(slab(ENCODER_TILE, ENCODER_TILE, KEY_TILE_R, ENC_BASE_H, 0, 0, 0, BG, [], { role: 'tile', bevel: 0.3 }));
    unit.add(ringSolid(ENCODER_RING_R, ENCODER_RING_R - ENCODER_RING_W, ENC_RING_H));
    unit.add(knobGroup(ENCODER_KNOB_R, ENC_BASE_H, ENC_KNOB_H, e.color, ENCODER_KNOB_R * 1.2, ENCODER_ROLES[i]));
    unit.position.set(e.x, 0, e.z);
    g.add(unit);
  });

  // small master knob
  const m = new THREE.Group();
  if (isPolished()) {
    // shallow recess, a touch larger than the cap and offset down-right so only a
    // crescent of its wall shows, as in the Figma render
    m.add(cylAt(MASTER_KNOB.r + 0.9, MASTER_BASE_H, 0.6, 0, 0.6, BG, 40, { role: 'tile', tint: 0xa9a9b6 }));
  } else {
    m.add(ringSolid(MASTER_KNOB.r + 1.6, MASTER_KNOB.r + 0.4, MASTER_BASE_H));
  }
  m.add(masterKnobGroup(MASTER_KNOB.r, MASTER_BASE_H, MASTER_KNOB_H));
  m.position.set(MASTER_KNOB.x, 0, MASTER_KNOB.z);
  g.add(m);

  return g;
};
