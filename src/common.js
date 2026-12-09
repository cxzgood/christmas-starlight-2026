import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const GOLDEN_ANGLE = 2.399963229728653;

export function V(x = 0, y = 0, z = 0) {
  return new THREE.Vector3(x, y, z);
}

/**
 * Deterministic Mulberry32 PRNG matching procedural tree generation.
 */
export function random(seed = 20261225) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TREE_CONFIG = {
  seed: 20261225,
  height: 6.4,
  radius: 2.55,
  layers: 26,
  branchesPerLayer: 11,
  needleDensity: 1.0,
};

export const THEMES = {
  emerald: {
    id: 'emerald',
    name: '翡翠金',
    needleDeep: new THREE.Color('#0c4f3d'),
    needleMid: new THREE.Color('#259870'),
    needleBright: new THREE.Color('#6fe6ad'),
    frost: new THREE.Color('#dffdf2'),
    bark: new THREE.Color('#5a3c28'),
    ribbonA: new THREE.Color('#ffcf6e'),
    ribbonB: new THREE.Color('#fff2c6'),
    starColor: new THREE.Color('#ffe9a6'),
    groundRing: new THREE.Color('#e8e4ff'),
    auroraA: new THREE.Color('#13c48f'),
    auroraB: new THREE.Color('#2754b5'),
    auroraC: new THREE.Color('#56288f'),
    fogColor: new THREE.Color('#02050d'),
    prismMode: 0,
  },
  diamond: {
    id: 'diamond',
    name: '星钻银',
    needleDeep: new THREE.Color('#1c2d4a'),
    needleMid: new THREE.Color('#5c7fa8'),
    needleBright: new THREE.Color('#b8d8f8'),
    frost: new THREE.Color('#f5fbff'),
    bark: new THREE.Color('#263042'),
    ribbonA: new THREE.Color('#d8eeff'),
    ribbonB: new THREE.Color('#ffffff'),
    starColor: new THREE.Color('#f4f9ff'),
    groundRing: new THREE.Color('#c8dcff'),
    auroraA: new THREE.Color('#18d49b'),
    auroraB: new THREE.Color('#2d4ec2'),
    auroraC: new THREE.Color('#8e32c9'),
    fogColor: new THREE.Color('#02050d'),
    prismMode: 0,
  },
  frost: {
    id: 'frost',
    name: '冰雪蓝',
    needleDeep: new THREE.Color('#0c446e'),
    needleMid: new THREE.Color('#259bd4'),
    needleBright: new THREE.Color('#80e8ff'),
    frost: new THREE.Color('#f0fbff'),
    bark: new THREE.Color('#39465c'),
    ribbonA: new THREE.Color('#70e3ff'),
    ribbonB: new THREE.Color('#e2f9ff'),
    starColor: new THREE.Color('#fff1c7'),
    groundRing: new THREE.Color('#d8f0ff'),
    auroraA: new THREE.Color('#22d3ee'),
    auroraB: new THREE.Color('#1d4ed8'),
    auroraC: new THREE.Color('#4f46e5'),
    fogColor: new THREE.Color('#03091a'),
    prismMode: 0,
  },
  sakura: {
    id: 'sakura',
    name: '樱花粉',
    needleDeep: new THREE.Color('#66203f'),
    needleMid: new THREE.Color('#c44d7e'),
    needleBright: new THREE.Color('#ff9dc5'),
    frost: new THREE.Color('#ffe9f2'),
    bark: new THREE.Color('#4e2d39'),
    ribbonA: new THREE.Color('#ff7eb3'),
    ribbonB: new THREE.Color('#ffe0ee'),
    starColor: new THREE.Color('#ffefc7'),
    groundRing: new THREE.Color('#f6dcf0'),
    auroraA: new THREE.Color('#1fb899'),
    auroraB: new THREE.Color('#6e2f9c'),
    auroraC: new THREE.Color('#cf4c8e'),
    fogColor: new THREE.Color('#090616'),
    prismMode: 0,
  },
  nebula: {
    id: 'nebula',
    name: '星云紫',
    needleDeep: new THREE.Color('#2a1c6b'),
    needleMid: new THREE.Color('#6d46cf'),
    needleBright: new THREE.Color('#bd9bff'),
    frost: new THREE.Color('#84f5ff'),
    bark: new THREE.Color('#3b2a58'),
    ribbonA: new THREE.Color('#65f2ff'),
    ribbonB: new THREE.Color('#e4baff'),
    starColor: new THREE.Color('#fff2b8'),
    groundRing: new THREE.Color('#d2c7ff'),
    auroraA: new THREE.Color('#7c3aed'),
    auroraB: new THREE.Color('#06b6d4'),
    auroraC: new THREE.Color('#c026d3'),
    fogColor: new THREE.Color('#050517'),
    prismMode: 0,
  },
  prism: {
    id: 'prism',
    name: '幻彩流光',
    needleDeep: new THREE.Color('#164a5b'),
    needleMid: new THREE.Color('#38b29b'),
    needleBright: new THREE.Color('#8ff7d4'),
    frost: new THREE.Color('#ffffff'),
    bark: new THREE.Color('#4d3b32'),
    ribbonA: new THREE.Color('#ffd36e'),
    ribbonB: new THREE.Color('#9ff6ff'),
    starColor: new THREE.Color('#fff4c2'),
    groundRing: new THREE.Color('#ffe6fa'),
    auroraA: new THREE.Color('#1ee6b5'),
    auroraB: new THREE.Color('#4d6cff'),
    auroraC: new THREE.Color('#f44fa8'),
    fogColor: new THREE.Color('#040715'),
    prismMode: 1,
  },
};

