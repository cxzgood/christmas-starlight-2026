import * as THREE from 'three';
import { TAU, random } from './common.js';

/**
 * Builds the atmospheric world:
 * - Starry midnight sky dome
 * - 3D Volumetric Aurora Borealis curtains
 * - Distant silhouetted mountains with subtle ridge rim-glow
 * - Glossy reflective ice floor + 18,000-particle concentric galactic ground rings
 * - Drifting 3D snowfall
 */
export function createEnvironment(scene, opts = {}) {
  const isMobile = Boolean(opts.isMobile);
  const dpr = opts.pixelRatio || Math.min(window.devicePixelRatio || 1, 2);
  const r = random(772026);
  const group = new THREE.Group();
  scene.add(group);

  // 1. Midnight Sky Gradient Dome
  const skyGeo = new THREE.SphereGeometry(95, 32, 24);
  const skyUniforms = {
    uTopColor: { value: new THREE.Color('#01030a') },
    uMidColor: { value: new THREE.Color('#030916') },
    uHorizonColor: { value: new THREE.Color('#061224') },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(-0.05, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.25, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // 2. Twinkling Starfield
  const starCount = isMobile ? 1800 : 4200;
  const starPos = new Float32Array(starCount * 3);
  const starAttr = new Float32Array(starCount * 3); // [size, phase, tint]
  for (let i = 0; i < starCount; i++) {
    const theta = r() * TAU;
    const phi = Math.acos(0.05 + 0.95 * r());
    const rad = 52 + r() * 34;
    starPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = rad * Math.cos(phi) - 1.5;
    starPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);

    starAttr[i * 3] = 0.6 + r() * 1.9;
    starAttr[i * 3 + 1] = r() * TAU;
    starAttr[i * 3 + 2] = r();
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aMeta', new THREE.BufferAttribute(starAttr, 3));

  const starUniforms = {
    uTime: { value: 0 },
    uBeat: { value: 0 },
    uLyricPulse: { value: 0 },
    uChorus: { value: 0 },
    uPixelRatio: { value: dpr },
  };
  const starMat = new THREE.ShaderMaterial({
    uniforms: starUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uBeat;
      uniform float uLyricPulse;
      uniform float uChorus;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vTint;
      void main() {
        vTint = aMeta.z;
        float restTwinkle = 0.42 + 0.24 * sin(uTime * (0.9 + aMeta.x * 0.95) + aMeta.y);
        float pulseMod = uBeat * (0.34 + 0.28 * fract(aMeta.y * 0.37))
          + uLyricPulse * (0.18 + 0.14 * fract(aMeta.z * 0.71));
        float chorusLift = 1.0 + clamp(uChorus, 0.0, 1.1) * 0.16;
        vAlpha = clamp((restTwinkle + pulseMod) * (0.42 + 0.50 * aMeta.x / 2.5) * chorusLift, 0.0, 0.95);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aMeta.x * (92.0 + uBeat * 28.0 + uLyricPulse * 14.0) * uPixelRatio / max(1.0, -mv.z), 1.0, 4.9);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vTint;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float falloff = pow(1.0 - d * 2.0, 2.0);
        vec3 warm = vec3(1.0, 0.93, 0.78);
        vec3 cool = vec3(0.75, 0.88, 1.0);
        vec3 col = mix(cool, warm, vTint);
        gl_FragColor = vec4(col * 1.05, falloff * vAlpha);
      }
    `,
  });
  group.add(new THREE.Points(starGeo, starMat));

  // 3. Volumetric Aurora Borealis (Curtains + Full Sky Dome for 5 Earth Morphologies)
  const auroraUniforms = {
    uTime: { value: 0 },
    uAudio: { value: 0 },
    uChorus: { value: 0 },
    uWeights0: { value: new THREE.Vector4(1, 0, 0, 0) }, // curtain, corona, ribbon, pulsating
    uStormWeight: { value: 0 }, // geomagnetic red storm + STEVE
    uAuroraA: { value: new THREE.Color('#13c48f') },
    uAuroraB: { value: new THREE.Color('#2754b5') },
    uAuroraC: { value: new THREE.Color('#56288f') },
  };

  const auroraMat = new THREE.ShaderMaterial({
    uniforms: auroraUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float wave1 = sin(uv.x * 9.0 + uTime * 0.28) * 1.6;
        float wave2 = cos(uv.x * 17.0 - uTime * 0.19) * 0.9;
        pos.z += wave1 + wave2;
        pos.y += sin(uv.x * 6.0 + uTime * 0.22) * 0.85 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAudio;
      uniform float uChorus;
      uniform vec4 uWeights0;
      uniform float uStormWeight;
      uniform vec3 uAuroraA;
      uniform vec3 uAuroraB;
      uniform vec3 uAuroraC;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float streaks = fbm(vec2(vUv.x * 16.0 + uTime * 0.08, vUv.y * 1.8 - uTime * 0.04));
        float fineRays = fbm(vec2(vUv.x * 42.0 - uTime * 0.14, vUv.y * 0.8));
        float vFade = smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.38, 1.0, vUv.y));
        float hFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));

        // 0: Classic Curtain
        float curtainMask = smoothstep(0.28, 0.82, streaks * 0.72 + fineRays * 0.42);
        vec3 curtainCol = mix(uAuroraA, uAuroraB, smoothstep(0.2, 0.68, vUv.y));
        curtainCol = mix(curtainCol, uAuroraC, smoothstep(0.55, 0.98, vUv.y) * 0.85);
        curtainCol += uAuroraA * fineRays * 0.3;

        // 2: Silky Dual Ribbon Arcs
        float waveCurve = 0.06 * sin(vUv.x * 12.0 + uTime * 0.45);
        float rib1 = exp(-max(0.0, vUv.y - (0.24 + waveCurve)) * 10.5) * smoothstep(0.18 + waveCurve, 0.24 + waveCurve, vUv.y);
        float rib2 = exp(-max(0.0, vUv.y - (0.52 - waveCurve * 0.8)) * 9.0) * smoothstep(0.46 - waveCurve * 0.8, 0.52 - waveCurve * 0.8, vUv.y);
        float ribbonMask = clamp((rib1 + rib2 * 0.85) * (0.65 + 0.55 * fineRays), 0.0, 1.0);
        vec3 ribbonCol = mix(uAuroraA * 1.25, uAuroraB, smoothstep(0.2, 0.75, vUv.y));

        // 4: G5 Red Geomagnetic Storm Pillars
        float stormPillars = smoothstep(0.22, 0.78, streaks * 0.55 + fineRays * 0.65);
        vec3 stormLow = vec3(0.15, 0.92, 0.72);
        vec3 stormMid = vec3(0.98, 0.14, 0.34);
        vec3 stormHigh = vec3(0.68, 0.12, 0.85);
        vec3 stormCol = mix(stormLow, stormMid, smoothstep(0.08, 0.42, vUv.y));
        stormCol = mix(stormCol, stormHigh, smoothstep(0.48, 0.94, vUv.y));

        // Combine curtain-arc weights
        float arcWeight = uWeights0.x * curtainMask + uWeights0.y * curtainMask * 0.25 + uWeights0.z * ribbonMask * 1.15 + uWeights0.w * curtainMask * 0.2 + uStormWeight * stormPillars * 1.15;
        vec3 totalCol = curtainCol * (uWeights0.x + uWeights0.y * 0.25 + uWeights0.w * 0.2)
          + ribbonCol * uWeights0.z * 1.1
          + stormCol * uStormWeight * 1.15;
        float wSum = max(0.001, uWeights0.x + uWeights0.y * 0.25 + uWeights0.z + uWeights0.w * 0.2 + uStormWeight);
        totalCol /= wSum;
        totalCol = mix(totalCol, vec3(1.0, 0.68, 0.85), clamp(uChorus, 0.0, 1.0) * 0.14);

        float alpha = arcWeight * vFade * hFade * (0.26 + uAudio * 0.12) * (1.0 + clamp(uChorus, 0.0, 1.1) * 0.18);
        gl_FragColor = vec4(totalCol, alpha);
      }
    `,
  });

  function makeAuroraArc(radius, height, yBase, arcAngle, rotY, tiltX) {
    const segX = 120;
    const segY = 16;
    const geo = new THREE.PlaneGeometry(1, 1, segX, segY);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + 0.5; // 0..1
      const v = pos.getY(i) + 0.5; // 0..1
      const ang = (u - 0.5) * arcAngle;
      const rad = radius + Math.sin(u * Math.PI * 2.5) * 4.5;
      pos.setXYZ(
        i,
        Math.sin(ang) * rad,
        yBase + v * height,
        -Math.cos(ang) * rad
      );
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, auroraMat);
    mesh.rotation.y = rotY;
    mesh.rotation.x = tiltX;
    return mesh;
  }

  group.add(makeAuroraArc(36, 16, 4.2, Math.PI * 1.15, 0.15, -0.04));
  group.add(makeAuroraArc(42, 18, 5.8, Math.PI * 1.25, -0.45, 0.03));
  group.add(makeAuroraArc(48, 20, 6.8, Math.PI * 1.4, 0.72, -0.02));

  // 3B. Full Sky-Dome Aurora Layer (Corona Zenith, Pulsating Patches, Ribbon Skyglow & STEVE Storm Arc)
  const auroraDomeGeo = new THREE.SphereGeometry(86, 64, 32);
  const auroraDomeMat = new THREE.ShaderMaterial({
    uniforms: auroraUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAudio;
      uniform float uChorus;
      uniform vec4 uWeights0;
      uniform float uStormWeight;
      uniform vec3 uAuroraA;
      uniform vec3 uAuroraB;
      uniform vec3 uAuroraC;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float horizonFade = smoothstep(-0.02, 0.16, vDir.y);
        if (horizonFade < 0.01) discard;

        vec3 totalCol = vec3(0.0);
        float totalAlpha = 0.0;

        // 1: Magnetic Zenith Corona (radial beams converging above tree in visible sky)
        if (uWeights0.y > 0.01) {
          vec3 zenith = normalize(vec3(0.08, 0.34, -0.94));
          vec3 rel = vDir - zenith;
          float rad = length(rel);
          float ang = atan(rel.x, rel.y);
          float spokes = fbm(vec2(ang * 5.2 + uTime * 0.07, rad * 2.8 - uTime * 0.14));
          float rayBurst = pow(0.5 + 0.5 * sin(ang * 14.0 + spokes * 5.0 - uTime * 0.4), 2.4);
          float radialEnv = smoothstep(0.02, 0.14, rad) * (1.0 - smoothstep(0.32, 0.88, rad));
          float coronaVal = (spokes * 0.65 + rayBurst * 0.6) * radialEnv;
          vec3 cCol = mix(uAuroraC, uAuroraA, smoothstep(0.05, 0.42, rad));
          cCol = mix(cCol, uAuroraB, smoothstep(0.35, 0.82, rad));
          totalCol += cCol * coronaVal * uWeights0.y * 1.25;
          totalAlpha += coronaVal * uWeights0.y * 0.72;
        }

        // 2: Overhead Ribbon Skyglow Accent
        if (uWeights0.z > 0.01) {
          float sBand = exp(-pow((vDir.y - 0.26 - 0.07 * sin(vDir.x * 4.5 + uTime * 0.35)) / 0.075, 2.0));
          float wisps = fbm(vec2(vDir.x * 8.0 - uTime * 0.12, vDir.y * 6.0));
          float rVal = sBand * (0.45 + 0.65 * wisps);
          totalCol += mix(uAuroraA, uAuroraB, 0.45) * rVal * uWeights0.z * 1.15;
          totalAlpha += rVal * uWeights0.z * 0.42;
        }

        // 3: High-Latitude Pulsating Aurora Patches
        if (uWeights0.w > 0.01) {
          vec2 domeUv = vDir.xz / (vDir.y + 0.45);
          float patchBase = fbm(domeUv * 2.4 + vec2(uTime * 0.04, -uTime * 0.03));
          float patchDetail = fbm(domeUv * 5.5 - vec2(uTime * 0.07, uTime * 0.05));
          float pulseWave = 0.35 + 0.65 * sin(uTime * 1.55 + patchBase * 12.0 + vDir.x * 3.0);
          float patchVal = smoothstep(0.32, 0.76, patchBase * 0.65 + patchDetail * 0.45) * pulseWave;
          vec3 pCol = mix(uAuroraA, uAuroraB, patchDetail);
          pCol = mix(pCol, uAuroraC, smoothstep(0.25, 0.75, vDir.y) * 0.55);
          totalCol += pCol * patchVal * uWeights0.w * 1.2;
          totalAlpha += patchVal * uWeights0.w * 0.58;
        }

        // 4: G5 Red Geomagnetic Storm + STEVE Overhead Arc
        if (uStormWeight > 0.01) {
          float stormCloud = fbm(vec2(vDir.x * 4.0 + uTime * 0.08, vDir.y * 3.2 - uTime * 0.06));
          float skyGlow = smoothstep(0.18, 0.72, stormCloud) * smoothstep(0.12, 0.65, vDir.y);
          float steveArc = exp(-pow((vDir.y - 0.44 - 0.06 * sin(vDir.x * 2.8 + uTime * 0.2)) / 0.032, 2.0));
          vec3 crimson = vec3(0.96, 0.13, 0.32);
          vec3 steveCol = vec3(0.86, 0.48, 0.98);
          totalCol += (crimson * skyGlow * 0.85 + steveCol * steveArc * 1.2) * uStormWeight;
          totalAlpha += (skyGlow * 0.35 + steveArc * 0.42) * uStormWeight;
        }

        if (totalAlpha < 0.005) discard;
        totalCol = mix(totalCol, vec3(1.0, 0.68, 0.85), clamp(uChorus, 0.0, 1.0) * 0.14);
        gl_FragColor = vec4(totalCol, totalAlpha * horizonFade * (0.86 + uAudio * 0.16) * (1.0 + clamp(uChorus, 0.0, 1.1) * 0.18));
      }
    `,
  });
  group.add(new THREE.Mesh(auroraDomeGeo, auroraDomeMat));

  // 4. Distant Mountain Silhouettes Ring
  const mtnSegs = 180;
  const mtnGeo = new THREE.PlaneGeometry(1, 1, mtnSegs, 1);
  const mPos = mtnGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    const u = mPos.getX(i) + 0.5;
    const v = mPos.getY(i) + 0.5;
    const ang = u * TAU;
    const ridge =
      Math.max(0, Math.sin(ang * 3.0 + 0.4)) * 3.8 +
      Math.max(0, Math.cos(ang * 7.0 - 1.1)) * 2.1 +
      Math.sin(ang * 13.0 + 2.0) * 0.9 +
      1.6;
    const rad = 46;
    mPos.setXYZ(
      i,
      Math.sin(ang) * rad,
      v > 0.5 ? ridge - 0.3 : -1.5,
      Math.cos(ang) * rad
    );
  }
  const mtnMat = new THREE.ShaderMaterial({
    uniforms: {
      uAuroraA: auroraUniforms.uAuroraA,
      uSkyHorizon: skyUniforms.uHorizonColor,
    },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uAuroraA;
      uniform vec3 uSkyHorizon;
      varying vec2 vUv;
      void main() {
        float rim = smoothstep(0.78, 1.0, vUv.y);
        vec3 base = mix(vec3(0.015, 0.025, 0.055), uSkyHorizon * 0.45, vUv.y);
        vec3 col = base + uAuroraA * rim * 0.14;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  group.add(new THREE.Mesh(mtnGeo, mtnMat));

  // 5. Reflective Dark Obsidian Ice Floor Disc with Aurora & Moving Star Reflections
  const floorUniforms = {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uRingColor: { value: new THREE.Color('#e8e4ff') },
    uAccentColor: { value: new THREE.Color('#ffcf6e') },
    uAuroraA: { value: new THREE.Color('#13c48f') },
    uAuroraC: { value: new THREE.Color('#56288f') },
    uStormWeight: { value: 0 },
    uStarPos: { value: new THREE.Vector3(0, 10, 0) },
    uStarReflect: { value: 0 },
    uScatter: { value: 0 },
    uAudio: { value: 0 },
    uChorus: { value: 0 },
    uChorusDrop: { value: 0 },
    uRipples: {
      value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -100, 0)),
    },
  };
  const floorMat = new THREE.ShaderMaterial({
    uniforms: floorUniforms,
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform vec3 uRingColor;
      uniform vec3 uAccentColor;
      uniform vec3 uAuroraA;
      uniform vec3 uAuroraC;
      uniform float uStormWeight;
      uniform vec3 uStarPos;
      uniform float uStarReflect;
      uniform float uScatter;
      uniform float uAudio;
      uniform float uChorus;
      uniform float uChorusDrop;
      uniform vec4 uRipples[6];
      varying vec3 vPos;
      void main() {
        float d = length(vPos.xz);
        float centerGlow = exp(-d * 0.36) * (0.22 + 0.28 * uProgress);
        vec3 base = vec3(0.008, 0.014, 0.028);

        // Subtle emerald & violet (or crimson during G5 storm) aurora reflection across dark ice
        float waveA = sin(vPos.x * 0.28 + vPos.z * 0.16 + uTime * 0.32) * 0.5 + 0.5;
        float waveC = cos(vPos.x * 0.22 - vPos.z * 0.26 - uTime * 0.24) * 0.5 + 0.5;
        float iceBand = smoothstep(2.2, 8.5, d) * (1.0 - smoothstep(14.0, 32.0, d));
        vec3 reflA = mix(uAuroraA, vec3(0.95, 0.16, 0.36), uStormWeight);
        vec3 reflC = mix(uAuroraC, vec3(0.72, 0.16, 0.85), uStormWeight);
        vec3 auroraRefl = (reflA * pow(waveA, 2.2) * 0.11 + reflC * pow(waveC, 2.4) * 0.12) * iceBand;

        // Shimmering obsidian ice mirror pool under tree & gift ring
        float treePresence = uProgress * (1.0 - uScatter * 0.82);
        float iceFacets = 0.78 + 0.22 * sin(vPos.x * 7.5 + uTime * 0.8) * cos(vPos.z * 7.5 - uTime * 0.6);
        float audioBoost = 1.0 + uAudio * 0.48;
        vec3 treePoolRefl = mix(uAccentColor, uAuroraA, 0.45) * exp(-d * 0.48) * treePresence * iceFacets * audioBoost * 0.24;
        float giftRingBand = exp(-pow((d - 2.15) / 0.85, 2.0)) * treePresence * 0.16 * iceFacets * audioBoost;
        vec3 giftRefl = mix(vec3(0.95, 0.42, 0.58), vec3(1.0, 0.84, 0.48), 0.5 + 0.5 * sin(atan(vPos.z, vPos.x) * 4.0)) * giftRingBand;

        // Moving mirror reflection directly beneath the opening shooting star
        float starDist = length(vPos.xz - uStarPos.xz);
        float starMirror = exp(-starDist * 0.72) * exp(-max(0.0, uStarPos.y) * 0.45) * uStarReflect;
        vec3 starReflCol = mix(uRingColor, vec3(0.95, 0.98, 1.0), 0.7) * starMirror * 0.72;

        // Interactive hexagonal crystal ripples on ice click
        vec3 iceRippleCol = vec3(0.0);
        float rippleEnergy = 0.0;
        vec3 frostCol = mix(vec3(0.68, 0.94, 1.0), uAccentColor, 0.35);
        for (int i = 0; i < 6; i++) {
          float age = uTime - uRipples[i].z;
          if (age > 0.0 && age < 2.8) {
            vec2 rel = vPos.xz - uRipples[i].xy;
            float dist = length(rel);
            float ang = atan(rel.y, rel.x);
            float hexShimmer = 0.72 + 0.28 * cos(ang * 6.0 + age * 2.2);

            float r1 = age * 3.5;
            float r2 = max(0.0, (age - 0.2) * 2.85);
            float r3 = max(0.0, (age - 0.42) * 2.2);

            float ring1 = exp(-pow((dist - r1) / 0.24, 2.0));
            float ring2 = step(0.2, age) * exp(-pow((dist - r2) / 0.32, 2.0)) * 0.72;
            float ring3 = step(0.42, age) * exp(-pow((dist - r3) / 0.38, 2.0)) * 0.48;
            float flash = exp(-dist * 2.4) * exp(-age * 4.2) * 0.95;

            float env = exp(-age * 1.05) * smoothstep(0.0, 0.06, age) * uRipples[i].w;
            float val = (ring1 + ring2 + ring3 + flash) * env;
            iceRippleCol += frostCol * val * hexShimmer * 1.35;
            rippleEnergy += val;
          }
        }

        vec3 col = base + auroraRefl + treePoolRefl + giftRefl + starReflCol + iceRippleCol + mix(uRingColor, uAccentColor, 0.45) * centerGlow * 0.22;
        if (uChorus > 0.01) {
          float angIce = atan(vPos.z, vPos.x);
          float chorusBand = exp(-abs(d - (6.5 + sin(angIce * 3.0 + uTime * 1.4) * 1.8)) * 0.28);
          vec3 chorusIceCol = mix(vec3(1.0, 0.82, 0.48), vec3(1.0, 0.44, 0.78), 0.5 + 0.5 * sin(uTime * 1.6 + d * 0.25));
          col += chorusIceCol * chorusBand * clamp(uChorus, 0.0, 1.1) * 0.06;
        }
        if (uChorusDrop > 0.01) {
          float dropProg = 1.0 - clamp(uChorusDrop, 0.0, 1.0);
          float dropIceR = dropProg * 34.0;
          float iceWave = exp(-pow((d - dropIceR) / 1.45, 2.0)) * smoothstep(0.0, 0.12, uChorusDrop) * pow(max(0.0001, clamp(uChorusDrop, 0.0, 1.0)), 0.75);
          col += mix(vec3(1.0, 0.90, 0.62), vec3(1.0, 0.50, 0.82), 0.4) * iceWave * 0.14;
        }
        float alpha = max(1.0 - smoothstep(12.0, 46.0, d), clamp(rippleEnergy, 0.0, 0.92));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const floorGeo = new THREE.CircleGeometry(46, 96);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -0.02;
  group.add(floorMesh);

  // 6. Iconic Concentric Galactic Spiral Ground Rings
  const ringCount = isMobile ? 7500 : 18000;
  const ringPos = new Float32Array(ringCount * 3);
  const ringMeta = new Float32Array(ringCount * 4); // [radiusNorm, angle, rand, isBright]

  for (let i = 0; i < ringCount; i++) {
    // 5 main concentric spiral arms + ambient stardust disk
    const isBand = r() < 0.72;
    let rad;
    let angle;
    if (isBand) {
      const bandIdx = Math.floor(r() * 5);
      const baseAngle = r() * TAU * 2.2;
      const spiralR = 1.15 + bandIdx * 1.12 + (baseAngle / (TAU * 2.2)) * 1.05;
      rad = spiralR + (r() - 0.5) * (0.22 + bandIdx * 0.05);
      angle = baseAngle + bandIdx * 1.25 + (r() - 0.5) * 0.14;
    } else {
      rad = 0.8 + Math.pow(r(), 0.78) * 7.6;
      angle = r() * TAU;
    }

    ringPos[i * 3] = Math.cos(angle) * rad;
    ringPos[i * 3 + 1] = 0.02 + (r() - 0.5) * 0.06;
    ringPos[i * 3 + 2] = Math.sin(angle) * rad;

    ringMeta[i * 4] = rad / 8.5;
    ringMeta[i * 4 + 1] = angle;
    ringMeta[i * 4 + 2] = r();
    ringMeta[i * 4 + 3] = isBand ? 1.0 : 0.35;
  }

  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute('position', new THREE.BufferAttribute(ringPos, 3));
  ringGeo.setAttribute('aMeta', new THREE.BufferAttribute(ringMeta, 4));

  const ringUniforms = {
    uTime: { value: 0 },
    uReveal: { value: 0 },
    uExpand: { value: 0 }, // 0 = single inner energy ring (Act 1), 1 = full 5 concentric spiral rings
    uWave: { value: -1.0 },
    uAudio: { value: 0 },
    uBeat: { value: 0 },
    uLyricPulse: { value: 0 },
    uChorus: { value: 0 },
    uDrop: { value: 0 },
    uPixelRatio: { value: dpr },
    uRingColor: { value: new THREE.Color('#e8e4ff') },
    uAccentColor: { value: new THREE.Color('#ffcf6e') },
  };

  const ringMat = new THREE.ShaderMaterial({
    uniforms: ringUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uReveal;
      uniform float uExpand;
      uniform float uWave;
      uniform float uAudio;
      uniform float uBeat;
      uniform float uLyricPulse;
      uniform float uChorus;
      uniform float uDrop;
      uniform float uPixelRatio;

      varying float vAlpha;
      varying float vBright;
      varying float vRadNorm;

      void main() {
        float radNorm = aMeta.x;
        float rand = aMeta.z;
        float isBright = aMeta.w;
        vRadNorm = radNorm;
        vBright = isBright;

        // Inner energy ring visible immediately at Act 1; outer rings bloom outward
        float innerRing = (1.0 - smoothstep(0.14, 0.32, radNorm));
        float outerReveal = smoothstep(radNorm - 0.12, radNorm + 0.08, uExpand * 1.15);
        float vis = max(innerRing * uReveal, outerReveal * uReveal);

        // Rotate smoothly (accelerates with Chorus shimmer)
        float rot = uTime * (0.14 + clamp(uChorus, 0.0, 1.1) * 0.06 - radNorm * 0.06);
        float cr = cos(rot);
        float sr = sin(rot);
        vec3 pos = vec3(
          position.x * cr - position.z * sr,
          position.y,
          position.x * sr + position.z * cr
        );

        // Subtle wave ripple from tree base click, Chorus sonic swell & Drop ring surge
        float ripple = (1.0 - smoothstep(0.0, 0.18, abs(radNorm - uWave))) * step(0.0, uWave) * (1.0 - step(1.2, uWave));
        float dropSweep = exp(-pow((radNorm - (1.0 - clamp(uDrop, 0.0, 1.0)) * 1.15) / 0.14, 2.0)) * smoothstep(0.0, 0.12, uDrop);
        pos.y += ripple * 0.16 + sin(uTime * 1.6 + radNorm * 8.0) * 0.015 + sin(radNorm * 16.0 - uTime * 3.8) * 0.12 * clamp(uChorus, 0.0, 1.1) + dropSweep * 0.28;

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;

        float twinkle = 0.56 + 0.24 * sin(uTime * 1.4 + rand * 6.2831);
        float beatFl = 1.0 + uBeat * 0.42 + uLyricPulse * 0.22;
        vAlpha = vis * (0.28 + 0.56 * isBright) * twinkle * beatFl * (1.0 + ripple * 0.75 + uAudio * 0.22 + dropSweep * 0.85) * (1.0 + clamp(uChorus, 0.0, 1.1) * 0.18);

        float sz = mix(12.0, 24.0, isBright) * (0.65 + 0.50 * rand) * (1.0 + ripple * 0.65 + uBeat * 0.18 + clamp(uChorus, 0.0, 1.1) * 0.12 + dropSweep * 0.55);
        gl_PointSize = clamp(sz * uPixelRatio * vis / max(1.0, -mv.z), 0.0, 10.5);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uRingColor;
      uniform vec3 uAccentColor;
      varying float vAlpha;
      varying float vBright;
      varying float vRadNorm;
      void main() {
        if (vAlpha < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.0);
        vec3 col = mix(uRingColor, uAccentColor, (1.0 - smoothstep(0.02, 0.3, vRadNorm)) * 0.65);
        gl_FragColor = vec4(col * (0.68 + 0.24 * vBright), glow * vAlpha * 0.40);
      }
    `,
  });
  const groundRings = new THREE.Points(ringGeo, ringMat);
  groundRings.frustumCulled = false;
  group.add(groundRings);

  // 7. 3D Falling Snowflakes
  const snowCount = isMobile ? 900 : 2400;
  const snowPos = new Float32Array(snowCount * 3);
  const snowMeta = new Float32Array(snowCount * 3); // [speed, size, phase]
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (r() - 0.5) * 28;
    snowPos[i * 3 + 1] = r() * 14;
    snowPos[i * 3 + 2] = (r() - 0.5) * 28;
    snowMeta[i * 3] = 0.45 + r() * 0.9;
    snowMeta[i * 3 + 1] = 0.7 + r() * 1.4;
    snowMeta[i * 3 + 2] = r() * TAU;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  snowGeo.setAttribute('aMeta', new THREE.BufferAttribute(snowMeta, 3));

  const snowUniforms = {
    uTime: { value: 0 },
    uSnowIntensity: { value: 0.65 }, // 0 = off, 0.65 = gentle, 1.0 = heavy
    uBeat: { value: 0 },
    uChorus: { value: 0 },
    uPixelRatio: { value: dpr },
  };
  const snowMat = new THREE.ShaderMaterial({
    uniforms: snowUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uSnowIntensity;
      uniform float uBeat;
      uniform float uChorus;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        float speed = aMeta.x * (0.65 + uSnowIntensity * 0.65 + clamp(uChorus, 0.0, 1.1) * 0.22);
        float phase = aMeta.z;
        vec3 pos = position;
        pos.y = mod(pos.y - uTime * speed, 14.0) - 0.2;
        float swirl = 0.65 + clamp(uChorus, 0.0, 1.1) * 0.45;
        pos.x += sin(uTime * 0.7 + phase) * swirl;
        pos.z += cos(uTime * 0.55 + phase * 1.3) * swirl;

        float fadeGround = smoothstep(-0.1, 1.0, pos.y) * (1.0 - smoothstep(11.5, 13.8, pos.y));
        vAlpha = fadeGround * uSnowIntensity * (0.42 + 0.26 * sin(uTime + phase) + uBeat * 0.24) * (1.0 + clamp(uChorus, 0.0, 1.1) * 0.14);

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aMeta.y * 22.0 * (1.0 + clamp(uChorus, 0.0, 1.1) * 0.15 + uBeat * 0.12) * uPixelRatio / max(1.0, -mv.z), 0.0, 9.5) * step(0.02, uSnowIntensity);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uChorus;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float soft = (1.0 - smoothstep(0.08, 0.5, d));
        vec3 col = mix(vec3(0.88, 0.95, 1.0), vec3(1.0, 0.88, 0.72), clamp(uChorus, 0.0, 1.0) * 0.35);
        gl_FragColor = vec4(col, soft * vAlpha);
      }
    `,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  // 8. Ice Crystal Ripple Splash Sparkles (180 pooled additive particles)
  const SPLASH_COUNT = 180;
  const splashPos = new Float32Array(SPLASH_COUNT * 3);
  const splashVel = new Float32Array(SPLASH_COUNT * 3);
  const splashLife = new Float32Array(SPLASH_COUNT);
  const splashMaxLife = new Float32Array(SPLASH_COUNT);
  let splashCursor = 0;
  let rippleCursor = 0;
  let lastTime = 0;

  const splashGeo = new THREE.BufferGeometry();
  const splashPosAttr = new THREE.BufferAttribute(splashPos, 3);
  const splashLifeAttr = new THREE.BufferAttribute(splashLife, 1);
  splashGeo.setAttribute('position', splashPosAttr);
  splashGeo.setAttribute('aLife', splashLifeAttr);

  const splashUniforms = {
    uPixelRatio: { value: dpr },
    uColor: { value: new THREE.Color('#c6f2ff') },
  };
  const splashMat = new THREE.ShaderMaterial({
    uniforms: splashUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aLife;
      uniform float uPixelRatio;
      varying float vLife;
      void main() {
        vLife = aLife;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(42.0 * aLife * uPixelRatio / max(1.0, -mv.z), 0.0, 14.0) * step(0.01, aLife);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vLife;
      void main() {
        if (vLife < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.0);
        gl_FragColor = vec4(uColor * 1.45, glow * vLife);
      }
    `,
  });
  const splashPoints = new THREE.Points(splashGeo, splashMat);
  splashPoints.frustumCulled = false;
  group.add(splashPoints);

  function spawnIceRipple(worldPos) {
    const slot = floorUniforms.uRipples.value[rippleCursor];
    rippleCursor = (rippleCursor + 1) % 6;
    slot.set(worldPos.x, worldPos.z, lastTime, 1.0);

    for (let k = 0; k < 24; k++) {
      const i = splashCursor;
      splashCursor = (splashCursor + 1) % SPLASH_COUNT;
      const ang = (k / 24) * TAU + (Math.random() - 0.5) * 0.25;
      const spd = 0.8 + Math.random() * 1.7;
      splashPos[i * 3] = worldPos.x + Math.cos(ang) * 0.08;
      splashPos[i * 3 + 1] = 0.04;
      splashPos[i * 3 + 2] = worldPos.z + Math.sin(ang) * 0.08;
      splashVel[i * 3] = Math.cos(ang) * spd;
      splashVel[i * 3 + 1] = 0.9 + Math.random() * 1.35;
      splashVel[i * 3 + 2] = Math.sin(ang) * spd;
      splashMaxLife[i] = 0.55 + Math.random() * 0.45;
      splashLife[i] = 1.0;
    }
  }

  // 9. Translucent Luminous Particle-Ribbon Gift Boxes around the Tree Base (8 gifts)
  const giftsGroup = new THREE.Group();
  group.add(giftsGroup);

  const giftSharedUniforms = {
    uTime: { value: 0 },
    uVis: { value: 0 },
    uAudio: { value: 0 },
    uPixelRatio: { value: dpr },
  };

  const GIFT_SPECS = [
    { angle: 0.35, radius: 1.85, w: 0.52, h: 0.44, d: 0.52, yaw: 0.4, body: '#b8284a', ribbon: '#ffe4a0' },
    { angle: 1.15, radius: 2.38, w: 0.44, h: 0.36, d: 0.44, yaw: -0.35, body: '#d4a24c', ribbon: '#ffffff' },
    { angle: 1.98, radius: 1.72, w: 0.58, h: 0.48, d: 0.46, yaw: 0.72, body: '#2a66b8', ribbon: '#ffe4a0' },
    { angle: 2.74, radius: 2.55, w: 0.40, h: 0.46, d: 0.40, yaw: 0.22, body: '#1c946b', ribbon: '#ffe4a0' },
    { angle: 3.55, radius: 1.95, w: 0.50, h: 0.38, d: 0.50, yaw: -0.55, body: '#c95d8f', ribbon: '#ffffff' },
    { angle: 4.32, radius: 2.68, w: 0.46, h: 0.52, d: 0.42, yaw: 0.48, body: '#3b9fc2', ribbon: '#ffe4a0' },
    { angle: 5.08, radius: 1.62, w: 0.42, h: 0.34, d: 0.42, yaw: -0.2, body: '#7b3ea8', ribbon: '#ffffff' },
    { angle: 5.82, radius: 2.28, w: 0.60, h: 0.42, d: 0.50, yaw: 0.85, body: '#c79d58', ribbon: '#ffe4a0' },
  ];

  const giftEntries = [];
  const giftDustCount = isMobile ? 320 : 720;
  const giftDustPos = new Float32Array(giftDustCount * 3);
  const giftDustCol = new Float32Array(giftDustCount * 3);
  const giftDustMeta = new Float32Array(giftDustCount * 2);
  let dustIdx = 0;

  const boxEdgePairs = [
    [0, 1], [1, 3], [3, 2], [2, 0],
    [4, 5], [5, 7], [7, 6], [6, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  GIFT_SPECS.forEach((spec, idx) => {
    const gWrap = new THREE.Group();
    const gx = Math.cos(spec.angle) * spec.radius;
    const gz = Math.sin(spec.angle) * spec.radius;
    gWrap.position.set(gx, 0, gz);
    gWrap.rotation.y = spec.yaw;
    giftsGroup.add(gWrap);

    const bodyColor = new THREE.Color(spec.body);
    const ribbonColor = new THREE.Color(spec.ribbon);

    // Subtle dark-velvet solid core for 3D depth without occluding backlight
    const coreMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      emissive: bodyColor,
      emissiveIntensity: 0.32,
      roughness: 0.35,
      metalness: 0.3,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const boxGeo = new THREE.BoxGeometry(spec.w, spec.h, spec.d);
    const coreMesh = new THREE.Mesh(boxGeo, coreMat);
    coreMesh.position.y = spec.h * 0.5;
    gWrap.add(coreMesh);

    // Translucent Fresnel crystal shell
    const rimMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: bodyColor },
        uVis: giftSharedUniforms.uVis,
        uAudio: giftSharedUniforms.uAudio,
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec3 vNorm;
        varying vec3 vView;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNorm = normalize(normalMatrix * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uVis;
        uniform float uAudio;
        varying vec3 vNorm;
        varying vec3 vView;
        void main() {
          float fres = pow(1.0 - abs(dot(normalize(vNorm), normalize(vView))), 2.1);
          float alpha = (0.14 + fres * 0.72) * uVis * (1.0 + uAudio * 0.35);
          gl_FragColor = vec4(uColor * (1.15 + fres * 0.9), alpha);
        }
      `,
    });
    const shellMesh = new THREE.Mesh(boxGeo, rimMat);
    shellMesh.position.y = spec.h * 0.5;
    gWrap.add(shellMesh);

    // Crossed glowing wrapping ribbons + twin bow loops
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: ribbonColor,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const band1 = new THREE.Mesh(
      new THREE.BoxGeometry(spec.w + 0.018, spec.h + 0.018, 0.065),
      ribbonMat
    );
    band1.position.y = spec.h * 0.5;
    const band2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, spec.h + 0.018, spec.d + 0.018),
      ribbonMat
    );
    band2.position.y = spec.h * 0.5;
    gWrap.add(band1, band2);

    const bowGeo = new THREE.TorusGeometry(0.085, 0.022, 8, 20);
    const bowL = new THREE.Mesh(bowGeo, ribbonMat);
    bowL.position.set(-0.06, spec.h + 0.055, 0);
    bowL.rotation.set(0.35, 0, 0.52);
    const bowR = new THREE.Mesh(bowGeo, ribbonMat);
    bowR.position.set(0.06, spec.h + 0.055, 0);
    bowR.rotation.set(-0.35, 0, -0.52);
    gWrap.add(bowL, bowR);

    giftEntries.push({
      group: gWrap,
      coreMat,
      ribbonMat,
      phase: idx * 0.85,
    });

    // Populate 90 fairy-dust particles per box tracing its 12 edges & bow
    const hw = spec.w * 0.5;
    const hd = spec.d * 0.5;
    const corners = [
      [-hw, 0, -hd], [hw, 0, -hd], [-hw, 0, hd], [hw, 0, hd],
      [-hw, spec.h, -hd], [hw, spec.h, -hd], [-hw, spec.h, hd], [hw, spec.h, hd],
    ];
    const cosY = Math.cos(spec.yaw);
    const sinY = Math.sin(spec.yaw);
    const particlesPerBox = Math.floor(giftDustCount / GIFT_SPECS.length);

    for (let p = 0; p < particlesPerBox && dustIdx < giftDustCount; p++) {
      let lx = 0;
      let ly = 0;
      let lz = 0;
      const isBow = p >= particlesPerBox - 14;
      if (isBow) {
        const ang = (p / 14) * TAU;
        const side = p % 2 === 0 ? -0.06 : 0.06;
        lx = side + Math.cos(ang) * 0.095;
        ly = spec.h + 0.06 + Math.sin(ang) * 0.065;
        lz = (r() - 0.5) * 0.08;
      } else {
        const [a, b] = boxEdgePairs[p % boxEdgePairs.length];
        const t = r();
        lx = THREE.MathUtils.lerp(corners[a][0], corners[b][0], t) + (r() - 0.5) * 0.018;
        ly = THREE.MathUtils.lerp(corners[a][1], corners[b][1], t) + (r() - 0.5) * 0.018;
        lz = THREE.MathUtils.lerp(corners[a][2], corners[b][2], t) + (r() - 0.5) * 0.018;
      }

      const wx = gx + lx * cosY + lz * sinY;
      const wz = gz - lx * sinY + lz * cosY;
      giftDustPos[dustIdx * 3] = wx;
      giftDustPos[dustIdx * 3 + 1] = ly + 0.01;
      giftDustPos[dustIdx * 3 + 2] = wz;

      const pc = isBow || p % 3 === 0 ? ribbonColor : bodyColor;
      giftDustCol[dustIdx * 3] = pc.r;
      giftDustCol[dustIdx * 3 + 1] = pc.g;
      giftDustCol[dustIdx * 3 + 2] = pc.b;

      giftDustMeta[dustIdx * 2] = 0.7 + r() * 0.8;
      giftDustMeta[dustIdx * 2 + 1] = r() * TAU;
      dustIdx++;
    }
  });

  const giftDustGeo = new THREE.BufferGeometry();
  giftDustGeo.setAttribute('position', new THREE.BufferAttribute(giftDustPos, 3));
  giftDustGeo.setAttribute('aColor', new THREE.BufferAttribute(giftDustCol, 3));
  giftDustGeo.setAttribute('aMeta', new THREE.BufferAttribute(giftDustMeta, 2));
  const giftDustMat = new THREE.ShaderMaterial({
    uniforms: giftSharedUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute vec2 aMeta;
      uniform float uTime;
      uniform float uVis;
      uniform float uAudio;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        float twinkle = 0.55 + 0.45 * sin(uTime * 3.4 + aMeta.y);
        vAlpha = uVis * twinkle * (0.72 + uAudio * 0.45);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((20.0 * aMeta.x) * (1.0 + uAudio * 0.3) * uVis * uPixelRatio / max(1.0, -mv.z), 0.0, 9.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(vColor * 1.45, glow * vAlpha);
      }
    `,
  });
  const giftDustPoints = new THREE.Points(giftDustGeo, giftDustMat);
  giftDustPoints.frustumCulled = false;
  giftsGroup.add(giftDustPoints);

  // 10. Chorus Rising Rose-Gold Bokeh Stardust
  const CHORUS_DUST_COUNT = isMobile ? 240 : 480;
  const cdPos = new Float32Array(CHORUS_DUST_COUNT * 3);
  const cdMeta = new Float32Array(CHORUS_DUST_COUNT * 4); // [speed, size, phase, tint]
  for (let i = 0; i < CHORUS_DUST_COUNT; i++) {
    const rad = 1.6 + Math.pow(r(), 0.7) * 14.0;
    const ang = r() * TAU;
    cdPos[i * 3] = Math.cos(ang) * rad;
    cdPos[i * 3 + 1] = r() * 13.0;
    cdPos[i * 3 + 2] = Math.sin(ang) * rad;
    cdMeta[i * 4] = 0.75 + r() * 1.4;
    cdMeta[i * 4 + 1] = 0.8 + r() * 1.6;
    cdMeta[i * 4 + 2] = r() * TAU;
    cdMeta[i * 4 + 3] = r();
  }
  const cdGeo = new THREE.BufferGeometry();
  cdGeo.setAttribute('position', new THREE.BufferAttribute(cdPos, 3));
  cdGeo.setAttribute('aMeta', new THREE.BufferAttribute(cdMeta, 4));
  const chorusDustUniforms = {
    uTime: { value: 0 },
    uBeat: { value: 0 },
    uLyricPulse: { value: 0 },
    uChorus: { value: 0 },
    uDrop: { value: 0 },
    uPixelRatio: { value: dpr },
  };
  const chorusDustMat = new THREE.ShaderMaterial({
    uniforms: chorusDustUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uBeat;
      uniform float uLyricPulse;
      uniform float uChorus;
      uniform float uDrop;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vTint;
      void main() {
        vTint = aMeta.w;
        float speed = aMeta.x;
        float phase = aMeta.z;
        vec3 pos = position;
        pos.y = mod(pos.y + uTime * speed, 13.2);
        pos.x += sin(uTime * 0.9 + phase) * 0.55;
        pos.z += cos(uTime * 0.75 + phase * 1.2) * 0.55;
        float env = smoothstep(0.0, 1.4, pos.y) * (1.0 - smoothstep(10.5, 13.2, pos.y));
        float twinkle = 0.44 + 0.22 * sin(uTime * 1.3 + phase) + uBeat * 0.38 + uLyricPulse * 0.22;
        vAlpha = clamp(uChorus * 0.78 + uDrop * 0.42, 0.0, 0.92) * env * twinkle * 0.40;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aMeta.y * (22.0 + uBeat * 8.0) * uPixelRatio * min(1.0, uChorus * 1.1 + uDrop * 0.55) / max(1.0, -mv.z), 0.0, 10.5);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vTint;
      void main() {
        if (vAlpha < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.0);
        vec3 gold = vec3(1.0, 0.86, 0.56);
        vec3 rose = vec3(1.0, 0.52, 0.78);
        vec3 col = mix(gold, rose, vTint);
        gl_FragColor = vec4(col * 0.96, glow * vAlpha);
      }
    `,
  });
  const chorusDustPoints = new THREE.Points(cdGeo, chorusDustMat);
  chorusDustPoints.frustumCulled = false;
  chorusDustPoints.visible = false;
  group.add(chorusDustPoints);

  // 11. Chorus Sweeping Shooting Meteors (10 multi-point streaks across sky dome)
  const METEOR_COUNT = 10;
  const METEOR_TAIL = 14;
  const meteorPos = new Float32Array(METEOR_COUNT * METEOR_TAIL * 3);
  const meteorMeta = new Float32Array(METEOR_COUNT * METEOR_TAIL * 2); // [tailRatio, seed]
  const meteors = [];
  for (let m = 0; m < METEOR_COUNT; m++) {
    const dirSign = m % 2 === 0 ? 1 : -1;
    meteors.push({
      dirSign,
      startX: dirSign * (-16 - r() * 16),
      startY: 10.5 + r() * 8.5,
      startZ: -18 - r() * 15,
      vx: dirSign * (16 + r() * 8),
      vy: -(4.4 + r() * 3.0),
      vz: 2.5 + r() * 3.2,
      period: 1.55 + (m % 4) * 0.32,
      phase: m * 0.34,
    });
    for (let k = 0; k < METEOR_TAIL; k++) {
      const idx = m * METEOR_TAIL + k;
      meteorMeta[idx * 2] = 1.0 - k / METEOR_TAIL;
      meteorMeta[idx * 2 + 1] = m / METEOR_COUNT;
    }
  }
  const meteorGeo = new THREE.BufferGeometry();
  const meteorPosAttr = new THREE.BufferAttribute(meteorPos, 3);
  meteorGeo.setAttribute('position', meteorPosAttr);
  meteorGeo.setAttribute('aMeta', new THREE.BufferAttribute(meteorMeta, 2));
  const meteorUniforms = {
    uChorus: { value: 0 },
    uDrop: { value: 0 },
    uFinale: { value: 0 },
    uPixelRatio: { value: dpr },
  };
  const meteorMat = new THREE.ShaderMaterial({
    uniforms: meteorUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec2 aMeta;
      uniform float uChorus;
      uniform float uDrop;
      uniform float uFinale;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vRatio;
      void main() {
        vRatio = aMeta.x;
        float visStrength = max(clamp(uChorus * 0.72 + uDrop * 0.45, 0.0, 0.92), uFinale * 0.62);
        vAlpha = visStrength * pow(aMeta.x, 1.5);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((14.0 + 38.0 * pow(aMeta.x, 2.2)) * min(1.05, max(uChorus + uDrop * 0.65, uFinale * 0.95)) * uPixelRatio / max(1.0, -mv.z), 0.0, 15.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vRatio;
      void main() {
        if (vAlpha < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.0);
        vec3 col = mix(vec3(0.76, 0.9, 1.0), vec3(1.0, 0.92, 0.72), vRatio);
        gl_FragColor = vec4(col * 1.15, glow * vAlpha);
      }
    `,
  });
  const meteorPoints = new THREE.Points(meteorGeo, meteorMat);
  meteorPoints.frustumCulled = false;
  meteorPoints.visible = false;
  group.add(meteorPoints);

  // 12. 3D Expanding Galactic Supernova Shockwave Ring (Chorus Transition Spectacle)
  const chorusShockUniforms = {
    uTime: { value: 0 },
    uDrop: { value: 0 },
  };
  const chorusShockGeo = new THREE.PlaneGeometry(54, 54);
  chorusShockGeo.rotateX(-Math.PI / 2);
  const chorusShockMat = new THREE.ShaderMaterial({
    uniforms: chorusShockUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDrop;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);
        float progress = 1.0 - clamp(uDrop, 0.0, 1.0);
        float r1 = 0.04 + pow(max(0.0001, progress), 0.78) * 0.92;
        float r2 = max(0.0, r1 - 0.11);

        float ring1 = exp(-pow((r - r1) / 0.018, 2.0));
        float trail1 = smoothstep(r1 - 0.12, r1, r) * step(r, r1) * 0.14;
        float ring2 = exp(-pow((r - r2) / 0.016, 2.0)) * step(0.02, r2);

        float rays = 0.60 + 0.40 * sin(ang * 16.0 - uTime * 4.4) * cos(ang * 6.0 + uTime * 2.5);
        float env = smoothstep(0.0, 0.08, progress) * pow(max(0.0001, clamp(uDrop, 0.0, 1.0)), 0.78) * (1.0 - smoothstep(0.86, 1.0, r));

        vec3 gold = vec3(1.0, 0.88, 0.56);
        vec3 rose = vec3(1.0, 0.48, 0.80);
        vec3 diamond = vec3(0.86, 0.96, 1.0);

        vec3 col1 = mix(gold, diamond, 0.42 * rays) * (ring1 * (0.62 + 0.24 * rays) + trail1);
        vec3 col2 = rose * ring2 * 0.48;
        vec3 finalCol = (col1 + col2) * env;
        float alpha = clamp((ring1 * 0.36 + trail1 * 0.22 + ring2 * 0.28) * env, 0.0, 0.38);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(finalCol * 0.48, alpha);
      }
    `,
  });
  const chorusShockMesh = new THREE.Mesh(chorusShockGeo, chorusShockMat);
  chorusShockMesh.position.y = 2.6;
  chorusShockMesh.frustumCulled = false;
  chorusShockMesh.visible = false;
  group.add(chorusShockMesh);

  // 13. Billboarded 3D Vertical Starburst Portal Halo & God-Ray Beams (Chorus Drop Climax)
  const chorusPortalUniforms = {
    uTime: { value: 0 },
    uDrop: { value: 0 },
  };
  const chorusPortalGeo = new THREE.PlaneGeometry(44, 44);
  const chorusPortalMat = new THREE.ShaderMaterial({
    uniforms: chorusPortalUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDrop;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);
        float progress = 1.0 - clamp(uDrop, 0.0, 1.0);
        float pPow = pow(max(0.0001, progress), 0.72);
        float dropEnv = smoothstep(0.0, 0.09, progress) * pow(max(0.0001, clamp(uDrop, 0.0, 1.0)), 0.72) * (1.0 - smoothstep(0.82, 1.0, r));

        // 16 rotating anamorphic starburst god-ray beams + soft flare core
        float beamsMain = pow(max(0.0001, cos(ang * 8.0 + uTime * 2.2)), 5.0);
        float beamsSub = pow(max(0.0001, sin(ang * 12.0 - uTime * 3.1)), 6.0) * 0.65;
        float rayFade = (1.0 - smoothstep(0.05, 0.96, r)) * exp(-r * 1.45);
        float portalRing = exp(-pow((r - (0.08 + pPow * 0.85)) / 0.042, 2.0));
        float echoHalo = exp(-pow((r - max(0.0, pPow * 0.85 - 0.10)) / 0.036, 2.0)) * step(0.14, progress);

        vec3 gold = vec3(1.0, 0.86, 0.52);
        vec3 rose = vec3(1.0, 0.48, 0.80);
        vec3 ice = vec3(0.74, 0.92, 1.0);

        vec3 col = mix(gold, ice, 0.35) * (beamsMain + beamsSub) * rayFade * 0.48
          + mix(gold, rose, 0.38) * portalRing * 0.52
          + rose * echoHalo * 0.42;
        float alpha = clamp(((beamsMain + beamsSub) * rayFade * 0.16 + portalRing * 0.26 + echoHalo * 0.18) * dropEnv, 0.0, 0.44);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * dropEnv, alpha);
      }
    `,
  });
  const chorusPortalMesh = new THREE.Mesh(chorusPortalGeo, chorusPortalMat);
  chorusPortalMesh.position.set(0, 3.4, -3.6);
  chorusPortalMesh.frustumCulled = false;
  chorusPortalMesh.visible = false;
  group.add(chorusPortalMesh);

  // 14. Finale Wishing Sky Lanterns ("许愿星灯") ascending into the aurora night
  const LANTERN_COUNT = isMobile ? 28 : 44;
  const lanPos = new Float32Array(LANTERN_COUNT * 3);
  const lanMeta = new Float32Array(LANTERN_COUNT * 4); // [speed, phase, size, tint]
  for (let i = 0; i < LANTERN_COUNT; i++) {
    const ang = (i / LANTERN_COUNT) * TAU + (r() - 0.5) * 0.28;
    const rad = 5.8 + r() * 8.5;
    lanPos[i * 3] = Math.cos(ang) * rad;
    lanPos[i * 3 + 1] = 1.2 + r() * 13.0;
    lanPos[i * 3 + 2] = Math.sin(ang) * rad;
    lanMeta[i * 4] = 0.44 + r() * 0.36;
    lanMeta[i * 4 + 1] = r() * TAU;
    lanMeta[i * 4 + 2] = 0.92 + r() * 0.62;
    lanMeta[i * 4 + 3] = r();
  }
  const lanGeo = new THREE.BufferGeometry();
  lanGeo.setAttribute('position', new THREE.BufferAttribute(lanPos, 3));
  lanGeo.setAttribute('aMeta', new THREE.BufferAttribute(lanMeta, 4));
  const lanternUniforms = {
    uTime: { value: 0 },
    uFinale: { value: 0 },
    uBeat: { value: 0 },
    uLyricPulse: { value: 0 },
    uPixelRatio: { value: dpr },
  };
  const maxLanternPx = isMobile ? 42.0 : 46.0;
  const lanternMat = new THREE.ShaderMaterial({
    uniforms: lanternUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uFinale;
      uniform float uBeat;
      uniform float uLyricPulse;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vTint;
      varying float vFlicker;
      void main() {
        vTint = aMeta.w;
        float speed = aMeta.x;
        float phase = aMeta.y;
        float size = aMeta.z;
        vec3 pos = position;
        pos.y = mod(pos.y + uTime * speed, 14.5) + 0.5;
        pos.x += sin(uTime * 0.55 + phase) * 0.55;
        pos.z += cos(uTime * 0.42 + phase * 1.3) * 0.42;
        float env = smoothstep(0.5, 2.1, pos.y) * (1.0 - smoothstep(11.8, 14.8, pos.y));
        float flicker = 0.90 + 0.10 * sin(uTime * 3.4 + phase * 3.0) + uBeat * 0.12 + uLyricPulse * 0.08;
        vFlicker = flicker;
        vAlpha = clamp(uFinale, 0.0, 1.0) * env;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(size * 260.0 * uPixelRatio / max(1.5, -mv.z), 11.0, ${maxLanternPx.toFixed(1)}) * step(0.01, vAlpha);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vTint;
      varying float vFlicker;
      void main() {
        if (vAlpha < 0.01) discard;
        vec2 uv = (gl_PointCoord - 0.5) * 2.0;
        uv.y = -uv.y;
        float dCenter = length(uv);
        if (dCenter > 1.0) discard;

        // Tapered rectangular sky-lantern silhouette + warm candle flame core
        float halfW = mix(0.26, 0.40, smoothstep(-0.56, 0.46, uv.y));
        vec2 q = abs(uv) - vec2(halfW, 0.54);
        float boxDist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.06;
        float bodyMask = 1.0 - smoothstep(-0.04, 0.09, boxDist);
        float core = exp(-length((uv - vec2(0.0, -0.32)) * vec2(1.4, 1.15)) * 3.6);
        float aura = exp(-dCenter * 2.4) * 0.34;

        vec3 coreCol = vec3(1.0, 0.95, 0.78);
        vec3 amberCol = mix(vec3(1.0, 0.68, 0.28), vec3(0.98, 0.58, 0.34), vTint);
        vec3 crownCol = vec3(0.95, 0.52, 0.26);
        vec3 bodyCol = mix(amberCol, crownCol, smoothstep(-0.2, 0.55, uv.y));
        vec3 finalCol = mix(bodyCol, coreCol, clamp(core * 0.85, 0.0, 1.0)) * vFlicker;
        float alpha = clamp((bodyMask * 0.84 + aura) * vAlpha, 0.0, 0.92);
        gl_FragColor = vec4(finalCol * 0.95, alpha);
      }
    `,
  });
  const lanternPoints = new THREE.Points(lanGeo, lanternMat);
  lanternPoints.frustumCulled = false;
  lanternPoints.visible = false;
  group.add(lanternPoints);

  // 15. 38 Orbiting Memory Fireflies ("回忆星灵") with Gossamer Trails
  const FIREFLY_COUNT = 38;
  const FIREFLY_TRAIL = 5;
  const fireflyTotal = FIREFLY_COUNT * FIREFLY_TRAIL;
  const ffPos = new Float32Array(fireflyTotal * 3);
  const ffMeta = new Float32Array(fireflyTotal * 4); // [tailRatio, tint, isHead, phase]
  const fireflies = [];
  for (let i = 0; i < FIREFLY_COUNT; i++) {
    const tint = i % 2 === 0 ? 0.15 + r() * 0.25 : 0.65 + r() * 0.35;
    const phase = r() * TAU;
    fireflies.push({
      angle0: (i / FIREFLY_COUNT) * TAU + r() * 0.35,
      heightPhase: i / FIREFLY_COUNT,
      speed: (i % 2 === 0 ? 1 : -1) * (0.42 + r() * 0.30),
      riseSpeed: 0.045 + r() * 0.040,
      radialPad: 0.42 + r() * 0.73,
      phase,
      tint,
    });
    for (let k = 0; k < FIREFLY_TRAIL; k++) {
      const idx = i * FIREFLY_TRAIL + k;
      ffMeta[idx * 4] = 1.0 - k / FIREFLY_TRAIL;
      ffMeta[idx * 4 + 1] = tint;
      ffMeta[idx * 4 + 2] = k === 0 ? 1.0 : 0.0;
      ffMeta[idx * 4 + 3] = phase;
    }
  }
  const ffGeo = new THREE.BufferGeometry();
  const ffPosAttr = new THREE.BufferAttribute(ffPos, 3);
  ffGeo.setAttribute('position', ffPosAttr);
  ffGeo.setAttribute('aMeta', new THREE.BufferAttribute(ffMeta, 4));
  const fireflyUniforms = {
    uTime: { value: 0 },
    uFinale: { value: 0 },
    uBeat: { value: 0 },
    uLyricPulse: { value: 0 },
    uPixelRatio: { value: dpr },
  };
  const fireflyMat = new THREE.ShaderMaterial({
    uniforms: fireflyUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uFinale;
      uniform float uBeat;
      uniform float uLyricPulse;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vTint;
      varying float vTail;
      void main() {
        float tailRatio = aMeta.x;
        vTint = aMeta.y;
        vTail = tailRatio;
        float pulse = 0.78 + 0.16 * sin(uTime * 2.2 + aMeta.w) + uBeat * 0.24 + uLyricPulse * 0.14;
        vAlpha = clamp(uFinale, 0.0, 1.0) * pow(tailRatio, 1.8) * pulse;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float baseSz = mix(10.0, 26.0, aMeta.z);
        gl_PointSize = clamp(baseSz * (0.5 + 0.5 * tailRatio) * (1.0 + uBeat * 0.25) * uPixelRatio / max(1.0, -mv.z), 0.0, 12.0) * step(0.01, vAlpha);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vTint;
      varying float vTail;
      void main() {
        if (vAlpha < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.0);
        vec3 champagne = vec3(1.0, 0.90, 0.62);
        vec3 rosePearl = vec3(1.0, 0.72, 0.86);
        vec3 col = mix(champagne, rosePearl, vTint);
        gl_FragColor = vec4(col * (0.85 + 0.25 * vTail), glow * vAlpha);
      }
    `,
  });
  const fireflyPoints = new THREE.Points(ffGeo, fireflyMat);
  fireflyPoints.frustumCulled = false;
  fireflyPoints.visible = false;
  group.add(fireflyPoints);

  return {
    spawnIceRipple,
    getFloorMesh: () => floorMesh,
    update(time, { progress, ringExpand, ringWave, audio, bass = 0, beat = 0, lyricPulse = 0, scatter = 0, chorus = 0, chorusDrop = 0, finale = 0, snowIntensity, theme, auroraWeights = [1, 0, 0, 0, 0], starPos, starReflect = 0, cameraQuat = null }) {
      const dt = lastTime > 0 ? Math.min(0.05, Math.max(0.001, time - lastTime)) : 0.016;
      lastTime = time;

      splashUniforms.uColor.value.copy(theme.ribbonA).lerp(new THREE.Color('#c8f4ff'), 0.6);
      for (let i = 0; i < SPLASH_COUNT; i++) {
        if (splashLife[i] > 0) {
          splashLife[i] = Math.max(0, splashLife[i] - dt / splashMaxLife[i]);
          splashVel[i * 3 + 1] -= 3.2 * dt;
          splashPos[i * 3] += splashVel[i * 3] * dt;
          splashPos[i * 3 + 1] = Math.max(0.01, splashPos[i * 3 + 1] + splashVel[i * 3 + 1] * dt);
          splashPos[i * 3 + 2] += splashVel[i * 3 + 2] * dt;
        }
      }
      splashPosAttr.needsUpdate = true;
      splashLifeAttr.needsUpdate = true;

      const giftVis =
        THREE.MathUtils.smoothstep(progress, 0.55, 0.96) *
        (1.0 - THREE.MathUtils.smoothstep(scatter, 0.08, 0.62));
      giftsGroup.visible = giftVis > 0.01;
      if (giftsGroup.visible) {
        giftSharedUniforms.uTime.value = time;
        giftSharedUniforms.uVis.value = giftVis;
        giftSharedUniforms.uAudio.value = audio + bass * 0.65;
        const popScale = 0.4 + 0.6 * giftVis;
        const beatScale = 1.0 + bass * 0.06;
        giftsGroup.scale.set(1.0, popScale, 1.0);
        for (const ge of giftEntries) {
          const s = beatScale * (1.0 + Math.sin(time * 2.0 + ge.phase) * 0.015);
          ge.group.scale.setScalar(s);
          ge.coreMat.opacity = 0.34 * giftVis;
          ge.ribbonMat.opacity = (0.72 + bass * 0.28) * giftVis;
        }
      }

      starUniforms.uTime.value = time;
      starUniforms.uBeat.value = beat;
      starUniforms.uLyricPulse.value = lyricPulse;
      starUniforms.uChorus.value = chorus;
      auroraUniforms.uTime.value = time;
      auroraUniforms.uAudio.value = audio;
      auroraUniforms.uChorus.value = chorus + chorusDrop * 0.35;
      auroraUniforms.uWeights0.value.set(
        auroraWeights[0],
        auroraWeights[1],
        auroraWeights[2],
        auroraWeights[3]
      );
      auroraUniforms.uStormWeight.value = auroraWeights[4];
      auroraUniforms.uAuroraA.value.copy(theme.auroraA);
      auroraUniforms.uAuroraB.value.copy(theme.auroraB);
      auroraUniforms.uAuroraC.value.copy(theme.auroraC);

      floorUniforms.uTime.value = time;
      floorUniforms.uProgress.value = progress;
      floorUniforms.uScatter.value = scatter;
      floorUniforms.uAudio.value = audio + bass * 0.7;
      floorUniforms.uChorus.value = chorus;
      floorUniforms.uChorusDrop.value = chorusDrop;
      floorUniforms.uRingColor.value.copy(theme.groundRing);
      floorUniforms.uAccentColor.value.copy(theme.ribbonA);
      floorUniforms.uAuroraA.value.copy(theme.auroraA);
      floorUniforms.uAuroraC.value.copy(theme.auroraC);
      floorUniforms.uStormWeight.value = auroraWeights[4];
      if (starPos) floorUniforms.uStarPos.value.copy(starPos);
      floorUniforms.uStarReflect.value = starReflect;

      ringUniforms.uTime.value = time;
      ringUniforms.uReveal.value = Math.min(1, progress * 3.5 + 0.25);
      ringUniforms.uExpand.value = ringExpand;
      ringUniforms.uWave.value = ringWave;
      ringUniforms.uAudio.value = audio;
      ringUniforms.uBeat.value = beat;
      ringUniforms.uLyricPulse.value = lyricPulse;
      ringUniforms.uChorus.value = chorus + chorusDrop * 0.32;
      ringUniforms.uDrop.value = chorusDrop;
      ringUniforms.uRingColor.value.copy(theme.groundRing);
      ringUniforms.uAccentColor.value.copy(theme.ribbonA);

      snowUniforms.uTime.value = time;
      snowUniforms.uSnowIntensity.value = snowIntensity;
      snowUniforms.uBeat.value = beat;
      snowUniforms.uChorus.value = chorus;

      chorusDustPoints.visible = chorus > 0.01 || chorusDrop > 0.02;
      if (chorusDustPoints.visible) {
        chorusDustUniforms.uTime.value = time;
        chorusDustUniforms.uBeat.value = beat;
        chorusDustUniforms.uLyricPulse.value = lyricPulse;
        chorusDustUniforms.uChorus.value = chorus;
        chorusDustUniforms.uDrop.value = chorusDrop;
      }

      chorusShockMesh.visible = chorusDrop > 0.01;
      if (chorusShockMesh.visible) {
        chorusShockUniforms.uTime.value = time;
        chorusShockUniforms.uDrop.value = chorusDrop;
      }

      chorusPortalMesh.visible = chorusDrop > 0.01;
      if (chorusPortalMesh.visible) {
        chorusPortalUniforms.uTime.value = time;
        chorusPortalUniforms.uDrop.value = chorusDrop;
        if (cameraQuat) chorusPortalMesh.quaternion.copy(cameraQuat);
      }

      meteorPoints.visible = chorus > 0.05 || chorusDrop > 0.04 || finale > 0.02;
      if (meteorPoints.visible) {
        meteorUniforms.uChorus.value = chorus;
        meteorUniforms.uDrop.value = chorusDrop;
        meteorUniforms.uFinale.value = finale;
        const isOutroOnly = chorus <= 0.05 && chorusDrop <= 0.04;
        for (let m = 0; m < METEOR_COUNT; m++) {
          if (isOutroOnly && m >= 4) {
            for (let k = 0; k < METEOR_TAIL; k++) {
              meteorMeta[(m * METEOR_TAIL + k) * 2] = 0;
            }
            continue;
          }
          const mt = meteors[m];
          const effPeriod = isOutroOnly ? mt.period * 2.9 : mt.period;
          const phaseShift = isOutroOnly ? mt.phase * 2.5 : mt.phase;
          const cycle = ((time + phaseShift) % effPeriod) / effPeriod;
          const active = cycle < 0.55;
          const u = active ? cycle / 0.55 : 0;
          const fadeEnv = active ? Math.sin(u * Math.PI) : 0;
          for (let k = 0; k < METEOR_TAIL; k++) {
            const idx = m * METEOR_TAIL + k;
            const tu = Math.max(0, u - k * 0.022);
            meteorPos[idx * 3] = mt.startX + mt.vx * tu;
            meteorPos[idx * 3 + 1] = mt.startY + mt.vy * tu;
            meteorPos[idx * 3 + 2] = mt.startZ + mt.vz * tu;
            meteorMeta[idx * 2] = (1.0 - k / METEOR_TAIL) * fadeEnv;
          }
        }
        meteorPosAttr.needsUpdate = true;
        meteorGeo.attributes.aMeta.needsUpdate = true;
      }

      lanternPoints.visible = finale > 0.01;
      if (lanternPoints.visible) {
        lanternUniforms.uTime.value = time;
        lanternUniforms.uFinale.value = finale;
        lanternUniforms.uBeat.value = beat;
        lanternUniforms.uLyricPulse.value = lyricPulse;
      }

      fireflyPoints.visible = finale > 0.01;
      if (fireflyPoints.visible) {
        fireflyUniforms.uTime.value = time;
        fireflyUniforms.uFinale.value = finale;
        fireflyUniforms.uBeat.value = beat;
        fireflyUniforms.uLyricPulse.value = lyricPulse;
        for (let i = 0; i < FIREFLY_COUNT; i++) {
          const ff = fireflies[i];
          for (let k = 0; k < FIREFLY_TRAIL; k++) {
            const idx = i * FIREFLY_TRAIL + k;
            const tSample = time - k * 0.085;
            const rawH = ff.heightPhase + tSample * ff.riseSpeed;
            const hNorm = rawH - Math.floor(rawH);
            const yPos = 0.35 + hNorm * 6.0;
            const coneR = (1.0 - hNorm * 0.88) * 2.65 + ff.radialPad + Math.sin(tSample * 1.4 + ff.phase) * 0.22;
            const ang = ff.angle0 + tSample * ff.speed;
            ffPos[idx * 3] = Math.cos(ang) * coneR;
            ffPos[idx * 3 + 1] = yPos;
            ffPos[idx * 3 + 2] = Math.sin(ang) * coneR;
          }
        }
        ffPosAttr.needsUpdate = true;
      }
    },
  };
}
