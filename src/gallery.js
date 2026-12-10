import * as THREE from 'three';
import { TAU } from './common.js';
import { MAX_PHOTO_SLOTS } from './photos-config.js';

function quinticOut(t) {
  return 1 - Math.pow(1 - t, 5);
}

function quinticInOut(t) {
  return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
}

function cubicInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function createHandHeartTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Soft rose-pink & champagne-gold radial aura
  const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 235);
  aura.addColorStop(0, 'rgba(255, 130, 182, 0.55)');
  aura.addColorStop(0.35, 'rgba(255, 165, 198, 0.24)');
  aura.addColorStop(0.7, 'rgba(255, 212, 150, 0.08)');
  aura.addColorStop(1, 'rgba(255, 140, 190, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Stylized two hands forming a heart ("比心"): clear C-shaped fingers & palms cradling the central heart
  ctx.shadowColor = 'rgba(255, 132, 188, 0.98)';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = 'rgba(255, 236, 244, 0.98)';
  ctx.lineWidth = 12;

  // Left hand: outer palm/wrist up through curved fingers meeting at top center, plus thumb curve below
  ctx.beginPath();
  ctx.moveTo(cx - 122, cy + 56);
  ctx.bezierCurveTo(cx - 148, cy - 16, cx - 112, cy - 114, cx - 36, cy - 98);
  ctx.bezierCurveTo(cx - 12, cy - 92, cx - 2, cy - 64, cx, cy - 46);
  ctx.stroke();

  ctx.beginPath();
  ctx.lineWidth = 10;
  ctx.moveTo(cx - 116, cy + 72);
  ctx.bezierCurveTo(cx - 82, cy + 114, cx - 32, cy + 132, cx, cy + 140);
  ctx.stroke();

  // Subtle left fingertip separation & thumb tip arc
  ctx.beginPath();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255, 200, 224, 0.85)';
  ctx.moveTo(cx - 98, cy - 42);
  ctx.bezierCurveTo(cx - 72, cy - 74, cx - 34, cy - 76, cx - 14, cy - 58);
  ctx.moveTo(cx - 94, cy + 54);
  ctx.bezierCurveTo(cx - 64, cy + 84, cx - 28, cy + 100, cx - 6, cy + 110);
  ctx.stroke();

  // Right hand: mirror curve forming the right side of the hand-heart
  ctx.strokeStyle = 'rgba(255, 236, 244, 0.98)';
  ctx.beginPath();
  ctx.lineWidth = 12;
  ctx.moveTo(cx + 122, cy + 56);
  ctx.bezierCurveTo(cx + 148, cy - 16, cx + 112, cy - 114, cx + 36, cy - 98);
  ctx.bezierCurveTo(cx + 12, cy - 92, cx + 2, cy - 64, cx, cy - 46);
  ctx.stroke();

  ctx.beginPath();
  ctx.lineWidth = 10;
  ctx.moveTo(cx + 116, cy + 72);
  ctx.bezierCurveTo(cx + 82, cy + 114, cx + 32, cy + 132, cx, cy + 140);
  ctx.stroke();

  // Subtle right fingertip separation & thumb tip arc
  ctx.beginPath();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255, 200, 224, 0.85)';
  ctx.moveTo(cx + 98, cy - 42);
  ctx.bezierCurveTo(cx + 72, cy - 74, cx + 34, cy - 76, cx + 14, cy - 58);
  ctx.moveTo(cx + 94, cy + 54);
  ctx.bezierCurveTo(cx + 64, cy + 84, cx + 28, cy + 100, cx + 6, cy + 110);
  ctx.stroke();

  // Inner luminous glowing heart nestled inside the hand-heart frame
  ctx.beginPath();
  const s = 3.9;
  for (let i = 0; i <= 80; i++) {
    const t = (i / 80) * TAU;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    const px = cx + hx * s;
    const py = cy + 6 + hy * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const heartGrad = ctx.createRadialGradient(cx, cy - 8, 4, cx, cy + 12, 92);
  heartGrad.addColorStop(0, 'rgba(255, 245, 250, 0.98)');
  heartGrad.addColorStop(0.45, 'rgba(255, 122, 180, 0.88)');
  heartGrad.addColorStop(1, 'rgba(255, 198, 138, 0.45)');
  ctx.shadowColor = 'rgba(255, 105, 175, 1.0)';
  ctx.shadowBlur = 28;
  ctx.fillStyle = heartGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 242, 224, 0.96)';
  ctx.lineWidth = 4.5;
  ctx.stroke();

  // Tiny 4-point starlight sparkles around the 比心 gesture
  const stars = [
    [cx - 150, cy - 96, 16],
    [cx + 154, cy - 84, 18],
    [cx - 138, cy + 124, 13],
    [cx + 144, cy + 118, 15],
  ];
  ctx.shadowColor = 'rgba(255, 232, 170, 0.95)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = 'rgba(255, 248, 226, 0.96)';
  for (const [sx, sy, sr] of stars) {
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr);
    ctx.lineTo(sx + sr * 0.26, sy - sr * 0.26);
    ctx.lineTo(sx + sr, sy);
    ctx.lineTo(sx + sr * 0.26, sy + sr * 0.26);
    ctx.lineTo(sx, sy + sr);
    ctx.lineTo(sx - sr * 0.26, sy + sr * 0.26);
    ctx.lineTo(sx - sr, sy);
    ctx.lineTo(sx - sr * 0.26, sy - sr * 0.26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStarOrbTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;

  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.16, 'rgba(215, 244, 255, 0.88)');
  grad.addColorStop(0.45, 'rgba(130, 205, 255, 0.25)');
  grad.addColorStop(1, 'rgba(80, 160, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Crisp 4-point crystalline star rays
  ctx.save();
  ctx.translate(cx, cx);
  for (let i = 0; i < 2; i++) {
    ctx.rotate(Math.PI / 2);
    const ray = ctx.createLinearGradient(-cx, 0, cx, 0);
    ray.addColorStop(0, 'rgba(255, 255, 255, 0)');
    ray.addColorStop(0.45, 'rgba(225, 248, 255, 0.72)');
    ray.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
    ray.addColorStop(0.55, 'rgba(225, 248, 255, 0.72)');
    ray.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = ray;
    ctx.fillRect(-cx, -2, size, 4);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createDemoCardTexture(item, idx) {
  const w = 768;
  const h = 960;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const [c0, c1, c2] = item.palette || ['#0e1f45', '#2c65b8', '#cce5ff'];
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, c0);
  bg.addColorStop(0.55, c1);
  bg.addColorStop(1, '#060a17');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const orb = ctx.createRadialGradient(w * 0.52, h * 0.36, 20, w * 0.52, h * 0.36, w * 0.56);
  orb.addColorStop(0, `${c2}66`);
  orb.addColorStop(0.5, `${c1}28`);
  orb.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, w, h);

  let seed = (idx + 1) * 9301 + 49297;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 65; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const rad = 1.5 + rnd() * 6.5;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, TAU);
    ctx.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.45})`;
    ctx.fill();
  }

  ctx.save();
  ctx.translate(w / 2, h * 0.41);
  ctx.strokeStyle = `${c2}cc`;
  ctx.lineWidth = 2.5;
  for (let tier = 0; tier < 4; tier++) {
    const ty = -110 + tier * 58;
    const tw = 44 + tier * 38;
    ctx.beginPath();
    ctx.moveTo(0, ty - 45);
    ctx.lineTo(tw, ty + 32);
    ctx.lineTo(-tw, ty + 32);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.fillStyle = '#fff8dc';
  ctx.beginPath();
  ctx.arc(0, -172, 7, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, w - 68, h - 68);

  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${item.subtitle || `MEMORY ${String(idx + 1).padStart(2, '0')}`}  /  ${MAX_PHOTO_SLOTS} SLOTS`,
    w / 2,
    88
  );

  ctx.fillStyle = '#f8fbff';
  ctx.font = '600 42px "Noto Serif SC", "PingFang SC", serif';
  ctx.fillText(item.title || `星辰记忆 ${idx + 1}`, w / 2, h - 128);

  ctx.fillStyle = 'rgba(255, 232, 184, 0.78)';
  ctx.font = '500 21px "JetBrains Mono", monospace';
  ctx.fillText(item.date || 'WINTER · 2026', w / 2, h - 76);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  const colorA = new THREE.Color(c1);
  const hsl = { h: 0, s: 0, l: 0 };
  colorA.getHSL(hsl);
  colorA.setHSL(hsl.h, Math.max(0.55, hsl.s), THREE.MathUtils.clamp(hsl.l, 0.55, 0.74));
  const colorB = new THREE.Color(c2);
  return { texture: tex, aspect: w / h, colorA, colorB };
}