export const THEME_ORDER = ['emerald', 'diamond', 'frost', 'sakura', 'nebula', 'prism'];

export const AURORA_STYLES = [
  { id: 'curtain', label: '极光·幕帘', name: '冰岛垂幕极光' },
  { id: 'corona', label: '极光·皇冠', name: '穹顶放射极光冕' },
  { id: 'ribbon', label: '极光·丝带', name: '双层横贯光弧' },
  { id: 'pulsating', label: '极光·脉冲', name: '高纬脉冲极光云' },
  { id: 'storm', label: '极光·磁暴', name: '血红地磁风暴 (STEVE)' },
];

export const CODE_SNIPPET = `import { T, V, TAU, random } from './common.js';

export function makeFir(cfg, preview = false) {
  const c = cfg.tree, H = c.height, R = c.radius;
  const r = random(cfg.seed);
  const p = [], traits = [], births = [], tips = [];
  const density = c.needleDensity * (preview ? 0.45 : 1);

  function grain(v, birth, anchor, material, light) {
    p.push(v.x, v.y, v.z);
    births.push(birth, anchor);
    traits.push(material, light, r(), r());
  }

  for (let i = 0; i < Math.ceil(3900 * density); i++) {
    const h = r(), a = r() * TAU;
    const width = 0.081 * (1 - h) + 0.01;
    grain(
      V(Math.cos(a) * width, h * H * 0.89, Math.sin(a) * width),
      h * 0.84, 0.03, 0.03, 0.2 + 0.5 * r()
    );
  }

  function fan(a, b, thickness, birth, anchor, frost) {
    const axis = b.clone().sub(a);
    const length = axis.length();
    const dir = axis.clone().normalize();
    const side = V(-dir.z, 0, dir.x).normalize();
    const n = Math.max(8, Math.round(length * 78 * density));

    for (let k = 0; k < n; k++) {
      const u = (k + r()) / n;
      const angle = k * 2.39996 + r() * 0.48;
      const spread = thickness * (0.52 + 0.6 * r()) * (1 - 0.52 * u);
      const at = a.clone().addScaledVector(axis, u);
      at.y += 0.024 * Math.sin(Math.PI * u);

      const needle = dir.clone().multiplyScalar(spread * (0.66 + 0.46 * r()))
        .addScaledVector(side, spread * Math.sin(angle));
      needle.y += spread * (0.31 + 0.72 * Math.cos(angle));
      const snowy = frost && Math.cos(angle) > 0.03 && u > 0.18;

      for (let j = 0; j < 3; j++) {
        const s = (j + r()) / 3;
        const pt = at.clone().addScaledVector(needle, s);
        grain(pt, birth + 0.083 * u + 0.018 * s, anchor,
          snowy ? 0.76 + 0.12 * r() : 0.17 + 0.42 * r(),
          0.24 + 0.48 * s + 0.28 * r());
      }
    }
  }

  for (let l = 0; l < c.layers; l++) {
    const lev = l / (c.layers - 1);
    const h = 0.36 + lev * (H - 0.49);
    const phase = l * 2.39996 + r() * 0.55;
    const count = Math.max(4, Math.round(c.branchesPerLayer * (1 - 0.52 * lev)));
    for (let b = 0; b < count; b++) {
      const a = phase + (b / count) * TAU + (r() - 0.5) * 0.24;
      const len = R * Math.max(0.18, 1 - 0.79 * lev + 0.30 * r());
      const f = V(Math.cos(a), 0, Math.sin(a));
      const cross = V(-f.z, 0, f.x);
      const bend = (r() - 0.5) * len * 0.32;
      const birth = 0.07 + 0.87 * (h / H);
      const stations = Math.max(6, Math.floor(5 + len * 5.0));
      for (let k = 1; k <= stations; k++) {
        for (const sign of [-1, 1]) {
          // Lateral sub-branch needles & frost tips
        }
      }
    }
  }
}`;
