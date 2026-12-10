import * as THREE from 'three';
import { GOLDEN_ANGLE, TAU, TREE_CONFIG, V, random } from './common.js';

/**
 * Generates the procedural fir Christmas tree particle cloud,
 * branch tip anchors (for 3D ornaments), and fairy-light anchor points.
 */
export function makeFir(cfg = TREE_CONFIG) {
  const H = cfg.height;
  const R = cfg.radius;
  const r = random(cfg.seed);

  const positions = [];
  const traits = []; // [material, light, randA, randB]
  const births = []; // [birth, anchor]
  const scatters = []; // [sx, sy, sz]
  const tips = []; // { pos: Vector3, level: number, birth: number }
  const fairyPoints = []; // { pos: Vector3, birth: number }

  const density = cfg.needleDensity;

  function grain(v, birth, anchor, material, light) {
    positions.push(v.x, v.y, v.z);
    births.push(birth, anchor);
    traits.push(material, light, r(), r());

    // Precompute spiral galaxy nebula scatter coordinates
    const angle = Math.atan2(v.z, v.x) + (v.y / H) * 3.8 + (r() - 0.5) * 1.4;
    const arm = Math.floor(r() * 3) * (TAU / 3);
    const armAngle = angle * 0.45 + arm + r() * 0.65;
    const radial = 3.8 + Math.pow(r(), 0.72) * 10.5;
    const swirlY =
      (v.y - H * 0.45) * 1.35 +
      Math.sin(radial * 0.6 + armAngle) * 1.6 +
      (r() - 0.5) * 2.2 +
      3.4;
    scatters.push(
      Math.cos(armAngle) * radial,
      Math.max(0.35, swirlY),
      Math.sin(armAngle) * radial
    );
  }

  // 1. Tapered trunk bark particles
  const trunkCount = Math.ceil(3600 * density);
  for (let i = 0; i < trunkCount; i++) {
    const h = r();
    const a = r() * TAU;
    const width = 0.088 * (1 - h * 0.85) + 0.012;
    grain(
      V(Math.cos(a) * width, h * H * 0.88 + 0.04, Math.sin(a) * width),
      h * 0.84,
      0.03,
      0.03,
      0.22 + 0.48 * r()
    );
  }

  // 2. Needle fan generator along a branch segment
  function fan(a, b, thickness, birth, anchor, frost, needleMul = 24) {
    const axis = b.clone().sub(a);
    const length = axis.length();
    if (length < 0.001) return;

    const dir = axis.clone().normalize();
    const side = V(-dir.z, 0, dir.x);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    else side.normalize();

    const n = Math.max(5, Math.round(length * needleMul * density));
    for (let k = 0; k < n; k++) {
      const u = (k + r()) / n;
      const angle = k * GOLDEN_ANGLE + r() * 0.48;
      const spread = thickness * (0.52 + 0.6 * r()) * (1 - 0.5 * u);
      const at = a.clone().addScaledVector(axis, u);
      at.y += 0.024 * Math.sin(Math.PI * u);

      const needle = dir
        .clone()
        .multiplyScalar(spread * (0.64 + 0.44 * r()))
        .addScaledVector(side, spread * Math.sin(angle));
      needle.y += spread * (0.31 + 0.7 * Math.cos(angle));

      const snowy = frost && Math.cos(angle) > 0.03 && u > 0.16;
      const grainsPerNeedle = 3;
      for (let j = 0; j < grainsPerNeedle; j++) {
        const s = (j + r()) / grainsPerNeedle;
        const pt = at.clone().addScaledVector(needle, s);
        const isSparkle = snowy && r() > 0.74;
        const material = isSparkle
          ? 0.92 + 0.08 * r()
          : snowy
            ? 0.74 + 0.14 * r()
            : 0.17 + 0.42 * r();
        grain(
          pt,
          birth + 0.082 * u + 0.018 * s,
          anchor,
          material,
          0.26 + 0.48 * s + 0.26 * r()
        );
      }
    }
  }

  // 3. Golden-angle phyllotaxis branch layers
  for (let l = 0; l < cfg.layers; l++) {
    const lev = l / (cfg.layers - 1);
    const h = 0.34 + lev * (H - 0.46);
    const phase = l * GOLDEN_ANGLE + r() * 0.55;
    const count = Math.max(4, Math.round(cfg.branchesPerLayer * (1 - 0.52 * lev)));

    for (let b = 0; b < count; b++) {
      const a = phase + (b / count) * TAU + (r() - 0.5) * 0.24;
      const len = R * Math.max(0.18, 1 - 0.79 * lev + 0.26 * r());
      const f = V(Math.cos(a), 0, Math.sin(a));
      const cross = V(-f.z, 0, f.x);
      const bend = (r() - 0.5) * len * 0.32;
      const birth = 0.06 + 0.86 * (h / H);

      const at = (u) =>
        V(0, h, 0)
          .addScaledVector(f, len * u)
          .addScaledVector(cross, bend * u * u)
          .add(
            V(
              0,
              (-0.21 * Math.sin(Math.PI * u) + (0.14 + 0.08 * len) * u * u) *
                Math.min(1, len),
              0
            )
          );

      // Core primary branch foliage
      const segs = 4;
      for (let sIdx = 0; sIdx < segs; sIdx++) {
        const u0 = sIdx / segs;
        const u1 = (sIdx + 1) / segs;
        fan(
          at(u0),
          at(u1),
          0.16 * (1 - 0.42 * lev) * (1 - 0.32 * u0),
          birth + u0 * 0.04,
          lev,
          lev > 0.14,
          20
        );
      }

      // Lateral sub-branches
      const stations = Math.max(5, Math.floor(4 + len * 4.4));
      for (let k = 1; k <= stations; k++) {
        for (const sign of [-1, 1]) {
          const u = (k - 0.5 + r() * 0.25) / stations;
          const start = at(u);
          const s = (0.13 + 0.28 * len) * (1 - 0.54 * u) * (0.78 + 0.38 * r());
          const end = start
            .clone()
            .addScaledVector(f, s * (0.47 + 0.27 * u))
            .addScaledVector(cross, s * sign * (0.84 - 0.36 * u));
          end.y += s * (0.12 + 0.25 * r());

          fan(
            start,
            end,
            0.115 * (1 - 0.38 * lev) * (1 - 0.35 * u),
            birth + 0.03 * u,
            lev,
            lev > 0.12,
            22
          );

          if (u > 0.55 && r() > 0.62) {
            fairyPoints.push({ pos: end.clone(), birth: birth + 0.06 });
          }
        }
      }

      // Outer branch tip for 3D ornaments
      const tipPos = at(0.88 + 0.08 * r());
      tipPos.y -= 0.03;
      if (lev < 0.93) {
        tips.push({ pos: tipPos, level: lev, birth: birth + 0.06 });
      }
    }
  }

  // 4. Crown top spire cluster
  for (let i = 0; i < 650; i++) {
    const u = r();
    const a = r() * TAU;
    const rad = 0.14 * (1 - u);
    grain(
      V(Math.cos(a) * rad, H - 0.24 + u * 0.34, Math.sin(a) * rad),
      0.9 + u * 0.06,
      1.0,
      u > 0.55 ? 0.8 + 0.18 * r() : 0.45 + 0.25 * r(),
      0.5 + 0.5 * r()
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aTraits', new THREE.Float32BufferAttribute(traits, 4));
  geometry.setAttribute('aBirth', new THREE.Float32BufferAttribute(births, 2));
  geometry.setAttribute('aScatter', new THREE.Float32BufferAttribute(scatters, 3));

  const uniforms = {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uScatter: { value: 0 },
    uWaveProgress: { value: -1.0 },
    uAudio: { value: 0 },
    uBeat: { value: 0 },
    uLyricPulse: { value: 0 },
    uChorus: { value: 0 },
    uPreCharge: { value: 0 },
    uChorusDrop: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uPrism: { value: 0 },
    uTreeHeight: { value: H },
    uNeedleDeep: { value: new THREE.Color('#0c4f3d') },
    uNeedleMid: { value: new THREE.Color('#259870') },
    uNeedleBright: { value: new THREE.Color('#6fe6ad') },
    uFrost: { value: new THREE.Color('#dffdf2') },
    uPrevNeedleDeep: { value: new THREE.Color('#0c4f3d') },
    uPrevNeedleMid: { value: new THREE.Color('#259870') },
    uPrevNeedleBright: { value: new THREE.Color('#6fe6ad') },
    uPrevFrost: { value: new THREE.Color('#dffdf2') },
    uColorSweep: { value: 2.0 },
    uBark: { value: new THREE.Color('#5a3c28') },
    uGlowAccent: { value: new THREE.Color('#ffcf6e') },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 aTraits;
      attribute vec2 aBirth;
      attribute vec3 aScatter;

      uniform float uTime;
      uniform float uProgress;
      uniform float uScatter;
      uniform float uWaveProgress;
      uniform float uAudio;
      uniform float uBeat;
      uniform float uLyricPulse;
      uniform float uChorus;
      uniform float uPreCharge;
      uniform float uChorusDrop;
      uniform float uPixelRatio;
      uniform float uTreeHeight;

      varying vec4 vTraits;
      varying float vReveal;
      varying float vWave;
      varying float vHeightNorm;
      varying float vDropWave;
      varying vec3 vWorldPos;

      void main() {
        vTraits = aTraits;
        float birth = aBirth.x;
        float randA = aTraits.z;
        float randB = aTraits.w;

        // Per-particle growth reveal
        float reveal = smoothstep(birth - 0.11, birth + 0.045, uProgress);
        vReveal = reveal;

        // Spiral inward formation during birth
        vec3 basePos = position;
        float invReveal = 1.0 - reveal;
        float birthSwirl = invReveal * (2.6 + randA * 2.2);
        float cSwirl = cos(birthSwirl);
        float sSwirl = sin(birthSwirl);
        vec3 formedPos = vec3(
          basePos.x * cSwirl - basePos.z * sSwirl,
          basePos.y - invReveal * 0.85,
          basePos.x * sSwirl + basePos.z * cSwirl
        ) * (1.0 + invReveal * 1.45);

        // Starburst galaxy nebula scatter
        float scatterEase = smoothstep(0.0, 1.0, uScatter);
        float orbitSpeed = uTime * (0.14 + randA * 0.12 + uChorus * 0.22) * scatterEase + uPreCharge * 1.15 * scatterEase;
        float co = cos(orbitSpeed);
        float so = sin(orbitSpeed);
        vec3 orbitedScatter = vec3(
          aScatter.x * co - aScatter.z * so,
          aScatter.y + sin(uTime * 1.1 + randB * 6.2831) * (0.24 + uChorus * 0.16) * scatterEase + sin(length(aScatter.xz) * 0.55 - uTime * 2.3) * 0.72 * uChorus * scatterEase,
          aScatter.x * so + aScatter.z * co
        );
        // Pre-chorus inward singularity contraction & vertical poise
        orbitedScatter.xz *= (1.0 - uPreCharge * 0.28 * scatterEase);
        orbitedScatter.y += uPreCharge * 0.52 * scatterEase;
        // Arc lift mid-transition
        float midArc = sin(scatterEase * 3.14159265);
        vec3 pos = mix(formedPos, orbitedScatter, scatterEase);
        pos.y += midArc * (0.8 + randA * 1.3);

        // Gentle breeze sway on intact tree
        float hNorm = clamp(basePos.y / uTreeHeight, 0.0, 1.0);
        vHeightNorm = hNorm;
        float swayAmp = (1.0 - scatterEase) * (0.014 + 0.038 * hNorm);
        pos.x += sin(uTime * 1.15 + basePos.y * 1.3 + randA * 2.0) * swayAmp;
        pos.z += cos(uTime * 0.95 + basePos.x * 1.4 + randB * 2.0) * swayAmp;

        // Click energy wave sweeping from bottom to top
        float waveDist = abs(hNorm - uWaveProgress);
        float wave = (1.0 - smoothstep(0.0, 0.16, waveDist)) * step(-0.2, uWaveProgress) * (1.0 - step(1.25, uWaveProgress));
        vWave = wave;

        // Chorus dual-crest supernova radial shockwave
        float dropProgress = 1.0 - clamp(uChorusDrop, 0.0, 1.0);
        float dropRadius = dropProgress * 22.0;
        float echoRadius = max(0.0, dropRadius - 4.2);
        float rHoriz = length(pos.xz);
        float dropWave1 = exp(-pow((rHoriz - dropRadius) / 2.4, 2.0)) * smoothstep(0.0, 0.12, uChorusDrop) * scatterEase;
        float dropWave2 = exp(-pow((rHoriz - echoRadius) / 1.9, 2.0)) * step(0.18, dropProgress) * smoothstep(0.0, 0.22, uChorusDrop) * scatterEase * 0.72;
        float dropWave = clamp(dropWave1 + dropWave2, 0.0, 1.3);
        vDropWave = dropWave;

        // Subtle outward pulse during energy wave, music beat, chorus & supernova drop
        vec2 horiz = normalize(pos.xz + vec2(0.0001));
        pos.xz += horiz * (wave * 0.09 + uAudio * 0.025 * hNorm + uChorus * 0.46 * sin(uTime * 2.2 + randA * 6.2831) * scatterEase + dropWave * 1.65);
        pos.y += dropWave * (0.85 + randA * 0.85);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        vWorldPos = pos;
        gl_Position = projectionMatrix * mvPosition;

        float isSparkle = step(0.88, aTraits.x);
        float baseSize = mix(18.0, 27.0, isSparkle);
        float sizeBoost = 1.0 + wave * 0.65 + uAudio * 0.12 + uBeat * 0.26 + uLyricPulse * 0.14 + scatterEase * 0.14 + uChorus * 0.10 + dropWave * 0.58 + uPreCharge * 0.22 * scatterEase;
        float ptSize = (baseSize * (0.72 + 0.52 * randB) * sizeBoost * uPixelRatio * reveal) / max(1.0, -mvPosition.z);
        gl_PointSize = clamp(ptSize, 1.0, 13.5) * step(0.02, reveal);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uScatter;
      uniform float uAudio;
      uniform float uBeat;
      uniform float uLyricPulse;
      uniform float uChorus;
      uniform float uPreCharge;
      uniform float uChorusDrop;
      uniform float uPrism;
      uniform vec3 uNeedleDeep;
      uniform vec3 uNeedleMid;
      uniform vec3 uNeedleBright;
      uniform vec3 uFrost;
      uniform vec3 uPrevNeedleDeep;
      uniform vec3 uPrevNeedleMid;
      uniform vec3 uPrevNeedleBright;
      uniform vec3 uPrevFrost;
      uniform float uColorSweep;
      uniform vec3 uBark;
      uniform vec3 uGlowAccent;

      varying vec4 vTraits;
      varying float vReveal;
      varying float vWave;
      varying float vHeightNorm;
      varying float vDropWave;
      varying vec3 vWorldPos;

      vec3 hsl2rgb(vec3 c) {
        vec3 rgb = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
        return c.z + c.y * (rgb - 0.5) * (1.0 - abs(2.0 * c.z - 1.0));
      }

      void main() {
        if (vReveal < 0.02) discard;

        vec2 uv = gl_PointCoord - vec2(0.5);
        float dist = length(uv);
        if (dist > 0.5) discard;

        float mat = vTraits.x;
        float light = vTraits.y;
        float randA = vTraits.z;
        float randB = vTraits.w;

        // Bottom-to-top color wave sweep mask (0 = new theme below crest, 1 = prev theme above)
        float sweepMask = smoothstep(uColorSweep - 0.14, uColorSweep + 0.06, vHeightNorm);
        vec3 curDeep = mix(uNeedleDeep, uPrevNeedleDeep, sweepMask);
        vec3 curMid = mix(uNeedleMid, uPrevNeedleMid, sweepMask);
        vec3 curBright = mix(uNeedleBright, uPrevNeedleBright, sweepMask);
        vec3 curFrost = mix(uFrost, uPrevFrost, sweepMask);

        // Soft circular bokeh particle
        float core = (1.0 - smoothstep(0.06, 0.5, dist));
        float halo = pow(max(0.0, 1.0 - dist * 2.0), 2.2);

        vec3 color;
        float emissive = 1.0;

        if (mat < 0.08) {
          // Trunk bark
          color = uBark * (0.75 + 0.5 * light);
          emissive = 0.45;
        } else if (mat > 0.88) {
          // Twinkling crystalline frost / stardust tip synced to drum beat & lyric rhythm
          float twinkle = 0.66 + 0.16 * sin(uTime * 1.15 + randB * 6.2831);
          float rhythmPop = uBeat * (0.36 + 0.24 * randA) + uLyricPulse * 0.22;
          color = mix(curFrost, uGlowAccent, randB * 0.4);
          emissive = 0.82 + twinkle * 0.22 + rhythmPop + uAudio * 0.18;
        } else if (mat > 0.70) {
          // Frosted needle tips
          color = mix(curBright, curFrost, 0.52 + 0.3 * light);
          emissive = 0.66 + light * 0.22;
        } else {
          // Layered evergreen / themed foliage needles
          float t = clamp((mat - 0.17) / 0.45, 0.0, 1.0);
          vec3 foliage = mix(curDeep, curMid, smoothstep(0.0, 0.65, t));
          foliage = mix(foliage, curBright, smoothstep(0.5, 1.0, t) * (0.55 + 0.45 * light));
          color = foliage * (0.68 + 0.52 * light);
          emissive = 0.48 + light * 0.24;
        }

        // Optional Prism / Iridescent mode
        if (uPrism > 0.01 && mat >= 0.08) {
          float hue = fract(vHeightNorm * 0.75 + atan(vWorldPos.z, vWorldPos.x) * 0.15915 - uTime * 0.09);
          vec3 rainbow = hsl2rgb(vec3(hue, 0.82, 0.58));
          color = mix(color, mix(rainbow, curFrost, step(0.75, mat) * 0.5), uPrism * 0.85);
          emissive += uPrism * 0.16;
        }

        // Click / theme-sweep energy wave sweeping upward across foliage
        color = mix(color, mix(uGlowAccent, vec3(1.0, 0.94, 0.80), 0.35) * 1.35, vWave * 0.85);
        emissive += vWave * 0.95;

        // Scatter nebula glow lift (restrained to avoid washout)
        color = mix(color, mix(color, uGlowAccent, 0.3), uScatter * 0.32);
        emissive += uScatter * 0.06 + (uBeat * 0.16 + uLyricPulse * 0.08) * uScatter;

        // Chorus champagne-gold & rose-pink subtle lift locked to drum beats
        if (uChorus > 0.01) {
          vec3 chorusHue = mix(
            vec3(1.0, 0.84, 0.56),
            vec3(1.0, 0.54, 0.80),
            0.5 + 0.5 * sin(uTime * 0.8 + randA * 6.2831)
          );
          color = mix(color, chorusHue, uChorus * 0.24 * (0.4 + 0.6 * uScatter));
          emissive += uChorus * (0.06 + uBeat * 0.16 + uLyricPulse * 0.10);
        }

        // Pre-chorus golden-violet wind-up shimmer & supernova drop crest flash
        if (uPreCharge > 0.01) {
          vec3 chargeTint = mix(vec3(1.0, 0.86, 0.52), vec3(0.76, 0.68, 1.0), randB);
          color = mix(color, chargeTint, uPreCharge * 0.28 * uScatter);
          emissive += uPreCharge * 0.24 * uScatter;
        }
        if (vDropWave > 0.01) {
          vec3 dropTint = mix(vec3(1.0, 0.92, 0.64), vec3(1.0, 0.48, 0.84), clamp(randA * 0.85, 0.0, 1.0));
          color = mix(color, mix(dropTint, vec3(1.0), 0.25), clamp(vDropWave * 0.62, 0.0, 1.0));
          emissive += vDropWave * 0.68;
        }

        float alpha = mix(core, halo, uScatter * 0.45) * vReveal;
        if (alpha < mix(0.22, 0.12, uScatter)) discard;

        gl_FragColor = vec4(color * emissive, alpha);
      }
    `,
    transparent: true,
    depthWrite: true,
    depthTest: true,
    blending: THREE.NormalBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'fir-tree';
  points.frustumCulled = false;

  return {
    points,
    uniforms,
    tips,
    fairyPoints,
    particleCount: positions.length / 3,
  };
}
