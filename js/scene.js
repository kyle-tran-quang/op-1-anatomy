import * as THREE from 'three';
import { BUILDERS } from './geometry.js';
import { PARTS, PART_ORDER } from './parts.js';
import * as look from './look.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const approach = (cur, target, dt, k) => cur + (target - cur) * (1 - Math.exp(-k * dt));
const rad = (d) => (d * Math.PI) / 180;

const HOME_AZ = 45;
const HOME_EL = 30;
const STAGGER = 0.07;
const EXPLODE_SECONDS = 1.6;
const DIM = 0.2;
const PRESS_SECONDS = 0.32;
const SPIN_SECONDS = 0.55;
const AXIS_COLOR = { line: 0xf4f4f4, polished: 0x8a8a96 };

/* dashed assembly axes: [x, z, top part] drawn from the shell up to that part */
const AXES = [
  [-121.3, -30.8, 'display'], // speaker
  [-134, 34, 'plate'],
  [136, 40, 'plate'],
  [136, -44, 'plate'],
  [-75, -46, 'film'], // display corners
  [-13.5, -46, 'film'],
  [1.9, -30.8, 'encoders'], // encoders
  [32.7, -30.8, 'encoders'],
  [63.5, -30.8, 'encoders'],
  [94.3, -30.8, 'encoders'],
  [0, -32, 'io'], // mounting holes
  [0, 32, 'io'],
];

/**
 * Imperative three.js scene. The DOM around it talks to this class through the
 * small public API in the middle of the file.
 */
export class OpScene {
  constructor(canvas, { onChange, onFrame, style = 'line' } = {}) {
    this.canvas = canvas;
    this.onChange = onChange ?? (() => {});
    this.onFrame = onFrame ?? (() => {});

    this.mode = 'assembled'; // assembled | exploded | detail
    this.selected = null;
    this.hovered = null;

    this.E = 0; // explode progress 0..1
    this.cam = { az: HOME_AZ, el: HOME_EL, vh: 280, tx: 0, ty: 8, tz: 0, cy: 0.5 };
    this.camTarget = { az: HOME_AZ, el: HOME_EL };
    this.lift = 0;
    this.width = 1;
    this.height = 1;
    this.actions = [];

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2400);

    // render style: must be applied before the parts are built
    this.style = style === 'polished' ? 'polished' : 'line';
    look.setStyle(this.style);
    this.stage = this.style === 'polished' ? look.installPolishedStage(this.scene, this.renderer) : null;

    this.parts = {};
    this.buildParts();
    this.buildAxes();

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.drag = null;
    this.canvas.style.cursor = 'grab'; // assembled view can be turned

    this.bindEvents();
    this.resize();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  /* ---------------------------------------------------------------- build */

  buildParts() {
    PART_ORDER.forEach((key, rank) => {
      this.parts[key] = this.buildPart(key, rank);
    });
  }

  /** Build one part's group, add it to the scene and collect its bookkeeping. */
  buildPart(key, rank) {
    const meta = PARTS[key];
    look.resetMaterials(); // materials must not be shared across parts
    const group = BUILDERS[key]();
    group.position.y = meta.asmY;
    this.scene.add(group);

    const materials = new Set();
    const pickables = [];
    group.traverse((o) => {
      if (o.isMesh) pickables.push(o);
      const m = o.material;
      if (m && !materials.has(m)) {
        m.userData.baseOpacity = m.opacity;
        m.userData.baseTransparent = m.transparent;
        materials.add(m);
      }
    });

    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    center.y -= meta.asmY; // relative to the group origin so it can be reused at any height

    return {
      key,
      meta,
      rank,
      group,
      materials: [...materials],
      pickables,
      center,
      size,
      opacity: 1,
    };
  }

  /** Remove a part from the scene, freeing geometries and materials (not shared textures). */
  disposePart(p) {
    this.scene.remove(p.group);
    p.group.traverse((o) => o.geometry?.dispose());
    p.materials.forEach((m) => m.dispose());
  }

