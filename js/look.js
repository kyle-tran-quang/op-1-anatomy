import * as THREE from 'three';

/*
 * Render style layer.
 *
 *   'line'      the original line-art look (flat page-coloured fills + white hairlines)
 *   'polished'  physically based materials, image based light, soft shadows,
 *               modelled on the Figma product render (frosted light-grey body,
 *               black wells, coloured encoders)
 *
 * Builders read the current style at build time. To switch style the scene
 * rebuilds its parts (see OpScene.setStyle), so nothing here is reactive.
 *
 * Contract for geometry builders:
 *   - `isPolished()` tells you which look to build.
 *   - `polishedMat(role, { opacity, color })` returns a MeshPhysicalMaterial for a
 *     named role (see ROLES). Within one part, calls with the same role and
 *     options share an instance. Call `resetMaterials()` before building each
 *     part (the scene does this) so parts never share materials; the scene
 *     fades parts independently by writing material.opacity.
 *   - Polished meshes should set castShadow / receiveShadow (helpers.solid does).
 */

let style = 'line';
export const getStyle = () => style;
export const setStyle = (s) => {
  style = s === 'polished' ? 'polished' : 'line';
};
export const isPolished = () => style === 'polished';

/* ---------------------------------------------------------------- textures */

let noiseTex = null;

/** Fine frosted-metal grain, used as a bump map. Tiles every ~10 units when UVs are in mm. */
export function grainTexture() {
  if (noiseTex || typeof document === 'undefined') return noiseTex;
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const v = 128 + (Math.random() - 0.5) * 120;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // soften a little so it reads as a brushed frost, not static
  g.globalAlpha = 0.5;
  g.filter = 'blur(0.7px)';
  g.drawImage(c, 0, 0);
  noiseTex = new THREE.CanvasTexture(c);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.repeat.set(0.1, 0.1);
  noiseTex.anisotropy = 4;
  return noiseTex;
}

/* ------------------------------------------------------------------- roles */

/*
 * Colours are sampled from the Figma render:
 *   body gradient #DFDFE5 -> #CCCCD6, inner frame #00000B,
 *   encoder caps blue #5BB0E6, green #2DAA5F, white #F4F4F6, orange #E8622A.
 */
const ROLES = {
  // bead-blasted anodised aluminium: shell, plate, tiles. Metal has no diffuse
  // colour, so these read as the environment tinted by `color`.
  body: { color: 0xd2d2dc, roughness: 0.4, metalness: 0.88, envMapIntensity: 1.25, grain: 0.22 },
  tile: { color: 0xd8d8e2, roughness: 0.36, metalness: 0.88, envMapIntensity: 1.25, grain: 0.18 },
  // near-black inner frame / wells behind tiles
  well: { color: 0x00000b, roughness: 0.85, metalness: 0 },
  // key caps: same aluminium, a little smoother, with a thin clear coat
  key: {
    color: 0xe0e0ea,
    roughness: 0.3,
    metalness: 0.8,
    envMapIntensity: 1.3,
    clearcoat: 0.3,
    clearcoatRoughness: 0.35,
    grain: 0.1,
  },
  keyDark: { color: 0x07070c, roughness: 0.3, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.2 },
  // coloured encoder caps
  knobBlue: { color: 0x5bb0e6, roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.25 },
  knobGreen: { color: 0x2daa5f, roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.25 },
  knobWhite: { color: 0xf4f4f6, roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.25 },
  knobOrange: { color: 0xe8622a, roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.25 },
  knobMaster: { color: 0xe8e8ee, roughness: 0.26, metalness: 0.85, envMapIntensity: 1.3, clearcoat: 0.4, clearcoatRoughness: 0.25 },
  // encoder bezel rings and other dark trim
  ring: { color: 0x34343c, roughness: 0.35, metalness: 0.6 },
  // clear screen protector
  glass: { color: 0xffffff, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, opacity: 0.16 },
  // circuit board and parts
  pcb: { color: 0x2c6a52, roughness: 0.5, metalness: 0.1 },
  chip: { color: 0x17171c, roughness: 0.55, metalness: 0.2 },
  metal: { color: 0xc4c4cc, roughness: 0.28, metalness: 0.95 },
  battery: { color: 0x3b3b44, roughness: 0.5, metalness: 0.15 },
  rubber: { color: 0x1e1e24, roughness: 0.9, metalness: 0 },
};

