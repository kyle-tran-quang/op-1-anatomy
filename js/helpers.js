import * as THREE from 'three';
import { isPolished, polishedMat } from './look.js';

/*
 * Shared geometry helpers for the OP-1 builders.
 *
 * Conventions
 *  - Y is up, X runs along the length (282 mm), Z along the depth (102 mm).
 *    +Z is the front edge (the player's side), -Z is the back.
 *  - Every builder returns a Group whose origin sits at the underside of the
 *    part. X/Z are in device coordinates, so a part keeps its own position on
 *    the device when it is lifted straight up.
 *  - Units are roughly millimetres. The model is simplified, not CAD.
 *
 * Look: pure line art. Faces are filled with the page colour so lines behind
 * them are hidden, and every edge is drawn as a white hairline.
 */

export { THREE };

export const BG = 0x353535; // must match --paper in styles.css
export const LINE = 0xf4f4f4;

export function fillMat(color, opacity = 1) {
  const m = new THREE.MeshBasicMaterial({
    color,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  if (opacity < 1) {
    m.transparent = true;
    m.opacity = opacity;
  }
  return m;
}

export function lineMat(opacity = 1, color = LINE) {
  const m = new THREE.LineBasicMaterial({ color });
  if (opacity < 1) {
    m.transparent = true;
    m.opacity = opacity;
  }
  return m;
}

/**
 * Mesh + hairline edge overlay.
 *
 * Style aware: in the polished style the hairlines are dropped and the mesh gets
 * a physically based material for `role` (see look.js ROLES, default 'body'),
 * with shadows on. `color` is ignored in polished mode unless `tint` is given.
 * Pass `polished: false` to hide a piece (for example a decal) in polished mode.
 */
export function solid(
  geo,
  color = BG,
  { edges = true, angle = 30, opacity = 1, lineOpacity = 1, role = 'body', tint, polished = true } = {},
) {
  const g = new THREE.Group();
  if (isPolished()) {
    if (!polished) return g;
    const mesh = new THREE.Mesh(geo, polishedMat(role, { opacity, color: tint }));
    mesh.castShadow = opacity >= 0.5;
    mesh.receiveShadow = true;
    g.add(mesh);
    return g;
  }
  g.add(new THREE.Mesh(geo, fillMat(color, opacity)));
  if (edges) g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, angle), lineMat(lineOpacity)));
  return g;
}

export function boxAt(w, h, d, x, y, z, color, opts) {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(x, y + h / 2, z);
  return solid(geo, color, opts);
}

export function cylAt(r, h, x, y, z, color, seg = 28, opts) {
  const geo = new THREE.CylinderGeometry(r, r, h, seg);
  geo.translate(x, y + h / 2, z);
  return solid(geo, color, opts);
}

/** Cylinder lying along Z (for jacks). */
export function cylZ(r, len, x, y, zc, color, opts) {
  const geo = new THREE.CylinderGeometry(r, r, len, 20);
  geo.rotateX(Math.PI / 2);
  geo.translate(x, y, zc);
  return solid(geo, color, opts);
}

export function roundedRect(w, d, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r);
  s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d);
  s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/*
 * Holes. Shapes live in XY and are extruded then rotated up, which maps shape
 * y to world -z, so holes are given in world (x, z) and negated here.
 */
export function holeRect(w, d, x, z) {
  const cy = -z;
  const p = new THREE.Path();
  p.moveTo(x - w / 2, cy - d / 2);
  p.lineTo(x - w / 2, cy + d / 2);
  p.lineTo(x + w / 2, cy + d / 2);
  p.lineTo(x + w / 2, cy - d / 2);
  p.closePath();
  return p;
}

export function holeCircle(r, x, z) {
  const p = new THREE.Path();
  p.absarc(x, -z, r, 0, Math.PI * 2, true);
  return p;
}

/** Rounded-rectangle hole, same (x, z) convention as holeRect. */
export function holeRounded(w, d, r, x, z) {
  const cy = -z;
  const x0 = x - w / 2;
  const y0 = cy - d / 2;
  const p = new THREE.Path();
  p.moveTo(x0 + r, y0);
  p.lineTo(x0 + w - r, y0);
  p.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
  p.lineTo(x0 + w, y0 + d - r);
  p.quadraticCurveTo(x0 + w, y0 + d, x0 + w - r, y0 + d);
  p.lineTo(x0 + r, y0 + d);
  p.quadraticCurveTo(x0, y0 + d, x0, y0 + d - r);
  p.lineTo(x0, y0 + r);
  p.quadraticCurveTo(x0, y0, x0 + r, y0);
  return p;
}

/**
 * Extrude a shape that lives in the XZ plane upward by h.
 *
 * `bevel` softens the top and bottom edges in the polished style only (line
 * style stays crisp). The outline and total height h are preserved: the bevel
 * eats into the extrusion rather than growing it.
 */
export function extrudeUp(shape, h, y0 = 0, bevel = 0) {
  const b = isPolished() ? Math.min(bevel, h / 2 - 0.01) : 0;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: b > 0 ? h - 2 * b : h,
    bevelEnabled: b > 0,
    bevelThickness: b,
    bevelSize: b,
    bevelOffset: -b,
    bevelSegments: 3,
    curveSegments: isPolished() ? 12 : 5,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y0 + b, 0);
  return geo;
}

/**
 * Rounded slab. `opts` are solid() options; `opts.bevel` (polished only) is the
 * edge bevel in model units.
 */
export function slab(w, d, r, h, x, y, z, color, holes = [], opts) {
  const shape = roundedRect(w, d, r);
  holes.forEach((hole) => shape.holes.push(hole));
  const geo = extrudeUp(shape, h, 0, opts?.bevel ?? 0);
  geo.translate(x, y, z);
  return solid(geo, color, opts);
}

/**
 * Flat decal lying on a horizontal surface, lifted a hair above it. Hidden in the
 * polished style unless `opts.polished` is true (give it a role then).
 */
export function decal(w, d, x, y, z, color, opts) {
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  geo.translate(x, y + 0.03, z);
  return solid(geo, color, { polished: false, ...opts });
}
