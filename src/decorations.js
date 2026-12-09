import * as THREE from 'three';
import { TAU, TREE_CONFIG, random } from './common.js';

function createFlareTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;

  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0, 'rgba(255, 252, 235, 1)');
  grad.addColorStop(0.18, 'rgba(255, 232, 165, 0.72)');
  grad.addColorStop(0.5, 'rgba(255, 200, 110, 0.16)');
  grad.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle cross-flare rays
  ctx.save();
  ctx.translate(cx, cx);
  for (let i = 0; i < 2; i++) {
    ctx.rotate(Math.PI / 2);
    const ray = ctx.createLinearGradient(-cx, 0, cx, 0);
    ray.addColorStop(0, 'rgba(255, 240, 195, 0)');
    ray.addColorStop(0.5, 'rgba(255, 246, 215, 0.78)');
    ray.addColorStop(1, 'rgba(255, 240, 195, 0)');
    ctx.fillStyle = ray;
    ctx.fillRect(-cx, -2.5, size, 5);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates the Bethlehem 3D + Particle Star topper,
 * opening sky comet helix, twin tree energy ribbons,
 * instanced metallic ornaments, crystal snowflakes, and warm fairy lights.
 */
export function createDecorations(scene, firData, cfg = TREE_CONFIG) {
  const r = random(991225);
  const H = cfg.height;
  const R = cfg.radius;
  const group = new THREE.Group();
  scene.add(group);

  // =========================================================
  // 1. Bethlehem Star Topper (3D crystalline core + 2,200 sparkling outline particles + flare)
  // =========================================================
  const starGroup = new THREE.Group();
  group.add(starGroup);

  // Build 2D 5-pointed star vertices for both extruded core and particle outline
  const outerR = 0.42;
  const innerR = 0.175;
  const starPts2D = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const ang = (i / 10) * TAU + Math.PI / 2;
    starPts2D.push(new THREE.Vector2(Math.cos(ang) * rad, Math.sin(ang) * rad));
  }

  const starShape = new THREE.Shape(starPts2D);
  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.03,
    bevelThickness: 0.04,
  });
  starGeo.center();
  const starCoreMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffe8a8'),
    emissive: new THREE.Color('#ffd373'),
    emissiveIntensity: 1.45,
    metalness: 0.85,
    roughness: 0.18,
  });
  const starCoreMesh = new THREE.Mesh(starGeo, starCoreMat);
  starGroup.add(starCoreMesh);

  // 2,200 starlight particles tracing edges & facets (iconic look from video frame 4)
  const starPartCount = 2200;
  const spPos = new Float32Array(starPartCount * 3);
  const spRand = new Float32Array(starPartCount * 2);
  for (let i = 0; i < starPartCount; i++) {
    const mode = r();
    let x = 0;
    let y = 0;
    let z = (r() - 0.5) * 0.14;
    if (mode < 0.72) {
      // Trace star perimeter edges
      const edgeIdx = Math.floor(r() * 10);
      const a = starPts2D[edgeIdx];
      const b = starPts2D[(edgeIdx + 1) % 10];
      const t = r();
      x = THREE.MathUtils.lerp(a.x, b.x, t) + (r() - 0.5) * 0.032;
      y = THREE.MathUtils.lerp(a.y, b.y, t) + (r() - 0.5) * 0.032;
    } else {
      // Trace inner facet spokes from center to tips
      const tipIdx = Math.floor(r() * 5) * 2;
      const tip = starPts2D[tipIdx];
      const t = Math.pow(r(), 0.7);
      x = tip.x * t + (r() - 0.5) * 0.025;
      y = tip.y * t + (r() - 0.5) * 0.025;
      z = (1 - t) * (r() > 0.5 ? 0.09 : -0.09);
    }
    spPos[i * 3] = x;
    spPos[i * 3 + 1] = y;
    spPos[i * 3 + 2] = z;
    spRand[i * 2] = r();
    spRand[i * 2 + 1] = r();
  }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  spGeo.setAttribute('aRand', new THREE.BufferAttribute(spRand, 2));
  const starPartUniforms = {
    uTime: { value: 0 },
    uAudio: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uStarColor: { value: new THREE.Color('#ffe9a6') },
  };
  const spMat = new THREE.ShaderMaterial({
    uniforms: starPartUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec2 aRand;
      uniform float uTime;
      uniform float uAudio;
      uniform float uPixelRatio;
      varying float vTwinkle;
      void main() {
        vTwinkle = 0.6 + 0.4 * sin(uTime * (3.2 + aRand.x * 3.0) + aRand.y * 6.2831);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((20.0 + 16.0 * aRand.x) * (1.0 + uAudio * 0.35) * uPixelRatio / max(1.0, -mv.z), 1.5, 14.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uStarColor;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(uStarColor * (1.35 + vTwinkle * 0.75), glow);
      }
    `,
  });
  starGroup.add(new THREE.Points(spGeo, spMat));

  const starFlare = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createFlareTexture(),
      color: 0xffe8ad,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  starFlare.scale.set(2.2, 2.2, 1);
  starGroup.add(starFlare);

  // =========================================================
  // 1B. Opening Shooting-Star Ice-Skim & Spiral Ascent Trail + Wake
  // =========================================================
  const flightPoints = [
    new THREE.Vector3(-11.2, 4.6, -4.2),
    new THREE.Vector3(-5.2, 1.55, 1.2),
    new THREE.Vector3(-1.2, 0.58, 2.85),
    new THREE.Vector3(2.537, 0.36, 0.254),
  ];
  const spiralSamples = 180;
  for (let i = 1; i <= spiralSamples; i++) {
    const s = i / spiralSamples;
    const ang = 0.1 + s * TAU * 3.0;
    const rad = 2.55 * Math.pow(1 - s, 1.18);
    const y = THREE.MathUtils.lerp(0.36, H + 0.36, s);
    flightPoints.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
  }
  const flightCurve = new THREE.CatmullRomCurve3(flightPoints);

  const cometTailUniforms = {
    uStarU: { value: 0 },
    uTrailOpacity: { value: 1 },
    uColorA: { value: new THREE.Color('#d8eeff') },
    uColorB: { value: new THREE.Color('#ffffff') },
  };
  const cometTailGeo = new THREE.TubeGeometry(flightCurve, 340, 0.026, 6, false);
  const cometTailMat = new THREE.ShaderMaterial({
    uniforms: cometTailUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uStarU;
      uniform float uTrailOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        float distBehind = uStarU - vUv.x;
        if (distBehind < 0.0 || distBehind > 0.26 || uTrailOpacity < 0.01) discard;
        float taper = pow(1.0 - distBehind / 0.26, 2.2);
        vec3 col = mix(uColorA, uColorB, 0.45 + taper * 0.55);
        gl_FragColor = vec4(col * (1.2 + taper * 1.15), taper * uTrailOpacity * 0.92);
      }
    `,
  });
  const cometTailMesh = new THREE.Mesh(cometTailGeo, cometTailMat);
  cometTailMesh.frustumCulled = false;
  group.add(cometTailMesh);

  // Glittering Stardust Wake along the shooting-star path (1,800 particles)
  const wakeCount = 1800;
  const wakePos = new Float32Array(wakeCount * 3);
  const wakeMeta = new Float32Array(wakeCount * 3); // [u, randA, randB]
  for (let i = 0; i < wakeCount; i++) {
    const u = r();
    const pt = flightCurve.getPointAt(u);
    wakePos[i * 3] = pt.x + (r() - 0.5) * 0.22;
    wakePos[i * 3 + 1] = pt.y + (r() - 0.5) * 0.16;
    wakePos[i * 3 + 2] = pt.z + (r() - 0.5) * 0.22;
    wakeMeta[i * 3] = u;
    wakeMeta[i * 3 + 1] = r();
    wakeMeta[i * 3 + 2] = r();
  }
  const wakeGeo = new THREE.BufferGeometry();
  wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePos, 3));
  wakeGeo.setAttribute('aMeta', new THREE.BufferAttribute(wakeMeta, 3));
  const wakeUniforms = {
    uTime: { value: 0 },
    uStarU: { value: 0 },
    uTrailOpacity: { value: 1 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uColor: { value: new THREE.Color('#e6f4ff') },
  };
  const wakeMat = new THREE.ShaderMaterial({
    uniforms: wakeUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uStarU;
      uniform float uTrailOpacity;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        float distBehind = uStarU - aMeta.x;
        float wakeFade = step(0.0, distBehind) * (1.0 - smoothstep(0.0, 0.30, distBehind)) * uTrailOpacity;
        vec3 pos = position;
        pos.y += distBehind * (0.45 + aMeta.y * 0.65);
        pos.x += sin(uTime * 3.0 + aMeta.z * 6.28) * distBehind * 0.35;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float twinkle = 0.55 + 0.45 * sin(uTime * 8.0 + aMeta.y * 6.2831);
        vAlpha = wakeFade * twinkle;
        gl_PointSize = clamp((18.0 + 18.0 * aMeta.z) * wakeFade * uPixelRatio / max(1.0, -mv.z), 0.0, 14.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(uColor * 1.4, glow * vAlpha);
      }
    `,
  });
  const wakePoints = new THREE.Points(wakeGeo, wakeMat);
  wakePoints.frustumCulled = false;
  group.add(wakePoints);

  // Crowning Starburst Shockwave Ring at Tree Apex
  const shockGeo = new THREE.RingGeometry(0.18, 0.26, 48);
  const shockMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shockRing = new THREE.Mesh(shockGeo, shockMat);
  shockRing.position.set(0, H + 0.36, 0);
  group.add(shockRing);

  // =========================================================
  // 2. Act 1-2 Opening Sky Comet Streams (4,500 particles)
  // =========================================================
  const skyCometCount = 4500;
  const scMeta = new Float32Array(skyCometCount * 4); // [t0, lane, offset, rand]
  const scPos = new Float32Array(skyCometCount * 3);
  for (let i = 0; i < skyCometCount; i++) {
    scMeta[i * 4] = r(); // progress along stream
    scMeta[i * 4 + 1] = i % 2; // 2 counter-sweeping streams
    scMeta[i * 4 + 2] = (r() - 0.5) * 0.55;
    scMeta[i * 4 + 3] = r();
  }
  const scGeo = new THREE.BufferGeometry();
  scGeo.setAttribute('position', new THREE.BufferAttribute(scPos, 3));
  scGeo.setAttribute('aMeta', new THREE.BufferAttribute(scMeta, 4));
  const skyCometUniforms = {
    uTime: { value: 0 },
    uIntroComet: { value: 1 }, // 1 during Act 1-2, fades to 0 as tree forms
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uColorA: { value: new THREE.Color('#ffcf6e') },
    uColorB: { value: new THREE.Color('#7de2ff') },
  };
  const scMat = new THREE.ShaderMaterial({
    uniforms: skyCometUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uIntroComet;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vLane;

      void main() {
        float t = fract(aMeta.x + uTime * 0.24);
        float lane = aMeta.y;
        vLane = lane;
        float spread = aMeta.z;
        float rand = aMeta.w;

        // Sweeping 3D ribbon from wide sky to swirling center above base
        float dirSign = lane < 0.5 ? 1.0 : -1.0;
        float ang = (1.0 - t) * 5.2 * dirSign + lane * 2.1;
        float rad = mix(11.5, 0.55, smoothstep(0.0, 0.92, t)) + spread * (1.4 - t * 0.8);
        float y = mix(6.8, 1.35, pow(t, 0.85)) + sin(t * 9.0 + lane * 3.14) * 0.95 + spread * 0.55;

        vec3 pos = vec3(cos(ang) * rad, y, sin(ang) * rad);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;

        float fadeEdges = smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.82, 1.0, t));
        vAlpha = fadeEdges * uIntroComet * (0.45 + 0.55 * rand);

        float sz = (38.0 + 40.0 * rand) * uPixelRatio * uIntroComet / max(1.0, -mv.z);
        gl_PointSize = clamp(sz, 0.0, 24.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying float vAlpha;
      varying float vLane;
      void main() {
        if (vAlpha < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        vec3 col = mix(uColorA, uColorB, vLane * 0.65);
        gl_FragColor = vec4(col * 1.45, glow * vAlpha);
      }
    `,
  });
  const skyComets = new THREE.Points(scGeo, scMat);
  skyComets.frustumCulled = false;
  group.add(skyComets);

  // =========================================================
  // 3. Twin Counter-Rotating Tree Spiral Ribbons (5,600 particles)
  // =========================================================
  const ribbonCount = 5600;
  const rbPos = new Float32Array(ribbonCount * 3);
  const rbMeta = new Float32Array(ribbonCount * 4); // [t, lane, randA, randB]
  for (let i = 0; i < ribbonCount; i++) {
    const lane = i < ribbonCount * 0.68 ? 0 : 1; // primary golden ribbon + secondary delicate ribbon
    const t = r();
    const turns = lane === 0 ? 4.35 : -3.2;
    const baseAngle = t * TAU * turns + lane * 1.8;
    const coneR = R * (1 - t * 0.92) + 0.16 + (r() - 0.5) * 0.14;
    const y = 0.24 + t * (H - 0.12) + (r() - 0.5) * 0.12;

    rbPos[i * 3] = Math.cos(baseAngle) * coneR;
    rbPos[i * 3 + 1] = y;
    rbPos[i * 3 + 2] = Math.sin(baseAngle) * coneR;

    rbMeta[i * 4] = t;
    rbMeta[i * 4 + 1] = lane;
    rbMeta[i * 4 + 2] = r();
    rbMeta[i * 4 + 3] = r();
  }
  const rbGeo = new THREE.BufferGeometry();
  rbGeo.setAttribute('position', new THREE.BufferAttribute(rbPos, 3));
  rbGeo.setAttribute('aMeta', new THREE.BufferAttribute(rbMeta, 4));

  const ribbonUniforms = {
    uTime: { value: 0 },
    uRibbonProgress: { value: 0 },
    uScatter: { value: 0 },
    uAudio: { value: 0 },
    uBeat: { value: 0 },
    uLyricPulse: { value: 0 },
    uChorus: { value: 0 },
    uDrop: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uRibbonA: { value: new THREE.Color('#ffcf6e') },
    uRibbonB: { value: new THREE.Color('#fff2c6') },
  };
  const rbMat = new THREE.ShaderMaterial({
    uniforms: ribbonUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uRibbonProgress;
      uniform float uScatter;
      uniform float uAudio;
      uniform float uBeat;
      uniform float uLyricPulse;
      uniform float uChorus;
      uniform float uDrop;
      uniform float uPixelRatio;

      varying float vAlpha;
      varying float vLane;
      varying float vComet;

      void main() {
        float t = aMeta.x;
        float lane = aMeta.y;
        float randA = aMeta.z;
        float randB = aMeta.w;
        vLane = lane;

        float reveal = smoothstep(t - 0.08, t + 0.02, uRibbonProgress);

        // Gentle orbital rotation around the tree (accelerates gracefully in Chorus)
        float rot = uTime * (lane < 0.5 ? 0.24 + uChorus * 0.16 : -0.18 - uChorus * 0.12);
        float cr = cos(rot);
        float sr = sin(rot);
        vec3 pos = vec3(
          position.x * cr - position.z * sr,
          position.y + sin(uTime * 1.8 + t * 12.0) * (0.03 + uChorus * 0.10 * uScatter),
          position.x * sr + position.z * cr
        );

        // Expand outward slightly when scattered & surge on Chorus Drop
        vec2 radialDir = normalize(pos.xz + vec2(0.0001));
        float dropBurst = sin(clamp(uDrop, 0.0, 1.0) * 3.14159265) * (0.9 + randA * 1.6) * uScatter;
        pos.xz += radialDir * (uScatter * (3.5 + randA * 3.0) + dropBurst);
        pos.y += uScatter * (randB - 0.3) * 2.5 + uChorus * sin(t * 14.0 - uTime * 2.6) * 0.35 * uScatter;

        // Traveling comet pulse along the spiral
        float headT = fract(uTime * 0.22 + lane * 0.5);
        float distHead = min(abs(t - headT), 1.0 - abs(t - headT));
        float comet = (1.0 - smoothstep(0.0, 0.11, distHead));
        vComet = comet;

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;

        float laneFade = lane < 0.5 ? 0.72 : 0.38;
        vAlpha = reveal * laneFade * (0.42 + 0.32 * randA + comet * 0.65 + uAudio * 0.20 + uBeat * 0.38 + uLyricPulse * 0.18 + uChorus * 0.12 + uDrop * 0.28);

        float baseSz = lane < 0.5 ? 21.0 : 14.0;
        float sz = (baseSz * (0.6 + 0.6 * randB) * (1.0 + comet * 0.65 + uBeat * 0.32 + uChorus * 0.12 + uDrop * 0.38)) * uPixelRatio * reveal / max(1.0, -mv.z);
        gl_PointSize = clamp(sz, 0.0, 12.5);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uChorus;
      uniform float uBeat;
      uniform float uDrop;
      uniform vec3 uRibbonA;
      uniform vec3 uRibbonB;
      varying float vAlpha;
      varying float vLane;
      varying float vComet;
      void main() {
        if (vAlpha < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.0);
        vec3 baseCol = mix(uRibbonA, uRibbonB, vLane * 0.7 + vComet * 0.55);
        vec3 chorusCol = mix(vec3(1.0, 0.86, 0.56), vec3(1.0, 0.54, 0.82), vLane);
        vec3 col = mix(baseCol, chorusCol, clamp(uChorus * 0.28 + uDrop * 0.35, 0.0, 0.65));
        gl_FragColor = vec4(col * (0.92 + vComet * 0.52 + uBeat * 0.26 + uChorus * 0.10 + uDrop * 0.28), glow * vAlpha * 0.54);
      }
    `,
  });
  const treeRibbons = new THREE.Points(rbGeo, rbMat);
  treeRibbons.frustumCulled = false;
  group.add(treeRibbons);

  // 3B. Razor-sharp Continuous Glowing Spiral Light-Ribbon (TubeGeometry)
  const tubePts = [];
  const tubeSamples = 180;
  const tubeTurns = 6.5;
  for (let i = 0; i <= tubeSamples; i++) {
    const t = i / tubeSamples;
    const ang = t * TAU * tubeTurns;
    const rad = THREE.MathUtils.lerp(R * 1.06, 0.14, Math.pow(t, 0.96));
    const y = THREE.MathUtils.lerp(0.28, H - 0.1, t);
    tubePts.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
  }
  const spiralCurve = new THREE.CatmullRomCurve3(tubePts);
  const spiralTubeGeo = new THREE.TubeGeometry(spiralCurve, 320, 0.016, 6, false);
  const spiralTubeMat = new THREE.ShaderMaterial({
    uniforms: ribbonUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uScatter;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float rot = uTime * 0.24;
        float cr = cos(rot);
        float sr = sin(rot);
        vec3 pos = vec3(
          position.x * cr - position.z * sr,
          position.y,
          position.x * sr + position.z * cr
        );
        vec2 radDir = normalize(pos.xz + vec2(0.0001));
        pos.xz += radDir * uScatter * 4.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRibbonProgress;
      uniform float uScatter;
      uniform float uAudio;
      uniform vec3 uRibbonA;
      uniform vec3 uRibbonB;
      varying vec2 vUv;
      void main() {
        float t = vUv.x;
        float reveal = smoothstep(t - 0.05, t + 0.01, uRibbonProgress);
        float fadeOut = 1.0 - smoothstep(0.0, 0.75, uScatter);
        float head = fract(uTime * 0.22);
        float distHead = min(abs(t - head), 1.0 - abs(t - head));
        float pulse = 1.0 - smoothstep(0.0, 0.12, distHead);

        vec3 col = mix(uRibbonA, uRibbonB, 0.55 + pulse * 0.45);
        float alpha = reveal * fadeOut * (0.72 + pulse * 0.28);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (1.25 + pulse * 0.95 + uAudio * 0.45), alpha);
      }
    `,
  });
  const spiralTubeMesh = new THREE.Mesh(spiralTubeGeo, spiralTubeMat);
  group.add(spiralTubeMesh);

  // =========================================================
  // 4. Warm Fairy-Light String along Outer Branch Tips (1,500 lights)
  // =========================================================
  const fairySource = firData.fairyPoints;
  const fairyCount = Math.min(1500, Math.max(400, fairySource.length));
  const flPos = new Float32Array(fairyCount * 3);
  const flMeta = new Float32Array(fairyCount * 3); // [birth, phase, rand]
  for (let i = 0; i < fairyCount; i++) {
    const src = fairySource[Math.floor((i / fairyCount) * fairySource.length)];
    flPos[i * 3] = src.pos.x;
    flPos[i * 3 + 1] = src.pos.y;
    flPos[i * 3 + 2] = src.pos.z;
    flMeta[i * 3] = src.birth;
    flMeta[i * 3 + 1] = r() * TAU;
    flMeta[i * 3 + 2] = r();
  }
  const flGeo = new THREE.BufferGeometry();
  flGeo.setAttribute('position', new THREE.BufferAttribute(flPos, 3));
  flGeo.setAttribute('aMeta', new THREE.BufferAttribute(flMeta, 3));
  const fairyUniforms = {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uScatter: { value: 0 },
    uAudio: { value: 0 },
    uBeat: { value: 0 },
    uLyricPulse: { value: 0 },
    uChorus: { value: 0 },
    uDrop: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uColor: { value: new THREE.Color('#ffe59e') },
  };
  const flMat = new THREE.ShaderMaterial({
    uniforms: fairyUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uProgress;
      uniform float uScatter;
      uniform float uAudio;
      uniform float uBeat;
      uniform float uLyricPulse;
      uniform float uChorus;
      uniform float uDrop;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vWarmth;
      void main() {
        float reveal = smoothstep(aMeta.x - 0.04, aMeta.x + 0.08, uProgress);
        float twinkle = 0.62 + 0.18 * sin(uTime * 1.35 + aMeta.y);
        float beatSync = uBeat * (0.38 + 0.26 * aMeta.z) + uLyricPulse * 0.22;
        vWarmth = aMeta.z;

        vec3 pos = position;
        vec2 dir = normalize(pos.xz + vec2(0.0001));
        float dropWave = sin(clamp(uDrop, 0.0, 1.0) * 3.14159265) * uScatter;
        pos.xz += dir * (uScatter * (3.2 + aMeta.z * 4.5) + dropWave * (1.1 + aMeta.z * 1.4));
        pos.y += uScatter * (aMeta.z - 0.35) * 3.0 + dropWave * 0.55;

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        vAlpha = reveal * (twinkle * 0.68 + beatSync) * (0.72 + uAudio * 0.25 + uChorus * 0.12 + uDrop * 0.25);
        gl_PointSize = clamp((23.0 + 14.0 * aMeta.z) * (1.0 + uAudio * 0.18 + uBeat * 0.30 + uChorus * 0.12 + uDrop * 0.32) * uPixelRatio * reveal / max(1.0, -mv.z), 0.0, 13.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uChorus;
      uniform float uBeat;
      uniform vec3 uColor;
      varying float vAlpha;
      varying float vWarmth;
      void main() {
        if (vAlpha < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.3);
        vec3 baseCol = mix(uColor, vec3(1.0, 0.98, 0.9), vWarmth * 0.5);
        vec3 col = mix(baseCol, mix(vec3(1.0, 0.85, 0.55), vec3(1.0, 0.56, 0.82), vWarmth), clamp(uChorus * 0.28, 0.0, 0.45));
        gl_FragColor = vec4(col * (1.05 + uBeat * 0.28 + uChorus * 0.10), glow * vAlpha);
      }
    `,
  });
  const fairyLights = new THREE.Points(flGeo, flMat);
  fairyLights.frustumCulled = false;
  group.add(fairyLights);

  // =========================================================
  // 5. Instanced 3D Glossy Baubles & Crystal Snowflakes on Real Branch Tips
  // =========================================================
  const shuffledTips = [...firData.tips];
  for (let i = shuffledTips.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [shuffledTips[i], shuffledTips[j]] = [shuffledTips[j], shuffledTips[i]];
  }

  const baublePalette = [
    new THREE.Color('#d92b3a'), // festive crimson
    new THREE.Color('#f0c259'), // champagne gold
    new THREE.Color('#e2eaf5'), // pearl silver
    new THREE.Color('#e84a5f'), // berry rose
  ];

  const baubleCount = Math.min(110, shuffledTips.length);
  const baubleGeo = new THREE.SphereGeometry(0.088, 18, 14);
  const baubleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.88,
    emissive: new THREE.Color('#331a12'),
    emissiveIntensity: 0.45,
  });
  const baubleMesh = new THREE.InstancedMesh(baubleGeo, baubleMat, baubleCount);
  const baubleData = [];
  for (let i = 0; i < baubleCount; i++) {
    const tip = shuffledTips[i];
    const scale = 0.72 + 0.58 * r();
    const scatterDir = tip.pos.clone().setY(0).normalize();
    if (scatterDir.lengthSq() < 0.001) scatterDir.set(1, 0, 0);
    baubleData.push({
      pos: tip.pos.clone().add(new THREE.Vector3(0, -0.045, 0)),
      scale,
      birth: tip.birth,
      phase: r() * TAU,
      scatterOffset: scatterDir.multiplyScalar(3.4 + r() * 4.2).setY((r() - 0.3) * 3.0),
    });
    baubleMesh.setColorAt(i, baublePalette[i % baublePalette.length]);
  }
  baubleMesh.instanceColor.needsUpdate = true;
  group.add(baubleMesh);

  // Crystal 3D mini-snowflakes / gem stars
  const flakeCount = Math.min(44, Math.max(12, shuffledTips.length - baubleCount));
  const flakeGeo = new THREE.OctahedronGeometry(0.068, 0);
  const flakeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#eaf8ff'),
    emissive: new THREE.Color('#a8dcff'),
    emissiveIntensity: 1.15,
    roughness: 0.1,
    metalness: 0.95,
  });
  const flakeMesh = new THREE.InstancedMesh(flakeGeo, flakeMat, flakeCount);
  const flakeData = [];
  for (let i = 0; i < flakeCount; i++) {
    const tip = shuffledTips[baubleCount + i] || shuffledTips[i];
    const scatterDir = tip.pos.clone().setY(0).normalize();
    flakeData.push({
      pos: tip.pos.clone().add(new THREE.Vector3(0, 0.02, 0)),
      scale: 0.7 + 0.55 * r(),
      birth: tip.birth + 0.03,
      phase: r() * TAU,
      scatterOffset: scatterDir.multiplyScalar(3.8 + r() * 4.5).setY((r() - 0.25) * 3.2),
    });
  }
  group.add(flakeMesh);

  const dummy = new THREE.Object3D();
  const currentStarPos = new THREE.Vector3(0, H + 0.36, 0);

  return {
    update(
      time,
      {
        progress,
        ornamentScale,
        ribbonProgress,
        introComet,
        starU = 1,
        trailOpacity = 0,
        crownFlash = 0,
        scatter,
        audio,
        bass = 0,
        beat = 0,
        lyricPulse = 0,
        chorus = 0,
        chorusDrop = 0,
        theme,
      }
    ) {
      // Shooting-star flight along flightCurve (skims ice -> spirals up -> crowns apex)
      const clampedU = THREE.MathUtils.clamp(starU, 0, 1);
      const starPulse = 1 + audio * 0.08 + bass * 0.12 + beat * 0.14 + chorusDrop * 0.16;
      if (clampedU < 0.999) {
        flightCurve.getPointAt(clampedU, currentStarPos);
        const starS = THREE.MathUtils.lerp(1.28, 1.02, clampedU) * (1 + crownFlash * 0.32) * starPulse;
        starGroup.position.copy(currentStarPos);
        starGroup.scale.setScalar(starS);
        starGroup.rotation.y = clampedU * TAU * 2.2;
        starGroup.rotation.z = Math.sin(clampedU * Math.PI) * 0.25;
      } else {
        currentStarPos.set(0, H + 0.36 + Math.sin(time * 1.8) * 0.04, 0);
        const starS = (1.02 + crownFlash * 0.35) * starPulse;
        starGroup.position.copy(currentStarPos);
        starGroup.scale.setScalar(starS);
        starGroup.rotation.z *= 0.9;
        starGroup.rotation.y = Math.sin(time * 0.7) * 0.32 + scatter * time * 0.4;
      }

      starCoreMat.color.copy(theme.starColor);
      starCoreMat.emissive.copy(theme.starColor);
      starCoreMat.emissiveIntensity = 1.15 + crownFlash * 1.1 + audio * 0.35 + bass * 0.45 + beat * 0.42 + chorus * 0.14 + chorusDrop * 0.38;
      starFlare.material.color.copy(theme.starColor);
      starFlare.material.opacity = Math.min(
        0.9,
        0.40 + crownFlash * 0.45 + 0.08 * Math.sin(time * 1.8) + beat * 0.22 + lyricPulse * 0.08 + chorus * 0.08 + chorusDrop * 0.18
      );
      const flareScale = 2.0 + crownFlash * 2.2 + bass * 0.55 + beat * 0.62 + chorus * 0.16 + chorusDrop * 0.72;
      starFlare.scale.set(flareScale, flareScale, 1);

      // Update shooting-star comet tail & stardust wake
      cometTailUniforms.uStarU.value = clampedU;
      cometTailUniforms.uTrailOpacity.value = trailOpacity;
      cometTailUniforms.uColorA.value.copy(theme.ribbonA);
      cometTailUniforms.uColorB.value.copy(theme.starColor);
      cometTailMesh.visible = trailOpacity > 0.005;

      wakeUniforms.uTime.value = time;
      wakeUniforms.uStarU.value = clampedU;
      wakeUniforms.uTrailOpacity.value = trailOpacity;
      wakeUniforms.uColor.value.copy(theme.starColor);
      wakePoints.visible = trailOpacity > 0.005;

      // Crowning starburst shockwave ring
      if (crownFlash > 0.01) {
        shockRing.visible = true;
        shockRing.scale.setScalar(1.0 + (1.0 - crownFlash) * 7.5);
        shockMat.color.copy(theme.starColor);
        shockMat.opacity = crownFlash * 0.65;
        shockRing.rotation.x = Math.sin(time * 1.2) * 0.35;
        shockRing.rotation.y = time * 1.6;
      } else {
        shockRing.visible = false;
      }

      starPartUniforms.uTime.value = time;
      starPartUniforms.uAudio.value = Math.min(1.8, audio + bass * 0.75 + beat * 0.65);
      starPartUniforms.uStarColor.value.copy(theme.starColor);

      // Opening sky comets
      skyCometUniforms.uTime.value = time;
      skyCometUniforms.uIntroComet.value = introComet;
      skyCometUniforms.uColorA.value.copy(theme.ribbonA);
      skyCometUniforms.uColorB.value.copy(theme.ribbonB);

      // Tree spiral ribbons
      ribbonUniforms.uTime.value = time;
      ribbonUniforms.uRibbonProgress.value = ribbonProgress;
      ribbonUniforms.uScatter.value = scatter;
      ribbonUniforms.uAudio.value = Math.min(1.4, audio + bass * 0.55);
      ribbonUniforms.uBeat.value = beat;
      ribbonUniforms.uLyricPulse.value = lyricPulse;
      ribbonUniforms.uChorus.value = chorus;
      ribbonUniforms.uDrop.value = chorusDrop;
      ribbonUniforms.uRibbonA.value.copy(theme.ribbonA);
      ribbonUniforms.uRibbonB.value.copy(theme.ribbonB);

      // Fairy lights
      fairyUniforms.uTime.value = time;
      fairyUniforms.uProgress.value = progress;
      fairyUniforms.uScatter.value = scatter;
      fairyUniforms.uAudio.value = Math.min(1.4, audio + bass * 0.5);
      fairyUniforms.uBeat.value = beat;
      fairyUniforms.uLyricPulse.value = lyricPulse;
      fairyUniforms.uChorus.value = chorus;
      fairyUniforms.uDrop.value = chorusDrop;
      fairyUniforms.uColor.value.copy(theme.starColor);

      // Instanced 3D baubles
      for (let i = 0; i < baubleCount; i++) {
        const d = baubleData[i];
        const pop = THREE.MathUtils.smoothstep(ornamentScale, 0.0, 0.75) *
          THREE.MathUtils.smoothstep(progress, d.birth - 0.05, d.birth + 0.1);
        const s = d.scale * pop * (1 - scatter * 0.35);
        dummy.position.copy(d.pos).addScaledVector(d.scatterOffset, scatter);
        dummy.position.y += Math.sin(time * 1.5 + d.phase) * 0.018;
        dummy.rotation.set(0, time * 0.4 + d.phase, 0);
        dummy.scale.setScalar(Math.max(0.0001, s));
        dummy.updateMatrix();
        baubleMesh.setMatrixAt(i, dummy.matrix);
      }
      baubleMesh.instanceMatrix.needsUpdate = true;

      // Instanced 3D crystal snowflakes
      for (let i = 0; i < flakeCount; i++) {
        const d = flakeData[i];
        const pop = THREE.MathUtils.smoothstep(ornamentScale, 0.12, 0.9) *
          THREE.MathUtils.smoothstep(progress, d.birth - 0.05, d.birth + 0.1);
        const s = d.scale * pop * (1 + audio * 0.12 + beat * 0.22);
        dummy.position.copy(d.pos).addScaledVector(d.scatterOffset, scatter);
        dummy.position.y += Math.cos(time * 1.7 + d.phase) * 0.022;
        dummy.rotation.set(time * 0.6 + d.phase, time * 0.9 + d.phase, 0);
        dummy.scale.setScalar(Math.max(0.0001, s));
        dummy.updateMatrix();
        flakeMesh.setMatrixAt(i, dummy.matrix);
      }
      flakeMesh.instanceMatrix.needsUpdate = true;

      return currentStarPos;
    },
  };
}