  buildAxes() {
    this.axes = AXES.map(([x, z, top]) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x, 16, z),
        new THREE.Vector3(x, PARTS[top].expY + 1, z),
      ]);
      const line = new THREE.Line(
        geo,
        new THREE.LineDashedMaterial({
          color: AXIS_COLOR[this.style],
          dashSize: 2.6,
          gapSize: 2.6,
          transparent: true,
          opacity: 0,
        }),
      );
      line.computeLineDistances();
      this.scene.add(line);
      return line;
    });
  }

  /* --------------------------------------------------------------- events */

  bindEvents() {
    const c = this.canvas;
    this.onDown = (e) => {
      this.drag = { x: e.clientX, y: e.clientY, moved: 0 };
      c.setPointerCapture(e.pointerId);
      if (this.mode !== 'exploded') c.style.cursor = 'grabbing';
    };
    this.onMove = (e) => {
      if (this.drag) {
        const dx = e.clientX - this.drag.x;
        const dy = e.clientY - this.drag.y;
        this.drag.moved += Math.abs(dx) + Math.abs(dy);
        this.drag.x = e.clientX;
        this.drag.y = e.clientY;
        // assembled and detail can be turned; the exploded view keeps its defined perspective
        if (this.mode !== 'exploded') this.turn(-dx * 0.4, dy * 0.3);
        return;
      }
      this.updateHover(e);
    };
    this.onUp = (e) => {
      const d = this.drag;
      this.drag = null;
      if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
      if (d && d.moved < 5) this.click(e);
      if (this.mode === 'assembled') c.style.cursor = 'grab';
      else if (this.mode === 'detail') this.updateHover(e);
    };
    this.onLeave = () => this.setHover(null);
    c.addEventListener('pointerdown', this.onDown);
    c.addEventListener('pointermove', this.onMove);
    c.addEventListener('pointerup', this.onUp);
    c.addEventListener('pointerleave', this.onLeave);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(c.parentElement);
  }

  aim(e) {
    const r = this.canvas.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
  }

  /** Nearest part under the pointer (assembled and exploded views). */
  pick(e) {
    if (this.mode === 'detail') return null;
    this.aim(e);
    const all = PART_ORDER.flatMap((k) => this.parts[k].pickables);
    const hit = this.raycaster.intersectObjects(all, false)[0];
    if (!hit) return null;
    return PART_ORDER.find((k) => this.parts[k].pickables.includes(hit.object)) ?? null;
  }

  /** Pressable key or spinnable knob under the pointer in the detail view. */
  pickAction(e) {
    if (this.mode !== 'detail') return null;
    this.aim(e);
    const hit = this.raycaster.intersectObjects(this.parts[this.selected].pickables, false)[0];
    for (let o = hit?.object; o; o = o.parent) if (o.userData.action) return o;
    return null;
  }

  updateHover(e) {
    if (this.mode === 'detail') {
      this.canvas.style.cursor = this.pickAction(e) ? 'pointer' : 'grab';
      return;
    }
    this.setHover(this.pick(e));
  }

  setHover(key) {
    if (key === this.hovered) return;
    this.hovered = key;
    this.canvas.style.cursor = this.mode === 'assembled' ? 'grab' : key ? 'pointer' : 'default';
    this.emit();
  }

  click(e) {
    if (this.mode === 'detail') {
      const o = this.pickAction(e);
      if (o) this.actuate(o);
      return;
    }
    const key = this.pick(e);
    if (this.mode === 'assembled') {
      if (key) this.explode();
    } else if (key) {
      this.select(key);
    } else {
      this.collapse();
    }
  }

  resize() {
    const p = this.canvas.parentElement;
    this.width = Math.max(1, p.clientWidth);
    this.height = Math.max(1, p.clientHeight);
    this.renderer.setSize(this.width, this.height, false);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  /* ----------------------------------------------------------- public API */

  emit() {
    this.onChange({ mode: this.mode, selected: this.selected, hovered: this.hovered });
  }

  explode() {
    if (this.mode !== 'assembled') return;
    this.mode = 'exploded';
    // glide back to the defined perspective the short way round
    const c = this.cam;
    c.az = HOME_AZ + ((((c.az - HOME_AZ + 180) % 360) + 360) % 360) - 180;
    this.camTarget.az = HOME_AZ;
    this.camTarget.el = HOME_EL;
    this.canvas.style.cursor = 'default';
    this.emit();
  }

  collapse() {
    if (this.mode === 'detail') this.back();
    this.mode = 'assembled';
    this.hovered = null;
    this.canvas.style.cursor = 'grab';
    this.emit();
  }

  /**
   * Switch render style ('line' | 'polished'). Swaps the lighting stage and
   * rebuilds every part, keeping each part's height and opacity so the switch
   * looks continuous mid-explosion or in the detail view.
   */
  setStyle(style) {
    const next = style === 'polished' ? 'polished' : 'line';
    if (next === this.style) return this.style;
    this.style = next;
    look.setStyle(next);

    this.stage?.dispose();
    this.stage = next === 'polished' ? look.installPolishedStage(this.scene, this.renderer) : null;

    // in-flight key presses / knob spins point at objects that are about to go away
    this.actions = [];
    PART_ORDER.forEach((key, rank) => {
      const old = this.parts[key];
      const part = this.buildPart(key, rank);
      part.group.position.y = old.group.position.y;
      part.opacity = old.opacity;
      this.disposePart(old);
      this.parts[key] = part;
      this.applyLook(part);
    });

    this.axes.forEach((l) => l.material.color.setHex(AXIS_COLOR[next]));
    return this.style;
  }

  select(key) {
    this.mode = 'detail';
    this.selected = key;
    this.hovered = null;
    this.canvas.style.cursor = 'grab';
    this.camTarget.az = HOME_AZ;
    this.camTarget.el = HOME_EL;
    this.emit();
  }

  back() {
    if (this.mode !== 'detail') return;
    this.mode = 'exploded';
    this.selected = null;
    this.canvas.style.cursor = 'default';
    this.camTarget.az = HOME_AZ;
    this.camTarget.el = HOME_EL;
    this.emit();
  }

  /** Rotate the view by degrees (used by drag and Shift+arrows). */
  turn(dAz, dEl) {
    this.camTarget.az += dAz;
    this.camTarget.el = clamp(this.camTarget.el + dEl, 8, 78);
  }

  /** Press a key or turn a knob. */
  actuate(obj) {
    if (this.actions.some((a) => a.obj === obj)) return;
    this.actions.push({
      obj,
      kind: obj.userData.action,
      t: 0,
      y0: obj.position.y,
      r0: obj.rotation.y,
    });
  }

  /** Part-local anchor → pixel position inside the canvas. */
  project(key, anchor) {
    const v = new THREE.Vector3(...anchor);
    this.parts[key].group.localToWorld(v);
    v.project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.width, y: (-v.y * 0.5 + 0.5) * this.height };
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.stage?.dispose();
    this.stage = null;
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('pointermove', this.onMove);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointerleave', this.onLeave);
    this.ro.disconnect();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      const m = o.material;
      if (m) {
        m.map?.dispose();
        m.dispose();
      }
    });
    this.renderer.dispose();
  }

  /* ----------------------------------------------------------------- loop */

  tick = (now) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.onFrame();
    this.raf = requestAnimationFrame(this.tick);
  };

  update(dt) {
    const { mode, selected, hovered } = this;

    // explode progress
    const dir = mode === 'assembled' ? -1 : 1;
    this.E = clamp(this.E + (dir * dt) / EXPLODE_SECONDS, 0, 1);
    const span = 1 - STAGGER * (PART_ORDER.length - 1);

    this.lift = approach(this.lift, mode === 'assembled' && hovered ? 6 : 0, dt, 12);

    PART_ORDER.forEach((key) => {
      const p = this.parts[key];
      const t = ease(clamp((this.E - p.rank * STAGGER) / span, 0, 1));
      let y = p.meta.asmY + (p.meta.expY - p.meta.asmY) * t;
      if (key === 'encoders') y += this.lift * (1 - t);
      p.group.position.y = y;

      let targetOpacity = 1;
      if (mode === 'detail') targetOpacity = key === selected ? 1 : 0;
      else if (mode === 'exploded' && hovered) targetOpacity = key === hovered ? 1 : DIM;
      p.opacity = approach(p.opacity, targetOpacity, dt, 9);
      this.applyLook(p);
    });

    const axisOpacity = mode === 'detail' ? 0 : this.E * (hovered ? 0.25 : 0.55);
    this.axes.forEach((l) => {
      l.material.opacity = approach(l.material.opacity, axisOpacity, dt, 8);
      l.visible = l.material.opacity > 0.01;
    });

    this.updateActions(dt);
    this.updateCamera(dt);
  }

  updateActions(dt) {
    this.actions = this.actions.filter((a) => {
      a.t += dt;
      if (a.kind === 'press') {
        const k = clamp(a.t / PRESS_SECONDS, 0, 1);
        a.obj.position.y = a.y0 - 1.5 * Math.sin(Math.PI * k);
        if (k >= 1) a.obj.position.y = a.y0;
        return k < 1;
      }
      const k = clamp(a.t / SPIN_SECONDS, 0, 1);
      a.obj.rotation.y = a.r0 - (Math.PI / 2) * ease(k);
      return k < 1;
    });
  }

  applyLook(p) {
    const o = p.opacity;
    p.group.visible = o > 0.01;
    p.materials.forEach((m) => {
      m.opacity = m.userData.baseOpacity * o;
      // the OPAQUE shader define depends on `transparent`, so flipping it needs a recompile
      const transparent = m.userData.baseTransparent || o < 0.995;
      if (m.transparent !== transparent) {
        m.transparent = transparent;
        m.needsUpdate = true;
      }
    });
  }

  updateCamera(dt) {
    const c = this.cam;
    const aspect = this.width / this.height;
    let target;

    if (this.mode === 'detail') {
      const p = this.parts[this.selected];
      const diag = Math.hypot(p.size.x, p.size.z);
      target = {
        tx: p.center.x,
        ty: p.meta.expY + p.center.y,
        tz: p.center.z,
        vh: Math.max(diag / (0.56 * aspect), diag + 2 * p.size.y, 70),
        cy: 0.42,
      };
    } else if (this.mode === 'exploded') {
      target = { tx: 0, ty: 112, tz: 0, vh: Math.max(390, 470 / aspect), cy: 0.5 };
    } else {
      target = { tx: 0, ty: 6, tz: 0, vh: Math.max(240, 470 / aspect), cy: 0.5 };
    }

    for (const k of ['tx', 'ty', 'tz', 'vh', 'cy']) c[k] = approach(c[k], target[k], dt, 4.5);
    c.az = approach(c.az, this.camTarget.az, dt, 7);
    c.el = approach(c.el, this.camTarget.el, dt, 7);

    const az = rad(c.az);
    const el = rad(c.el);
    const R = 1000;
    this.camera.position.set(
      c.tx + R * Math.cos(el) * Math.sin(az),
      c.ty + R * Math.sin(el),
      c.tz + R * Math.cos(el) * Math.cos(az),
    );
    this.camera.lookAt(c.tx, c.ty, c.tz);

    const halfW = (c.vh * aspect) / 2;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = c.vh * c.cy;
    this.camera.bottom = -c.vh * (1 - c.cy);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}