let cache = new Map();

/** Forget cached materials. Call before building each part. */
export function resetMaterials() {
  cache = new Map();
}

export function polishedMat(role = 'body', { opacity = 1, color } = {}) {
  const key = `${role}|${opacity}|${color ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const spec = ROLES[role] ?? ROLES.body;
  const { grain, opacity: roleOpacity, color: roleColor, ...rest } = spec;
  const m = new THREE.MeshPhysicalMaterial({ ...rest, color: color ?? roleColor });
  const o = opacity * (roleOpacity ?? 1);
  if (o < 1) {
    m.transparent = true;
    m.opacity = o;
    m.depthWrite = false;
  }
  if (grain) {
    const t = grainTexture();
    if (t) {
      m.bumpMap = t;
      m.bumpScale = grain;
    }
  }
  cache.set(key, m);
  return m;
}

/* ---------------------------------------------------------------- lighting */

function buildEnvScene() {
  const s = new THREE.Scene();

  // studio dome with a vertical gradient: bright ceiling, mid horizon, dark floor.
  // Brushed metal shows this as a soft sweep across each face.
  const domeGeo = new THREE.SphereGeometry(50, 48, 24);
  const pos = domeGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const stops = [
    [-1, new THREE.Color(0x14141a)],
    [-0.15, new THREE.Color(0x3a3a44)],
    [0.1, new THREE.Color(0x8c8c98)],
    [0.55, new THREE.Color(0xb4b4c0)],
    [1, new THREE.Color(0xe2e2ec)],
  ];
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / 50;
    let k = 1;
    while (k < stops.length - 1 && t > stops[k][0]) k++;
    const [t0, c0] = stops[k - 1];
    const [t1, c1] = stops[k];
    c.copy(c0).lerp(c1, THREE.MathUtils.clamp((t - t0) / (t1 - t0), 0, 1));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  domeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  s.add(new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));

  const panel = (w, h, pos, intensity, tint = 0xffffff) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(tint).multiplyScalar(intensity),
        side: THREE.DoubleSide,
      }),
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(44, 30, [0, 45, 6], 6); // big overhead softbox
  panel(10, 36, [-42, 16, 14], 7, 0xf2f6ff); // tall cool strip, left
  panel(10, 36, [42, 14, -18], 5, 0xfff4e8); // tall warm strip, right back
  panel(60, 5, [0, 8, 46], 3.5); // thin front light bar, gives the long edges a bright line
  panel(60, 5, [0, 8, -46], 2.5); // thin back light bar
  return s;
}

/**
 * Install the polished stage into a scene: environment light, hemisphere fill,
 * one shadow casting key light and a shadow catcher under the device.
 * Returns { dispose }.
 */
export function installPolishedStage(scene, renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = buildEnvScene();
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight(0xf4f4ff, 0x6a6a76, 0.35);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(-120, 340, 180);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera;
  sc.left = -230;
  sc.right = 230;
  sc.top = 230;
  sc.bottom = -230;
  sc.near = 50;
  sc.far = 900;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.4;
  key.shadow.radius = 5;
  scene.add(key);

  const catcher = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ opacity: 0.16 }),
  );
  catcher.position.y = -0.6;
  catcher.receiveShadow = true;
  scene.add(catcher);

  return {
    dispose() {
      scene.remove(hemi, key, catcher);
      key.shadow.map?.dispose();
      catcher.geometry.dispose();
      catcher.material.dispose();
      scene.environment = null;
      envRT.dispose();
      envScene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.shadowMap.enabled = false;
    },
  };
}