function extractImagePalette(img) {
  const colorA = new THREE.Color('#7cd2ff');
  const colorB = new THREE.Color('#fff0c4');
  try {
    const sampleSize = 24;
    const c = document.createElement('canvas');
    c.width = sampleSize;
    c.height = sampleSize;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let wSum = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const lum = (max + min) * 0.5;
      if (lum < 0.1 || lum > 0.94) continue;
      const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * lum - 1));
      const weight = sat * 1.8 + 0.2;
      rSum += r * weight;
      gSum += g * weight;
      bSum += b * weight;
      wSum += weight;
    }

    if (wSum > 0.01) {
      colorA.setRGB(rSum / wSum, gSum / wSum, bSum / wSum);
      const hsl = { h: 0, s: 0, l: 0 };
      colorA.getHSL(hsl);
      colorA.setHSL(
        hsl.h,
        Math.max(0.52, hsl.s),
        THREE.MathUtils.clamp(hsl.l, 0.55, 0.74)
      );
      colorB.setHSL(
        (hsl.h + 0.07) % 1.0,
        Math.max(0.45, hsl.s * 0.9),
        THREE.MathUtils.clamp(hsl.l + 0.16, 0.74, 0.88)
      );
    }
  } catch {
    // Use luminous default palette if image data cannot be read
  }
  return { colorA, colorB };
}

function createPlaceholderTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size * 0.7);
  g.addColorStop(0, '#1f3b68');
  g.addColorStop(1, '#070f21');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function loadPhotoTexture(item, idx, isMobile = false) {
  if (item.isDemo || !item.src) {
    return Promise.resolve(createDemoCardTexture(item, idx));
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const natW = img.naturalWidth || img.width || 768;
      const natH = img.naturalHeight || img.height || 960;
      const aspect = natW && natH ? natW / natH : 0.8;
      const maxEdge = isMobile ? 768 : 0;

      if (maxEdge > 0 && Math.max(natW, natH) > maxEdge) {
        const scale = maxEdge / Math.max(natW, natH);
        const w = Math.max(2, Math.round(natW * scale));
        const h = Math.max(2, Math.round(natH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = 1;
        tex.needsUpdate = true;
        const { colorA, colorB } = extractImagePalette(canvas);
        resolve({ texture: tex, aspect, colorA, colorB });
        return;
      }

      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = isMobile ? 1 : 4;
      tex.needsUpdate = true;
      const { colorA, colorB } = extractImagePalette(img);
      resolve({ texture: tex, aspect, colorA, colorB });
    };
    img.onerror = () => {
      resolve(
        createDemoCardTexture(
          { title: item.title || '照片加载失败', subtitle: `SLOT ${idx + 1}` },
          idx
        )
      );
    };
    img.src = item.src;
  });
}

function createCardShaders(texture, cardW, cardH) {
  const photoUniforms = {
    uMap: { value: texture },
    uOpacity: { value: 0 },
    uTransitionGlow: { value: 0 },
    uTime: { value: 0 },
    uAspectSize: { value: new THREE.Vector2(cardW, cardH) },
  };

  const photoMat = new THREE.ShaderMaterial({
    uniforms: photoUniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform float uTransitionGlow;
      uniform float uTime;
      uniform vec2 uAspectSize;
      varying vec2 vUv;

      float sdRoundedBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      }

      void main() {
        if (uOpacity < 0.01) discard;
        vec2 p = (vUv - 0.5) * uAspectSize;
        float d = sdRoundedBox(p, uAspectSize * 0.5, 0.045);
        float mask = 1.0 - smoothstep(-0.008, 0.008, d);
        if (mask < 0.02) discard;

        vec4 texel = texture2D(uMap, vUv);
        float scan = 0.5 + 0.5 * sin(vUv.y * 110.0 - uTime * 16.0);
        vec3 holoCol = mix(texel.rgb, texel.rgb + vec3(0.18, 0.42, 0.62) * scan, uTransitionGlow * 0.52);
        vec3 clampedCol = min(holoCol * 0.88, vec3(0.79));
        gl_FragColor = vec4(clampedCol, texel.a * mask * uOpacity);
      }
    `,
  });

  const frameUniforms = {
    uOpacity: { value: 0 },
    uHighlight: { value: 0 },
    uChorus: { value: 0 },
    uDrop: { value: 0 },
    uTime: { value: 0 },
    uColorA: { value: new THREE.Color('#d8eeff') },
    uColorB: { value: new THREE.Color('#ffffff') },
    uFrameSize: { value: new THREE.Vector2(cardW + 0.09, cardH + 0.09) },
  };

  const frameMat = new THREE.ShaderMaterial({
    uniforms: frameUniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uHighlight;
      uniform float uChorus;
      uniform float uDrop;
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec2 uFrameSize;
      varying vec2 vUv;

      float sdRoundedBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      }

      void main() {
        if (uOpacity < 0.01) discard;
        vec2 p = (vUv - 0.5) * uFrameSize;
        vec2 halfB = uFrameSize * 0.5 - 0.016;
        float d = sdRoundedBox(p, halfB, 0.05);

        float border = exp(-abs(d) * 145.0);
        float cornerX = step(halfB.x - 0.16, abs(p.x));
        float cornerY = step(halfB.y - 0.16, abs(p.y));
        float isCorner = cornerX * cornerY;
        float bracket = isCorner * exp(-abs(d + 0.008) * 190.0) * (1.45 + uChorus * 0.45);

        float angle = atan(p.y, p.x);
        float sweep = 0.65 + 0.35 * sin(angle * (2.0 + uChorus * 2.0) - uTime * (2.4 + uChorus * 1.4));

        float alpha = clamp(border * (0.64 + uChorus * 0.14) + bracket, 0.0, 1.0) * uOpacity * (0.65 + uHighlight * 0.55 + uDrop * 0.25);
        if (alpha < 0.01) discard;

        vec3 baseCol = mix(uColorA, uColorB, sweep * 0.6 + uHighlight * 0.4);
        vec3 chorusCol = mix(vec3(1.0, 0.85, 0.54), vec3(1.0, 0.52, 0.82), 0.5 + 0.5 * sin(angle * 3.0 - uTime * 2.2));
        vec3 col = mix(baseCol, chorusCol, clamp(uChorus * 0.36 + uDrop * 0.32, 0.0, 0.68));
        gl_FragColor = vec4(col * (0.98 + uHighlight * 0.72 + uChorus * 0.14 + uDrop * 0.28), alpha);
      }
    `,
  });

  return { photoMat, frameMat, photoUniforms, frameUniforms };
}

/**
 * Builds one tilted celestial star-ring with glowing guide tube + 600 orbiting dust specks.
 */
function createOrbitalRing(tiltX, tiltZ, seedOffset, uniforms, dustCount = 600) {
  const group = new THREE.Group();
  group.position.set(0, 3.25, 0);
  group.rotation.order = 'YXZ';
  group.rotation.x = tiltX;
  group.rotation.z = tiltZ;

  // Unit-radius closed TubeGeometry (scaled dynamically by ringRadius)
  const loopPts = [];
  const segs = 96;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU;
    loopPts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
  }
  const curve = new THREE.CatmullRomCurve3(loopPts, true);
  const tubeGeo = new THREE.TubeGeometry(curve, 160, 0.0032, 6, true);
  const tubeMat = new THREE.ShaderMaterial({
    uniforms,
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
      uniform float uOpacity;
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        if (uOpacity < 0.01) discard;
        float pulse = 0.55 + 0.45 * sin(vUv.x * 18.8495 - uTime * 2.4);
        vec3 col = mix(uColorA, uColorB, pulse);
        gl_FragColor = vec4(col * 1.1, uOpacity * (0.28 + 0.24 * pulse));
      }
    `,
  });
  const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
  group.add(tubeMesh);

  // Orbital stardust particles hugging the ring
  const dPos = new Float32Array(dustCount * 3);
  const dMeta = new Float32Array(dustCount * 2);
  let seed = 1337 + seedOffset * 7919;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < dustCount; i++) {
    const a = rnd() * TAU;
    const rad = 1.0 + (rnd() - 0.5) * 0.095;
    dPos[i * 3] = Math.cos(a) * rad;
    dPos[i * 3 + 1] = (rnd() - 0.5) * 0.045;
    dPos[i * 3 + 2] = Math.sin(a) * rad;
    dMeta[i * 2] = rnd();
    dMeta[i * 2 + 1] = rnd() * TAU;
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute('aMeta', new THREE.BufferAttribute(dMeta, 2));
  const dMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec2 aMeta;
      uniform float uOpacity;
      uniform float uTime;
      uniform float uBeat;
      uniform float uLyricPulse;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        float twinkle = 0.65 + 0.15 * sin(uTime * 1.4 + aMeta.y);
        float rhythm = uBeat * (0.35 + 0.25 * aMeta.x) + uLyricPulse * 0.18;
        vAlpha = uOpacity * (twinkle * 0.62 + rhythm);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((15.0 + 14.0 * aMeta.x) * (1.0 + uBeat * 0.28) * uOpacity * uPixelRatio / max(1.0, -mv.z), 0.0, 9.5);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.0);
        gl_FragColor = vec4(mix(uColorA, uColorB, 0.5) * 1.05, glow * vAlpha * 0.62);
      }
    `,
  });
  const dustPoints = new THREE.Points(dGeo, dMat);
  dustPoints.frustumCulled = false;
  group.add(dustPoints);

  return group;
}

/**
 * C + 2 Photo Gallery:
 * Dual Intersecting 3D Celestial Star-Rings + Glowing Crystalline Star Orbs
 * that visibly revolve with the snow, detach forward to unfold into crisp framed photos,
 * and fold back into star orbs returning into their exact rotating ring slots.
 */
export function createPhotoGallery(scene, camera, opts = {}) {
  const isMobile = Boolean(opts.isMobile);
  const dpr = opts.pixelRatio || Math.min(window.devicePixelRatio || 1, 2);
  const root = new THREE.Group();
  root.name = 'photo-gallery';
  scene.add(root);
  const placeholderTex = createPlaceholderTexture();

  // Cinematic Spotlight Dimming Scrim (subtly dims background while photo is unfolded)
  const dimScrimUniforms = {
    uFocus: { value: 0 },
    uTint: { value: new THREE.Color('#7cd2ff') },
  };
  const dimScrimGeo = new THREE.PlaneGeometry(2, 2);
  const dimScrimMat = new THREE.ShaderMaterial({
    uniforms: dimScrimUniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFocus;
      uniform vec3 uTint;
      varying vec2 vUv;
      void main() {
        if (uFocus < 0.004) discard;
        float dist = length(vUv - 0.5);
        float vignette = smoothstep(0.16, 0.92, dist * 1.45);
        float alpha = uFocus * mix(0.26, 0.50, vignette);
        float halo = exp(-dist * 2.8) * 0.55;
        vec3 col = mix(vec3(0.008, 0.014, 0.032), uTint * 0.22, halo);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const dimScrimMesh = new THREE.Mesh(dimScrimGeo, dimScrimMat);
  dimScrimMesh.frustumCulled = false;
  dimScrimMesh.renderOrder = 950;
  dimScrimMesh.visible = false;
  root.add(dimScrimMesh);

  const unitPlaneGeo = new THREE.PlaneGeometry(1, 1);
  const diamondGeo = new THREE.OctahedronGeometry(0.16, 0);
  const hitSphereGeo = new THREE.SphereGeometry(0.58, 8, 8);
  const hitSphereMat = new THREE.MeshBasicMaterial({ visible: false });
  const orbSpriteTex = createStarOrbTexture();

  // Dual intersecting celestial rings (Orbit C)
  const ringSharedUniforms = {
    uOpacity: { value: 0 },
    uTime: { value: 0 },
    uBeat: { value: 0 },
    uLyricPulse: { value: 0 },
    uPixelRatio: { value: dpr },
    uColorA: { value: new THREE.Color('#d8eeff') },
    uColorB: { value: new THREE.Color('#ffffff') },
  };
  const ring1Tilt = { x: 0.1745, z: 0.4538, speed: 0.34 };
  const ring2Tilt = { x: -0.1745, z: -0.4538, speed: -0.30 };

  const ringDustCount = isMobile ? 260 : 600;
  const ring1Group = createOrbitalRing(ring1Tilt.x, ring1Tilt.z, 1, ringSharedUniforms, ringDustCount);
  const ring2Group = createOrbitalRing(ring2Tilt.x, ring2Tilt.z, 2, ringSharedUniforms, ringDustCount);
  root.add(ring1Group);
  root.add(ring2Group);

  // Visible Glowing Home Anchor Ring riding along the vacant ring slot
  const anchorUniforms = {
    uTime: { value: 0 },
    uAlpha: { value: 0 },
    uColor: { value: new THREE.Color('#d8eeff') },
  };
  const anchorGeo = new THREE.PlaneGeometry(0.95, 0.95);
  const anchorMat = new THREE.ShaderMaterial({
    uniforms: anchorUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAlpha;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        if (uAlpha < 0.01) discard;
        vec2 p = vUv - 0.5;
        float r = length(p);
        if (r > 0.5) discard;
        float ring1 = exp(-abs(r - 0.32) * 44.0);
        float ring2 = exp(-abs(r - 0.21) * 52.0) * (0.55 + 0.45 * sin(uTime * 5.0));
        float crossTicks = exp(-min(abs(p.x), abs(p.y)) * 85.0) * smoothstep(0.24, 0.30, r) * (1.0 - smoothstep(0.35, 0.42, r));
        float glow = clamp(ring1 + ring2 * 0.7 + crossTicks * 0.9, 0.0, 1.0);
        gl_FragColor = vec4(uColor * 1.45, glow * uAlpha);
      }
    `,
  });
  const anchorRing = new THREE.Mesh(anchorGeo, anchorMat);
  anchorRing.visible = false;
  root.add(anchorRing);

  // Luminous Flight Comet Trail (42 glowing particles tracing orb -> hero & hero -> orb)
  const TRAIL_LEN = 42;
  const trailPos = new Float32Array(TRAIL_LEN * 3);
  const trailLife = new Float32Array(TRAIL_LEN);
  let trailHead = 0;
  let trailSpawnAccum = 0;

  const trailGeo = new THREE.BufferGeometry();
  const trailPosAttr = new THREE.BufferAttribute(trailPos, 3);
  const trailLifeAttr = new THREE.BufferAttribute(trailLife, 1);
  trailGeo.setAttribute('position', trailPosAttr);
  trailGeo.setAttribute('aLife', trailLifeAttr);

  const trailUniforms = {
    uPixelRatio: { value: dpr },
    uColor: { value: new THREE.Color('#d8eeff') },
  };
  const trailMat = new THREE.ShaderMaterial({
    uniforms: trailUniforms,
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
        gl_PointSize = clamp(85.0 * aLife * uPixelRatio / max(1.0, -mv.z), 0.0, 22.0) * step(0.01, aLife);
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
        gl_FragColor = vec4(uColor * 1.5, glow * vLife * 0.92);
      }
    `,
  });
  const flightTrailPoints = new THREE.Points(trailGeo, trailMat);
  flightTrailPoints.frustumCulled = false;
  root.add(flightTrailPoints);

  // Chorus Side "比心" Flanking Holographic Emblems + 140 Floating 3D SDF Heart Particles
  const handHeartTex = createHandHeartTexture();
  const chorusHeartGroup = new THREE.Group();
  chorusHeartGroup.visible = false;
  root.add(chorusHeartGroup);

  const rightHeartMat = new THREE.MeshBasicMaterial({
    map: handHeartTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rightHeartMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), rightHeartMat);
  rightHeartMesh.renderOrder = 1002;
  chorusHeartGroup.add(rightHeartMesh);

  const leftHeartMat = new THREE.MeshBasicMaterial({
    map: handHeartTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const leftHeartMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), leftHeartMat);
  leftHeartMesh.renderOrder = 1002;
  chorusHeartGroup.add(leftHeartMesh);

  const HEART_PT_COUNT = isMobile ? 64 : 140;
  const hpPos = new Float32Array(HEART_PT_COUNT * 3);
  const hpMeta = new Float32Array(HEART_PT_COUNT * 4); // [side, seedA, seedB, tint]
  let hpSeed = 20261225;
  const hpRnd = () => {
    hpSeed = (hpSeed * 16807) % 2147483647;
    return (hpSeed - 1) / 2147483646;
  };
  for (let i = 0; i < HEART_PT_COUNT; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    hpPos[i * 3] = side * (0.08 + hpRnd() * 0.25);
    hpPos[i * 3 + 1] = (hpRnd() - 0.5) * 0.9;
    hpPos[i * 3 + 2] = (hpRnd() - 0.5) * 0.12;
    hpMeta[i * 4] = side;
    hpMeta[i * 4 + 1] = hpRnd();
    hpMeta[i * 4 + 2] = hpRnd() * TAU;
    hpMeta[i * 4 + 3] = hpRnd();
  }
  const hpGeo = new THREE.BufferGeometry();
  hpGeo.setAttribute('position', new THREE.BufferAttribute(hpPos, 3));
  hpGeo.setAttribute('aMeta', new THREE.BufferAttribute(hpMeta, 4));
  const heartParticlesUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uEdgeX: { value: 0.72 },
    uBeat: { value: 0 },
    uLyricPulse: { value: 0 },
    uPixelRatio: { value: dpr },
  };
  const hpMat = new THREE.ShaderMaterial({
    uniforms: heartParticlesUniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uEdgeX;
      uniform float uBeat;
      uniform float uLyricPulse;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vTint;
      varying float vBeatGlow;
      void main() {
        vTint = aMeta.w;
        float side = aMeta.x;
        float lifePhase = fract(aMeta.y + uTime * 0.30);
        vec3 pos = position;
        pos.x = side * (uEdgeX + sin(uTime * 1.8 + aMeta.z) * 0.09 + lifePhase * 0.12);
        pos.y += lifePhase * 0.72 - 0.18;
        float env = smoothstep(0.0, 0.18, lifePhase) * (1.0 - smoothstep(0.72, 1.0, lifePhase));
        float beatEnergy = clamp(uBeat * 0.78 + uLyricPulse * 0.45, 0.0, 1.0);
        vBeatGlow = beatEnergy;
        vAlpha = uOpacity * env * (0.28 + beatEnergy * 0.56 + 0.06 * sin(uTime * 1.4 + aMeta.z));
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((23.0 + 18.0 * aMeta.y) * (0.94 + beatEnergy * 0.36) * uPixelRatio / max(1.0, -mv.z), 0.0, 13.5) * step(0.01, vAlpha);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vTint;
      varying float vBeatGlow;
      void main() {
        if (vAlpha < 0.01) discard;
        vec2 p = (gl_PointCoord - 0.5) * 2.4;
        p.y = -p.y + 0.15;
        float a = p.x * p.x + p.y * p.y - 0.55;
        float heartVal = a * a * a - p.x * p.x * p.y * p.y * p.y;
        float mask = 1.0 - smoothstep(-0.04, 0.05, heartVal);
        if (mask < 0.03) discard;
        vec3 rose = vec3(1.0, 0.45, 0.76);
        vec3 sakura = vec3(1.0, 0.72, 0.88);
        vec3 gold = vec3(1.0, 0.86, 0.56);
        vec3 col = vTint < 0.55 ? mix(rose, sakura, vTint / 0.55) : mix(sakura, gold, (vTint - 0.55) / 0.45);
        gl_FragColor = vec4(col * (0.88 + vBeatGlow * 0.42), mask * vAlpha);
      }
    `,
  });
  const chorusHeartParticles = new THREE.Points(hpGeo, hpMat);
  chorusHeartParticles.renderOrder = 1001;
  chorusHeartParticles.frustumCulled = false;
  chorusHeartGroup.add(chorusHeartParticles);

  let slots = [];
  let sourceItems = [];
  let loadVersion = 0;
  let loadQueue = [];
  let lastMobileWindowAnchor = -1;
  let mobileActiveLoads = 0;

  function prioritizeSlot(idx) {
    if (idx < 0 || idx >= slots.length) return;
    const slot = slots[idx];
    if (!slot || slot.loaded) return;
    const pos = loadQueue.indexOf(idx);
    if (pos > 0) {
      loadQueue.splice(pos, 1);
      loadQueue.unshift(idx);
    }
  }

  async function loadSlotNow(idx, version, maxDim = 1.52) {
    const slot = slots[idx];
    const item = sourceItems[idx];
    if (!slot || !item || slot.loaded || slot.loading) return;
    slot.loading = true;
    mobileActiveLoads++;
    try {
      const { texture, aspect, colorA, colorB } = await loadPhotoTexture(item, idx, isMobile);
      if (version !== loadVersion || !slots[idx]) {
        if (texture !== placeholderTex) texture.dispose();
        return;
      }
      if (!slot.hasMeta) {
        const clampedAspect = THREE.MathUtils.clamp(aspect || 0.8, 0.56, 1.78);
        const cardW = clampedAspect >= 1 ? maxDim : maxDim * clampedAspect;
        const cardH = clampedAspect >= 1 ? maxDim / clampedAspect : maxDim;
        slot.cardW = cardW;
        slot.cardH = cardH;
        slot.photoMesh.scale.set(cardW, cardH, 1);
        slot.frameMesh.scale.set(cardW + 0.09, cardH + 0.09, 1);
        slot.photoUniforms.uAspectSize.value.set(cardW, cardH);
        slot.frameUniforms.uFrameSize.value.set(cardW + 0.09, cardH + 0.09);
        if (colorA) slot.colorA.copy(colorA);
        if (colorB) slot.colorB.copy(colorB);
        slot.hasMeta = true;
      }
      if (slot.texture && slot.texture !== placeholderTex && slot.texture !== texture) {
        slot.texture.dispose();
      }
      slot.texture = texture;
      slot.photoUniforms.uMap.value = texture;
      slot.loaded = true;
    } finally {
      slot.loading = false;
      mobileActiveLoads = Math.max(0, mobileActiveLoads - 1);
      if (isMobile && version === loadVersion && lastMobileWindowAnchor >= 0) {
        const cur = slots[lastMobileWindowAnchor];
        if (cur && !cur.loaded && !cur.loading) {
          syncMobileTextureWindow(lastMobileWindowAnchor);
        }
      }
    }
  }

  function syncMobileTextureWindow(anchorIdx) {
    if (!isMobile) {
      prioritizeSlot(anchorIdx);
      return;
    }
    if (slots.length === 0) return;
    const anchor = THREE.MathUtils.clamp(anchorIdx, 0, slots.length - 1);
    lastMobileWindowAnchor = anchor;
    const keepStart = Math.max(0, anchor - 2);
    const keepEnd = Math.min(slots.length - 1, anchor + 5);

    for (let i = 0; i < slots.length; i++) {
      if (i >= keepStart && i <= keepEnd) continue;
      if (i === heroIndex) continue;
      const slot = slots[i];
      if (!slot || slot.loading) continue;
      if (slot.loaded && slot.texture && slot.texture !== placeholderTex) {
        slot.texture.dispose();
        slot.texture = placeholderTex;
        slot.photoUniforms.uMap.value = placeholderTex;
        slot.loaded = false;
      }
    }

    const prefetchOrder = [anchor, anchor + 1, anchor + 2, anchor + 3, anchor - 1, anchor + 4];
    for (const targetIdx of prefetchOrder) {
      if (targetIdx < 0 || targetIdx >= slots.length) continue;
      const slot = slots[targetIdx];
      if (!slot || slot.loaded || slot.loading) continue;
      if (targetIdx === anchor || mobileActiveLoads < 2) {
        loadSlotNow(targetIdx, loadVersion);
      }
    }
  }

  // 5-Stage Hero State Machine: 'idle' | 'lockon' | 'entering' | 'showing' | 'retracting' | 'docking' | 'waiting-lyric'
  const LOCKON_DUR = 0.18;
  const ENTER_DUR = 0.92;
  const SHOW_DUR = 2.70;
  const RETRACT_DUR = 0.80;
  const DOCK_DUR = 0.12;

  let activeEnterDur = ENTER_DUR;
  let activeRetractDur = RETRACT_DUR;
  let syncedLineIndex = -1;
  let lyricCycleEnded = false;
  let photoCycleDone = false;
  let manualSummon = false;
  let lastObservedSongTime = -1;
  let audioStallSec = 0;
  let waitingOutroRetract = false;
  let lastIsLyricSync = false;
  let ringSpinPhase = 0;

  let heroIndex = 0;
  let nextSequentialIdx = 0;
  let state = 'idle';
  let stateTimer = 0;
  let preferredRing = 0;
  const shownSet = new Set();
  let completedCycleSignal = false;
  let isTapPaused = false;
  let isHoldPaused = false;
  let pauseZoom = 0;
  let heroFocus = 0;
  const activePhotoColorA = new THREE.Color('#8cd9ff');
  const activePhotoColorB = new THREE.Color('#fff1c4');
  const tmpColorA = new THREE.Color();
  const tmpColorB = new THREE.Color();

  const ringCenter = new THREE.Vector3(0, 3.25, 0);
  const camForward = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const camToCenterDir = new THREE.Vector3();
  const heroPos = new THREE.Vector3();
  const heroBottomWorld = new THREE.Vector3();
  let heroBottomScreenRatio = 0.62;
  const heroQuat = new THREE.Quaternion();
  const microEuler = new THREE.Euler();
  const microQuat = new THREE.Quaternion();
  const bankEuler = new THREE.Euler();
  const bankQuat = new THREE.Quaternion();
  const slotPos = new THREE.Vector3();
  const ctrlPos = new THREE.Vector3();
  const midPos = new THREE.Vector3();
  const tmpVec = new THREE.Vector3();

  function disposeSlots() {
    for (const s of slots) {
      root.remove(s.group);
      s.photoMat.dispose();
      s.frameMat.dispose();
      s.diamondMat.dispose();
      s.orbSpriteMat.dispose();
      if (s.texture && s.texture !== placeholderTex) s.texture.dispose();
    }
    slots = [];
  }

  function clearTrail() {
    trailLife.fill(0);
    trailSpawnAccum = 0;
  }

  function emitTrailPoint(pos) {
    const idx = trailHead;
    trailHead = (trailHead + 1) % TRAIL_LEN;
    trailPos[idx * 3] = pos.x;
    trailPos[idx * 3 + 1] = pos.y;
    trailPos[idx * 3 + 2] = pos.z;
    trailLife[idx] = 1.0;
  }

  async function setPhotos(items) {
    const version = ++loadVersion;
    const list = (items || []).slice(0, MAX_PHOTO_SLOTS);
    sourceItems = list;
    lastMobileWindowAnchor = -1;
    mobileActiveLoads = 0;

    disposeSlots();
    clearTrail();
    heroIndex = 0;
    nextSequentialIdx = 0;
    syncedLineIndex = -1;
    lyricCycleEnded = false;
    photoCycleDone = false;
    manualSummon = false;
    lastObservedSongTime = -1;
    audioStallSec = 0;
    waitingOutroRetract = false;
    lastIsLyricSync = false;
    state = 'idle';
    stateTimer = 0;
    preferredRing = 0;
    shownSet.clear();
    completedCycleSignal = false;
    isTapPaused = false;
    isHoldPaused = false;
    pauseZoom = 0;

    const ring0Count = Math.max(1, Math.ceil(list.length / 2));
    const ring1Count = Math.max(1, Math.floor(list.length / 2));

    const maxDim = 1.52;
    list.forEach((item, idx) => {
      const defaultAspect = 0.8;
      const cardW = maxDim * defaultAspect;
      const cardH = maxDim;

      const { photoMat, frameMat, photoUniforms, frameUniforms } = createCardShaders(
        placeholderTex,
        cardW,
        cardH
      );

      const group = new THREE.Group();

      // 1. Unfolding Holographic Photo Card (hidden while orbiting!)
      const cardGroup = new THREE.Group();
      const photoMesh = new THREE.Mesh(unitPlaneGeo, photoMat);
      photoMesh.scale.set(cardW, cardH, 1);
      photoMesh.renderOrder = 1000;
      photoMesh.userData.cardIndex = idx;

      const frameMesh = new THREE.Mesh(unitPlaneGeo, frameMat);
      frameMesh.scale.set(cardW + 0.09, cardH + 0.09, 1);
      frameMesh.position.z = -0.004;
      frameMesh.renderOrder = 999;

      cardGroup.add(frameMesh);
      cardGroup.add(photoMesh);
      cardGroup.visible = false;
      group.add(cardGroup);

      // 2. Resting Crystalline Star-Orb Rig (always visible on the rotating ring!)
      const orbGroup = new THREE.Group();
      const diamondMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#eef9ff'),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const diamondMesh = new THREE.Mesh(diamondGeo, diamondMat);
      orbGroup.add(diamondMesh);

      const orbSpriteMat = new THREE.SpriteMaterial({
        map: orbSpriteTex,
        color: new THREE.Color('#d8eeff'),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const orbSprite = new THREE.Sprite(orbSpriteMat);
      orbSprite.scale.set(0.88, 0.88, 1);
      orbGroup.add(orbSprite);

      const hitSphere = new THREE.Mesh(hitSphereGeo, hitSphereMat);
      if (isMobile) hitSphere.scale.setScalar(0.72);
      hitSphere.userData.cardIndex = idx;
      orbGroup.add(hitSphere);

      group.add(orbGroup);
      group.position.copy(ringCenter);
      group.visible = false;
      root.add(group);

      const ringIdx = idx % 2;
      const idxInRing = Math.floor(idx / 2);
      const countInRing = ringIdx === 0 ? ring0Count : ring1Count;
      const baseAngle = (idxInRing / countInRing) * TAU + ringIdx * 0.55;

      slots.push({
        idx,
        group,
        cardGroup,
        orbGroup,
        diamondMesh,
        diamondMat,
        orbSprite,
        orbSpriteMat,
        photoMesh,
        frameMesh,
        hitSphere,
        texture: placeholderTex,
        loaded: false,
        loading: false,
        hasMeta: false,
        cardW,
        cardH,
        photoMat,
        frameMat,
        photoUniforms,
        frameUniforms,
        ringIdx,
        baseAngle,
        bobPhase: idx * 1.37,
        colorA: new THREE.Color('#8cd9ff'),
        colorB: new THREE.Color('#fff1c4'),
        meta: {
          title: item.title || '',
          date: item.date || '',
          caption: item.caption || '',
        },
        startPos: new THREE.Vector3(),
        startQuat: new THREE.Quaternion(),
      });
    });

    // Mobile uses a sliding VRAM window (around anchorIdx) to prevent WebGL memory eviction;
    // Desktop loads all slots progressively in the background.
    if (isMobile) {
      loadQueue = [];
      syncMobileTextureWindow(0);
      return;
    }

    loadQueue = list.map((_, idx) => idx);
    const concurrency = 4;

    async function runWorker() {
      while (loadQueue.length > 0) {
        if (version !== loadVersion) return;
        const idx = loadQueue.shift();
        const slot = slots[idx];
        if (!slot || slot.loaded || slot.loading) continue;
        await loadSlotNow(idx, version, maxDim);
      }
    }

    const workers = [];
    const workerCount = Math.min(concurrency, loadQueue.length);
    for (let w = 0; w < workerCount; w++) {
      workers.push(runWorker());
    }
    Promise.all(workers).catch(() => {});
  }

  function computeSlotWorldPos(slot, time, scatterMix, ringRadius) {
    const ringGrp = slot.ringIdx === 0 ? ring1Group : ring2Group;
    const speedRatio = slot.ringIdx === 0 ? 1.0 : ring2Tilt.speed / ring1Tilt.speed;
    const angle = slot.baseAngle + ringSpinPhase * speedRatio;
    const r = ringRadius * (0.25 + 0.75 * scatterMix);

    slotPos.set(
      Math.cos(angle) * r,
      Math.sin(time * 1.1 + slot.bobPhase) * 0.06,
      Math.sin(angle) * r
    );
    slotPos.applyQuaternion(ringGrp.quaternion);
    slotPos.add(ringCenter);
    return slotPos;
  }

  function computeHeroTarget(slot, time, swayScale = 1) {
    camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    camRight.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();

    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const aspect = Math.max(0.42, camera.aspect);
    const isPortrait = aspect < 1.0;

    const distForHeight = slot.cardH / ((isPortrait ? 0.80 : 1.16) * tanHalfFov);
    const distForWidth = slot.cardW / ((isPortrait ? 1.44 : 1.1) * tanHalfFov * aspect);
    const heroDist = Math.max(distForHeight, distForWidth, 2.75);

    heroPos
      .copy(camera.position)
      .addScaledVector(camForward, heroDist)
      .addScaledVector(camUp, isPortrait ? 0.34 : -0.02);

    heroBottomWorld
      .copy(heroPos)
      .addScaledVector(camUp, -(slot.cardH * 0.5 + 0.045));
    heroBottomWorld.project(camera);
    heroBottomScreenRatio = THREE.MathUtils.clamp((1 - heroBottomWorld.y) * 0.5, 0.45, 0.72);

    heroPos.addScaledVector(camUp, Math.sin(time * 1.4 + slot.bobPhase) * 0.04 * swayScale);
    heroPos.addScaledVector(camRight, Math.cos(time * 1.1 + slot.bobPhase) * 0.03 * swayScale);

    microEuler.set(
      Math.sin(time * 1.1 + slot.bobPhase) * 0.024 * swayScale,
      Math.cos(time * 0.9 + slot.bobPhase) * 0.042 * swayScale,
      Math.sin(time * 0.7 + slot.bobPhase) * 0.012 * swayScale
    );
    microQuat.setFromEuler(microEuler);
    heroQuat.copy(camera.quaternion).multiply(microQuat);
  }

  /**
   * Selects the next photo strictly in sequential order 01 -> 02 -> ... -> N,
   * naturally alternating between the two intersecting celestial rings (idx % 2).
   */
  function pickNextFrontOrb() {
    if (slots.length === 0) return;

    if (nextSequentialIdx >= slots.length) {
      nextSequentialIdx = 0;
      shownSet.clear();
      completedCycleSignal = true;
    }

    const slot = slots[nextSequentialIdx];
    nextSequentialIdx++;
    preferredRing = 1 - slot.ringIdx;
    heroIndex = slot.idx;
    syncMobileTextureWindow(heroIndex);
    shownSet.add(heroIndex);
    state = 'lockon';
    stateTimer = 0;
  }

  function hitTestHero(raycaster) {
    if (slots.length === 0 || state === 'idle') return false;
    const slot = slots[heroIndex];
    if (!slot || !slot.cardGroup.visible) return false;
    return raycaster.intersectObject(slot.photoMesh, false).length > 0;
  }

  function setHoldPause(active) {
    isHoldPaused = Boolean(active);
  }

  function handleClick(raycaster) {
    if (slots.length === 0 || state === 'idle') return null;

    // Priority 1: Always test active unfolded photo card before any background orbs
    const heroSlot = slots[heroIndex];
    if (heroSlot && heroSlot.cardGroup.visible && (state === 'showing' || state === 'entering')) {
      if (raycaster.intersectObject(heroSlot.photoMesh, false).length > 0) {
        if (!isTapPaused) {
          isTapPaused = true;
          return 'paused';
        }
        isTapPaused = false;
        isHoldPaused = false;
        heroSlot.startPos.copy(heroSlot.group.position);
        heroSlot.startQuat.copy(heroSlot.cardGroup.quaternion);
        state = 'retracting';
        stateTimer = 0;
        return 'resumed';
      }
    }

    // Priority 2: Test orbital star orbs cleanly
    const orbTargets = slots.map((s) => s.hitSphere);
    const hits = raycaster.intersectObjects(orbTargets, false);
    if (hits.length === 0) return null;

    const hitIdx = hits[0].object.userData.cardIndex;
    isTapPaused = false;
    isHoldPaused = false;
    heroIndex = hitIdx;
    manualSummon = true;
    syncMobileTextureWindow(heroIndex);
    if (!lastIsLyricSync) {
      nextSequentialIdx = (hitIdx + 1) % slots.length;
    }
    shownSet.add(hitIdx);
    state = 'lockon';
    stateTimer = 0;
    return 'summoned';
  }

  function consumeCompletedCycle() {
    if (completedCycleSignal) {
      completedCycleSignal = false;
      return true;
    }
    return false;
  }

  function resetCycle() {
    state = 'idle';
    stateTimer = 0;
    nextSequentialIdx = 0;
    syncedLineIndex = -1;
    lyricCycleEnded = false;
    photoCycleDone = false;
    manualSummon = false;
    lastObservedSongTime = -1;
    audioStallSec = 0;
    waitingOutroRetract = false;
    lastIsLyricSync = false;
    ringSpinPhase = 0;
    activeEnterDur = ENTER_DUR;
    activeRetractDur = RETRACT_DUR;
    preferredRing = 0;
    shownSet.clear();
    completedCycleSignal = false;
    isTapPaused = false;
    isHoldPaused = false;
    pauseZoom = 0;
    heroFocus = 0;
    dimScrimUniforms.uFocus.value = 0;
    dimScrimMesh.visible = false;
    anchorRing.visible = false;
    chorusHeartGroup.visible = false;
    clearTrail();
  }

  function update(dt, time, scatterMix, theme, audioBass = 0, audioBeat = 0, syncInfo = null, chorusMix = 0, preChargeMix = 0, chorusDrop = 0, lyricPulse = 0) {
    for (let i = 0; i < TRAIL_LEN; i++) {
      if (trailLife[i] > 0) {
        trailLife[i] = Math.max(0, trailLife[i] - dt * 1.25);
      }
    }

    const isPortrait = camera.aspect < 1.0;
    const baseRadius = isPortrait ? 3.15 : 4.55;
    const breathFactor =
      1.0 -
      preChargeMix * 0.14 +
      Math.sin(chorusDrop * Math.PI) * 0.18 +
      chorusMix * audioBeat * 0.035;
    const ringRadius = baseRadius * breathFactor;
    const activeRadius = ringRadius * (0.25 + 0.75 * scatterMix);
    const spinMul = 1.0 + Math.min(1.2, chorusMix) * 0.45 + preChargeMix * 0.85 + chorusDrop * 1.6;
    ringSpinPhase += dt * ring1Tilt.speed * spinMul;

    // Update dual intersecting orbital rings & dust
    const visible = scatterMix > 0.015;
    ring1Group.visible = visible;
    ring2Group.visible = visible;
    ringSharedUniforms.uOpacity.value = Math.min(1.0, scatterMix * (0.84 + chorusDrop * 0.16));
    ringSharedUniforms.uTime.value = time;
    ringSharedUniforms.uBeat.value = audioBeat;
    ringSharedUniforms.uLyricPulse.value = lyricPulse;

    ring1Group.scale.setScalar(activeRadius);
    ring2Group.scale.setScalar(activeRadius);
    ring1Group.rotation.y = ringSpinPhase;
    ring2Group.rotation.y = ringSpinPhase * (ring2Tilt.speed / ring1Tilt.speed);

    if (slots.length === 0 || !visible) {
      for (const s of slots) s.group.visible = false;
      chorusHeartGroup.visible = false;
      if (!visible) resetCycle();
      trailPosAttr.needsUpdate = true;
      trailLifeAttr.needsUpdate = true;
      return;
    }

    if (syncInfo && syncInfo.supported && syncInfo.playing) {
      const st = syncInfo.songTime || 0;
      if (lastObservedSongTime < 0 || Math.abs(st - lastObservedSongTime) > 0.02) {
        lastObservedSongTime = st;
        audioStallSec = 0;
      } else {
        audioStallSec += dt;
      }
    } else {
      audioStallSec = 0;
    }

    const isLyricSync = Boolean(
      syncInfo &&
        syncInfo.supported &&
        (syncInfo.playing || (syncInfo.songTime || 0) > 0.5) &&
        audioStallSec < 4.5
    );
    lastIsLyricSync = isLyricSync;
    activeEnterDur = isLyricSync ? 0.68 : ENTER_DUR;
    activeRetractDur = isLyricSync ? 0.60 : RETRACT_DUR;

    if (isLyricSync) {
      if (syncInfo.songTime < 5.0) {
        syncedLineIndex = -1;
        lyricCycleEnded = false;
        photoCycleDone = false;
        manualSummon = false;
        waitingOutroRetract = false;
        nextSequentialIdx = 0;
      }
      if (syncInfo.ended && !lyricCycleEnded && !photoCycleDone) {
        lyricCycleEnded = true;
        photoCycleDone = true;
        completedCycleSignal = true;
      }
    }

    if (scatterMix > 0.48 && (state === 'idle' || (!isLyricSync && state === 'waiting-lyric'))) {
      if (isLyricSync) {
        state = 'waiting-lyric';
        stateTimer = 0;
      } else {
        pickNextFrontOrb(time, scatterMix, ringRadius);
      }
    } else if (scatterMix <= 0.35 && state !== 'idle') {
      resetCycle();
    }

    const pausedNow = (isTapPaused || isHoldPaused) && state === 'showing';
    pauseZoom += ((pausedNow ? 1 : 0) - pauseZoom) * Math.min(1, dt * 6.5);

    if (
      isLyricSync &&
      scatterMix > 0.48 &&
      !photoCycleDone &&
      syncInfo.playing &&
      syncInfo.index >= 0 &&
      !(isTapPaused || isHoldPaused)
    ) {
      if (syncInfo.index >= slots.length) {
        if (state === 'idle' || state === 'waiting-lyric') {
          photoCycleDone = true;
          completedCycleSignal = true;
        } else if (
          (state === 'showing' || state === 'entering' || state === 'lockon') &&
          !waitingOutroRetract
        ) {
          const slot = slots[heroIndex];
          slot.startPos.copy(slot.group.position);
          slot.startQuat.copy(slot.cardGroup.quaternion);
          state = 'retracting';
          stateTimer = 0;
          waitingOutroRetract = true;
        }
      } else {
        const shouldAdvance =
          syncInfo.index > syncedLineIndex ||
          syncedLineIndex < 0 ||
          syncedLineIndex - syncInfo.index >= 2;
        if (shouldAdvance) {
          syncedLineIndex = syncInfo.index;
          heroIndex = syncInfo.index;
          nextSequentialIdx = Math.min(slots.length, syncInfo.index + 1);
          manualSummon = false;
          waitingOutroRetract = false;
          syncMobileTextureWindow(heroIndex);
          shownSet.add(heroIndex);
          const slot = slots[heroIndex];
          computeSlotWorldPos(slot, time, scatterMix, ringRadius);
          slot.startPos.copy(slotPos);
          slot.startQuat.copy(camera.quaternion);
          state = 'entering';
          stateTimer = 0;
        }
      }
    }

    const freezeForPause = Boolean(isLyricSync && !syncInfo.playing && !manualSummon);

    // Advance 5-Stage Orb -> Unfold -> Show -> Fold -> Dock Machine
    if (state === 'lockon') {
      if (!freezeForPause) stateTimer += dt;
      if (stateTimer >= LOCKON_DUR) {
        const slot = slots[heroIndex];
        computeSlotWorldPos(slot, time, scatterMix, ringRadius);
        slot.startPos.copy(slotPos);
        slot.startQuat.copy(camera.quaternion);
        state = 'entering';
        stateTimer = 0;
      }
    } else if (state === 'entering') {
      if (!freezeForPause) stateTimer += dt;
      if (stateTimer >= activeEnterDur) {
        state = 'showing';
        stateTimer = 0;
      }
    } else if (state === 'showing') {
      if (!(isTapPaused || isHoldPaused) && !freezeForPause) {
        stateTimer += dt;
        if (isLyricSync && !manualSummon) {
          const retractTriggerTime = Math.min(
            syncInfo.lineEnd - 0.52,
            (syncInfo.nextLineStart || syncInfo.lineEnd + 1.0) - activeRetractDur - 0.14
          );
          if (syncInfo.songTime >= retractTriggerTime && stateTimer >= 0.45) {
            const slot = slots[heroIndex];
            slot.startPos.copy(slot.group.position);
            slot.startQuat.copy(slot.cardGroup.quaternion);
            state = 'retracting';
            stateTimer = 0;
          }
        } else if (stateTimer >= SHOW_DUR || (stateTimer >= SHOW_DUR - 0.18 && audioBeat > 0.42)) {
          const slot = slots[heroIndex];
          slot.startPos.copy(slot.group.position);
          slot.startQuat.copy(slot.cardGroup.quaternion);
          state = 'retracting';
          stateTimer = 0;
        }
      }
    } else if (state === 'retracting') {
      if (!freezeForPause) stateTimer += dt;
      if (stateTimer >= activeRetractDur) {
        manualSummon = false;
        if (isLyricSync) {
          state = 'waiting-lyric';
          stateTimer = 0;
          if (waitingOutroRetract || syncInfo.index >= slots.length) {
            waitingOutroRetract = false;
            if (!photoCycleDone) {
              photoCycleDone = true;
              completedCycleSignal = true;
            }
          }
        } else {
          state = 'docking';
          stateTimer = 0;
        }
      }
    } else if (state === 'docking') {
      if (!freezeForPause) stateTimer += dt;
      if (stateTimer >= DOCK_DUR) {
        pickNextFrontOrb(time, scatterMix, ringRadius);
      }
    }

    // Spotlight background dimming & active photo dominant-color sync
    let focusTarget = 0;
    if (state === 'entering') {
      focusTarget = THREE.MathUtils.smoothstep(Math.min(1, stateTimer / activeEnterDur), 0.12, 0.85);
    } else if (state === 'showing') {
      focusTarget = 1.0;
    } else if (state === 'retracting') {
      focusTarget = 1.0 - THREE.MathUtils.smoothstep(Math.min(1, stateTimer / activeRetractDur), 0.1, 0.82);
    }
    heroFocus += (focusTarget * scatterMix - heroFocus) * Math.min(1, dt * 7.5);
    const activeSlot = slots[heroIndex];
    if (activeSlot) {
      activePhotoColorA.lerp(activeSlot.colorA, Math.min(1, dt * 5.0));
      activePhotoColorB.lerp(activeSlot.colorB, Math.min(1, dt * 5.0));
    }
    dimScrimMesh.visible = heroFocus > 0.004;
    dimScrimUniforms.uFocus.value = heroFocus;
    dimScrimUniforms.uTint.value.copy(activePhotoColorA);

    tmpColorA.copy(theme.ribbonA).lerp(activePhotoColorA, heroFocus * 0.55);
    if (chorusMix > 0.01) {
      tmpColorA.lerp(new THREE.Color('#ff88be'), Math.min(0.45, chorusMix * 0.35));
    }
    trailUniforms.uColor.value.copy(tmpColorA);
    ringSharedUniforms.uColorA.value.copy(tmpColorA);
    ringSharedUniforms.uColorB.value
      .copy(theme.starColor)
      .lerp(activePhotoColorB, heroFocus * 0.35)
      .lerp(new THREE.Color('#ffd48c'), Math.min(0.5, chorusMix * 0.35));

    anchorRing.visible = false;

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      slot.group.visible = true;

      const isHero = i === heroIndex && state !== 'idle' && state !== 'waiting-lyric';

      slot.photoUniforms.uTime.value = time;
      slot.frameUniforms.uTime.value = time;
      slot.frameUniforms.uChorus.value = chorusMix;
      slot.frameUniforms.uDrop.value = chorusDrop;
      if (isHero) {
        tmpColorA.copy(theme.ribbonA).lerp(slot.colorA, 0.65);
        tmpColorB.copy(theme.starColor).lerp(slot.colorB, 0.6);
        slot.frameUniforms.uColorA.value.copy(tmpColorA);
        slot.frameUniforms.uColorB.value.copy(tmpColorB);
      } else {
        slot.frameUniforms.uColorA.value.copy(theme.ribbonA);
        slot.frameUniforms.uColorB.value.copy(theme.starColor);
      }

      slot.diamondMat.color.copy(theme.starColor);
      slot.orbSpriteMat.color.copy(theme.ribbonA);

      computeSlotWorldPos(slot, time, scatterMix, ringRadius);

      if (!isHero) {
        // Resting on the rotating ring as a crystalline star orb (photo completely hidden!)
        slot.group.position.copy(slotPos);
        slot.cardGroup.visible = false;
        slot.orbGroup.visible = true;

        const pulse =
          0.78 +
          0.12 * Math.sin(time * 1.5 + slot.bobPhase) +
          audioBass * 0.24 +
          audioBeat * 0.34 +
          lyricPulse * 0.16 +
          chorusMix * 0.08 +
          chorusDrop * 0.24;
        slot.orbGroup.scale.setScalar(scatterMix * pulse);
        slot.diamondMesh.rotation.y = time * 1.4 + slot.bobPhase;
        slot.diamondMesh.rotation.x = time * 0.9 + slot.bobPhase;
        slot.diamondMat.opacity = scatterMix * (0.72 + audioBeat * 0.22);
        slot.orbSpriteMat.opacity = scatterMix * (0.64 + audioBeat * 0.28 + lyricPulse * 0.10);
      } else {
        computeHeroTarget(slot, time, state === 'showing' ? 1.0 - pauseZoom * 0.65 : 1.0);

        // Anchor ring rides smoothly along the active orb's exact slot on the rotating ring
        anchorRing.visible = true;
        anchorRing.position.copy(slotPos);
        anchorRing.quaternion.copy(camera.quaternion);
        anchorUniforms.uTime.value = time;
        anchorUniforms.uColor.value.copy(theme.ribbonA);

        if (state === 'lockon') {
          const t = Math.min(1, stateTimer / LOCKON_DUR);
          const pop = quinticOut(t);

          slot.group.position.copy(slotPos);
          slot.cardGroup.visible = false;
          slot.orbGroup.visible = true;
          slot.orbGroup.scale.setScalar(scatterMix * (1.0 + pop * 0.95));
          slot.diamondMesh.rotation.y = time * 5.0;
          slot.diamondMesh.rotation.x = time * 3.2;
          slot.diamondMat.opacity = 1.0;
          slot.orbSpriteMat.opacity = 1.0;

          anchorUniforms.uAlpha.value = scatterMix * pop * 0.92;
          anchorRing.scale.setScalar(0.85 + pop * 0.65);
        } else if (state === 'entering') {
          const t = Math.min(1, stateTimer / activeEnterDur);
          const u = cubicInOut(t);

          const sideSign = slot.ringIdx === 0 ? -1 : 1;
          midPos.addVectors(slot.startPos, heroPos).multiplyScalar(0.5);
          ctrlPos
            .copy(midPos)
            .addScaledVector(camRight, sideSign * 0.78)
            .addScaledVector(camUp, 0.52);

          const oneMinusU = 1 - u;
          tmpVec
            .set(0, 0, 0)
            .addScaledVector(slot.startPos, oneMinusU * oneMinusU)
            .addScaledVector(ctrlPos, 2 * oneMinusU * u)
            .addScaledVector(heroPos, u * u);
          slot.group.position.copy(tmpVec);

          // Orb bursts open and dissolves as the holographic photo unfolds!
          const orbFade = 1.0 - THREE.MathUtils.smoothstep(u, 0.15, 0.82);
          slot.orbGroup.visible = orbFade > 0.02;
          slot.orbGroup.scale.setScalar(1.8 + u * 0.8);
          slot.diamondMesh.rotation.y = time * 6.0;
          slot.diamondMat.opacity = orbFade;
          slot.orbSpriteMat.opacity = orbFade;

          const unfold = THREE.MathUtils.smoothstep(u, 0.12, 0.88);
          slot.cardGroup.visible = unfold > 0.01;
          slot.cardGroup.scale.setScalar(THREE.MathUtils.lerp(0.06, 1.0, unfold));
          slot.cardGroup.quaternion.copy(slot.startQuat).slerp(heroQuat, u);
          bankEuler.set(0, 0, Math.sin(u * Math.PI) * 0.16 * sideSign);
          bankQuat.setFromEuler(bankEuler);
          slot.cardGroup.quaternion.multiply(bankQuat);

          const swoopGlow = Math.sin(u * Math.PI);
          slot.photoUniforms.uOpacity.value = scatterMix * unfold;
          slot.frameUniforms.uOpacity.value = scatterMix * unfold;
          slot.photoUniforms.uTransitionGlow.value = swoopGlow;
          slot.frameUniforms.uHighlight.value = 0.75 + swoopGlow * 0.65;

          anchorUniforms.uAlpha.value = scatterMix * 0.72;
          anchorRing.scale.setScalar(1.0 + 0.12 * Math.sin(time * 4.5));

          trailSpawnAccum += dt;
          if (trailSpawnAccum >= 0.022) {
            trailSpawnAccum = 0;
            emitTrailPoint(slot.group.position);
          }
        } else if (state === 'showing') {
          slot.group.position.copy(heroPos);
          slot.orbGroup.visible = false;
          slot.cardGroup.visible = true;
          slot.cardGroup.scale.setScalar(1.0 + pauseZoom * 0.075);
          slot.cardGroup.quaternion.copy(heroQuat);

          slot.photoUniforms.uOpacity.value = scatterMix;
          slot.frameUniforms.uOpacity.value = scatterMix;
          slot.photoUniforms.uTransitionGlow.value = 0.05;
          slot.frameUniforms.uHighlight.value = 0.68 + pauseZoom * 0.35 + audioBeat * 0.25;

          anchorUniforms.uAlpha.value = scatterMix * (0.45 + 0.18 * Math.sin(time * 3.5));
          anchorRing.scale.setScalar(1.0);
        } else if (state === 'retracting') {
          const t = Math.min(1, stateTimer / activeRetractDur);
          const u = cubicInOut(t);

          const sideSign = slot.ringIdx === 0 ? 1 : -1;
          midPos.addVectors(slot.startPos, slotPos).multiplyScalar(0.5);
          ctrlPos
            .copy(midPos)
            .addScaledVector(camRight, sideSign * 0.72)
            .addScaledVector(camUp, -0.45);

          const oneMinusU = 1 - u;
          tmpVec
            .set(0, 0, 0)
            .addScaledVector(slot.startPos, oneMinusU * oneMinusU)
            .addScaledVector(ctrlPos, 2 * oneMinusU * u)
            .addScaledVector(slotPos, u * u);
          slot.group.position.copy(tmpVec);

          // Photo folds back into a radiant star orb as it flies into the ring slot!
          const fold = 1.0 - THREE.MathUtils.smoothstep(u, 0.12, 0.80);
          slot.cardGroup.visible = fold > 0.01;
          slot.cardGroup.scale.setScalar(THREE.MathUtils.lerp(0.06, 1.0, fold));
          slot.cardGroup.quaternion.copy(slot.startQuat).slerp(camera.quaternion, u);
          bankEuler.set(0, 0, -Math.sin(u * Math.PI) * 0.15 * sideSign);
          bankQuat.setFromEuler(bankEuler);
          slot.cardGroup.quaternion.multiply(bankQuat);

          const orbAppear = THREE.MathUtils.smoothstep(u, 0.22, 0.85);
          slot.orbGroup.visible = orbAppear > 0.02;
          slot.orbGroup.scale.setScalar(THREE.MathUtils.lerp(2.0, 1.0, orbAppear) * scatterMix);
          slot.diamondMesh.rotation.y = time * 5.0;
          slot.diamondMat.opacity = orbAppear * scatterMix;
          slot.orbSpriteMat.opacity = orbAppear * scatterMix;

          const swoopGlow = Math.sin(u * Math.PI);
          slot.photoUniforms.uOpacity.value = scatterMix * fold;
          slot.frameUniforms.uOpacity.value = scatterMix * fold;
          slot.photoUniforms.uTransitionGlow.value = swoopGlow;
          slot.frameUniforms.uHighlight.value = fold * 0.75 + swoopGlow * 0.5;

          anchorUniforms.uAlpha.value = scatterMix * (0.65 + 0.35 * u);
          anchorRing.scale.setScalar(1.0 + (1 - u) * 0.2);

          trailSpawnAccum += dt;
          if (trailSpawnAccum >= 0.022) {
            trailSpawnAccum = 0;
            emitTrailPoint(slot.group.position);
          }
        } else if (state === 'docking') {
          const t = Math.min(1, stateTimer / DOCK_DUR);
          const flash = Math.sin(t * Math.PI);
          slot.group.position.copy(slotPos);
          slot.cardGroup.visible = false;
          slot.orbGroup.visible = true;
          slot.orbGroup.scale.setScalar(scatterMix * (1.0 + flash * 0.72));
          slot.diamondMesh.rotation.y = time * 3.0;
          slot.diamondMat.opacity = scatterMix;
          slot.orbSpriteMat.opacity = scatterMix;

          anchorUniforms.uAlpha.value = scatterMix * (1 - t) * 0.85;
          anchorRing.scale.setScalar(1.0 + t * 0.55);
        }
      }
    }

    // Chorus Side "比心" Flanking Holographic Gestures & Floating 3D Heart Particles synced to Beat & Lyrics
    const showHearts =
      chorusMix > 0.01 &&
      heroFocus > 0.05 &&
      activeSlot &&
      state !== 'idle' &&
      state !== 'waiting-lyric';
    chorusHeartGroup.visible = Boolean(showHearts);
    if (chorusHeartGroup.visible) {
      const heartOp = THREE.MathUtils.clamp(chorusMix, 0, 1) * heroFocus * scatterMix;
      const edgeX = activeSlot.cardW * 0.5 + (isPortrait ? 0.13 : 0.30);
      const mobileMul = isPortrait ? 0.78 : 1.0;
      const beatEnergy = THREE.MathUtils.clamp(audioBeat * 0.82 + lyricPulse * 0.46, 0, 1);
      const pulseScale = (0.92 + beatEnergy * 0.24) * mobileMul;

      chorusHeartGroup.position.copy(heroPos);
      chorusHeartGroup.quaternion.copy(heroQuat);

      rightHeartMesh.position.set(edgeX, activeSlot.cardH * 0.18 + Math.sin(time * 1.8) * 0.025, 0.04);
      rightHeartMesh.rotation.z = -0.07 + Math.sin(time * 1.5) * 0.04;
      rightHeartMesh.scale.setScalar(pulseScale);
      rightHeartMat.opacity = heartOp * (0.48 + beatEnergy * 0.44);

      leftHeartMesh.position.set(-edgeX, -activeSlot.cardH * 0.15 + Math.cos(time * 1.7) * 0.025, 0.04);
      leftHeartMesh.rotation.z = 0.07 - Math.sin(time * 1.4) * 0.04;
      leftHeartMesh.scale.setScalar(pulseScale * 0.94);
      leftHeartMat.opacity = heartOp * (0.44 + beatEnergy * 0.44);

      heartParticlesUniforms.uTime.value = time;
      heartParticlesUniforms.uOpacity.value = heartOp;
      heartParticlesUniforms.uEdgeX.value = activeSlot.cardW * 0.5 + (isPortrait ? 0.07 : 0.14);
      heartParticlesUniforms.uBeat.value = audioBeat;
      heartParticlesUniforms.uLyricPulse.value = lyricPulse;
    }

    trailPosAttr.needsUpdate = true;
    trailLifeAttr.needsUpdate = true;
  }

  function getHeroCaptionState(scatterMix) {
    if (slots.length === 0 || state === 'idle' || state === 'waiting-lyric' || scatterMix <= 0.15) {
      return {
        visible: false,
        opacity: 0,
        bottomRatio: 0.62,
        index: 0,
        total: slots.length,
        title: '',
        date: '',
        caption: '',
      };
    }

    const slot = slots[heroIndex] || slots[0];
    let opacity = 0;
    if (state === 'entering') {
      opacity = THREE.MathUtils.smoothstep(Math.min(1, stateTimer / activeEnterDur), 0.18, 0.72) * scatterMix;
    } else if (state === 'showing') {
      opacity = scatterMix;
    } else if (state === 'retracting') {
      opacity =
        (1.0 - THREE.MathUtils.smoothstep(Math.min(1, stateTimer / activeRetractDur), 0.12, 0.65)) * scatterMix;
    }

    return {
      visible: opacity > 0.02,
      opacity,
      bottomRatio: heroBottomScreenRatio,
      paused: Boolean((isTapPaused || isHoldPaused) && (state === 'showing' || state === 'entering')),
      index: heroIndex + 1,
      total: slots.length,
      title: slot.meta.title,
      date: slot.meta.date,
      caption: slot.meta.caption || slot.meta.title,
    };
  }

  return {
    setPhotos,
    update,
    handleClick,
    hitTestHero,
    setHoldPause,
    isPaused: () => isTapPaused || isHoldPaused,
    getHeroCaptionState,
    getHeroAtmosphere: () => ({
      focus: heroFocus,
      colorA: activePhotoColorA,
      colorB: activePhotoColorB,
    }),
    consumeCompletedCycle,
    resetCycle,
    getCount: () => slots.length,
    getDebugState: () => ({
      state,
      heroIndex,
      nextSequentialIdx,
      syncedLineIndex,
      photoCycleDone,
      isLyricSync: lastIsLyricSync,
      audioStallSec: Number(audioStallSec.toFixed(2)),
      loadedCount: slots.filter((s) => s.loaded).length,
      heroLoaded: Boolean(slots[heroIndex] && slots[heroIndex].loaded),
    }),
  };
}
