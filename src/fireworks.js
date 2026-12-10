import * as THREE from 'three';
import { TAU } from './common.js';

const MAX_PARTICLES = 8500;
const FALLBACK_STAR_COLOR = new THREE.Color('#ffe8a6');
const FALLBACK_RIBBON_COLOR = new THREE.Color('#ffcf6e');
const FALLBACK_NEEDLE_COLOR = new THREE.Color('#7de2ff');
const FALLBACK_THEME = {
  starColor: FALLBACK_STAR_COLOR,
  ribbonA: FALLBACK_RIBBON_COLOR,
  needleBright: FALLBACK_NEEDLE_COLOR,
};

function resolveTheme(theme) {
  if (!theme) return FALLBACK_THEME;
  return {
    starColor: theme.starColor || FALLBACK_STAR_COLOR,
    ribbonA: theme.ribbonA || FALLBACK_RIBBON_COLOR,
    needleBright: theme.needleBright || FALLBACK_NEEDLE_COLOR,
  };
}

/**
 * Real-time 3D particle fireworks with rising rockets and 4 burst shapes:
 * - Chrysanthemum sphere
 * - Weeping willow (long drooping gold trails)
 * - Saturn double ring
 * - 3D Romantic Heart
 */
export function createFireworks(scene, onBurstAudio, opts = {}) {
  const isMobile = Boolean(opts.isMobile);
  const mobileScale = isMobile ? 0.72 : 1.0;
  const positions = new Float32Array(MAX_PARTICLES * 3);
  const colors = new Float32Array(MAX_PARTICLES * 3);
  const sizes = new Float32Array(MAX_PARTICLES);
  const alphas = new Float32Array(MAX_PARTICLES);

  const velX = new Float32Array(MAX_PARTICLES);
  const velY = new Float32Array(MAX_PARTICLES);
  const velZ = new Float32Array(MAX_PARTICLES);
  const age = new Float32Array(MAX_PARTICLES);
  const life = new Float32Array(MAX_PARTICLES);
  const drag = new Float32Array(MAX_PARTICLES);
  const grav = new Float32Array(MAX_PARTICLES);
  const crackle = new Float32Array(MAX_PARTICLES);

  let cursor = 0;
  const rockets = [];
  const scheduledSalvos = [];

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const colAttr = new THREE.BufferAttribute(colors, 3);
  const sizeAttr = new THREE.BufferAttribute(sizes, 1);
  const alphaAttr = new THREE.BufferAttribute(alphas, 1);

  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('aColor', colAttr);
  geometry.setAttribute('aSize', sizeAttr);
  geometry.setAttribute('aAlpha', alphaAttr);

  const uniforms = {
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * 58.0 * uPixelRatio / max(1.0, -mv.z), 0.0, 26.0) * step(0.01, aAlpha);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.0);
        gl_FragColor = vec4(vColor * 1.45, glow * vAlpha);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  function spawnParticle(x, y, z, vx, vy, vz, col, sz, lf, dr = 0.96, gr = 1.6, cr = 0) {
    const i = cursor;
    cursor = (cursor + 1) % MAX_PARTICLES;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    velX[i] = vx;
    velY[i] = vy;
    velZ[i] = vz;
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
    sizes[i] = sz;
    alphas[i] = 1.0;
    age[i] = 0.001;
    life[i] = lf;
    drag[i] = dr;
    grav[i] = gr;
    crackle[i] = cr;
  }

  function burst(origin, theme, opts = {}) {
    const safeTheme = resolveTheme(theme);
    const { forcedType = null, golden = false, grandHeart = false } = opts;
    const type = forcedType !== null ? forcedType : Math.floor(Math.random() * 4);
    const palette = golden
      ? [
          new THREE.Color('#ffd97d'),
          new THREE.Color('#fff2c6'),
          new THREE.Color('#ffbe55'),
          new THREE.Color('#ff9eb8'),
          new THREE.Color('#ffffff'),
        ]
      : [
          safeTheme.starColor.clone(),
          safeTheme.ribbonA.clone(),
          safeTheme.needleBright.clone(),
          new THREE.Color('#ff8bb3'),
          new THREE.Color('#ffffff'),
        ];
    const colA = palette[Math.floor(Math.random() * palette.length)];
    const colB = palette[Math.floor(Math.random() * palette.length)];
    const rawCount =
      type === 6
        ? 420
        : type === 5
          ? 230
          : type === 4
            ? 360
            : type === 3
              ? grandHeart
                ? 340
                : 210
              : 190;
    const baseCount = Math.round(rawCount * mobileScale);
    const count = golden && type < 4 ? Math.round(baseCount * 1.25) : baseCount;

    if (onBurstAudio) onBurstAudio();

    for (let i = 0; i < count; i++) {
      let vx = 0;
      let vy = 0;
      let vz = 0;
      let col = i % 2 === 0 ? colA : colB;
      let pLife = 1.3 + Math.random() * 0.9;
      let pDrag = 0.965;
      let pGrav = 1.65;
      let pSize = 0.9 + Math.random() * 0.85;
      let pCrackle = Math.random() > 0.65 ? 1 : 0;

      if (type === 0) {
        // Chrysanthemum sphere
        const theta = Math.random() * TAU;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 3.2 + Math.random() * 1.4;
        vx = Math.sin(phi) * Math.cos(theta) * speed;
        vy = Math.cos(phi) * speed;
        vz = Math.sin(phi) * Math.sin(theta) * speed;
      } else if (type === 1) {
        // Weeping willow
        const theta = Math.random() * TAU;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 2.4 + Math.random() * 1.6;
        vx = Math.sin(phi) * Math.cos(theta) * speed;
        vy = Math.cos(phi) * speed * 0.85 + 0.6;
        vz = Math.sin(phi) * Math.sin(theta) * speed;
        col = new THREE.Color('#ffd980');
        pLife = 1.85 + Math.random() * 0.9;
        pDrag = 0.945;
        pGrav = 2.15;
        pSize = 1.15;
      } else if (type === 2) {
        // Saturn double ring + core
        if (i < count * 0.65) {
          const ang = (i / (count * 0.65)) * TAU;
          const speed = 3.4 + (Math.random() - 0.5) * 0.35;
          vx = Math.cos(ang) * speed;
          vy = Math.sin(ang) * speed * 0.35;
          vz = Math.sin(ang) * speed * 0.85;
        } else {
          const theta = Math.random() * TAU;
          const phi = Math.acos(2 * Math.random() - 1);
          const speed = 1.5 + Math.random() * 0.7;
          vx = Math.sin(phi) * Math.cos(theta) * speed;
          vy = Math.cos(phi) * speed;
          vz = Math.sin(phi) * Math.sin(theta) * speed;
          col = safeTheme.starColor;
        }
      } else if (type === 4) {
        // NovaCrown: Outer golden-rose chrysanthemum crown + inner willow + horizontal shock ring
        if (i < count * 0.55) {
          const theta = Math.random() * TAU;
          const phi = Math.acos(2 * Math.random() - 1);
          const speed = 4.1 + Math.random() * 1.45;
          vx = Math.sin(phi) * Math.cos(theta) * speed;
          vy = Math.cos(phi) * speed;
          vz = Math.sin(phi) * Math.sin(theta) * speed;
          col = i % 3 === 0 ? new THREE.Color('#ff88be') : new THREE.Color('#ffe088');
          pLife = 1.75 + Math.random() * 0.85;
          pSize = 1.15 + Math.random() * 0.75;
        } else if (i < count * 0.80) {
          const ang = (i / (count * 0.25)) * TAU;
          const speed = 4.6 + (Math.random() - 0.5) * 0.4;
          vx = Math.cos(ang) * speed;
          vy = Math.sin(ang) * speed * 0.22;
          vz = Math.sin(ang) * speed;
          col = new THREE.Color('#fff6d6');
          pLife = 1.6 + Math.random() * 0.6;
          pGrav = 1.15;
          pSize = 1.25;
        } else {
          const theta = Math.random() * TAU;
          const phi = Math.acos(2 * Math.random() - 1);
          const speed = 1.8 + Math.random() * 1.2;
          vx = Math.sin(phi) * Math.cos(theta) * speed;
          vy = Math.cos(phi) * speed * 0.85 + 0.7;
          vz = Math.sin(phi) * Math.sin(theta) * speed;
          col = new THREE.Color('#ffd070');
          pLife = 2.0 + Math.random() * 0.8;
          pDrag = 0.945;
          pGrav = 2.05;
          pSize = 1.2;
        }
      } else if (type === 5) {
        // Slow-motion champagne-gold & pearl-rose weeping willow for romantic ballad outro
        const theta = Math.random() * TAU;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 1.7 + Math.random() * 1.45;
        vx = Math.sin(phi) * Math.cos(theta) * speed;
        vy = Math.cos(phi) * speed * 0.78 + 0.55;
        vz = Math.sin(phi) * Math.sin(theta) * speed;
        const willowPal = [
          new THREE.Color('#ffe4a2'),
          new THREE.Color('#ffcf70'),
          new THREE.Color('#fff2d4'),
          new THREE.Color('#ffb8d0'),
        ];
        col = willowPal[i % willowPal.length];
        pLife = 2.6 + Math.random() * 1.25;
        pDrag = 0.968;
        pGrav = 0.88;
        pSize = 1.05 + Math.random() * 0.55;
        pCrackle = i % 4 === 0 ? 1 : 0;
      } else if (type === 6) {
        // Grand Dual-Heart Finale + Cascading Golden Stardust Rain
        const t = (i / count) * TAU;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy =
          13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t);
        if (i < count * 0.46) {
          const scale = 0.33 + Math.random() * 0.03;
          vx = hx * scale;
          vy = hy * scale;
          vz = (Math.random() - 0.5) * 1.1;
          col = i % 3 === 0 ? new THREE.Color('#ffa2cb') : new THREE.Color('#ff70ad');
          pLife = 2.45 + Math.random() * 0.8;
          pDrag = 0.968;
          pGrav = 0.55;
          pSize = 1.18 + Math.random() * 0.75;
        } else if (i < count * 0.78) {
          const scale = 0.205 + Math.random() * 0.025;
          const sx = hx * scale;
          const sy = hy * scale;
          const sz = (Math.random() - 0.5) * 0.65;
          const cY = Math.cos(0.22);
          const sY = Math.sin(0.22);
          vx = sx * cY - sz * sY;
          vy = sy;
          vz = sx * sY + sz * cY;
          col = i % 2 === 0 ? new THREE.Color('#ffe296') : new THREE.Color('#fff2c8');
          pLife = 2.55 + Math.random() * 0.8;
          pDrag = 0.968;
          pGrav = 0.50;
          pSize = 1.05 + Math.random() * 0.65;
        } else {
          const ang = Math.random() * TAU;
          const spd = 0.3 + Math.random() * 1.3;
          vx = Math.cos(ang) * spd;
          vy = 0.3 + Math.random() * 1.1;
          vz = Math.sin(ang) * spd;
          col = i % 2 === 0 ? new THREE.Color('#ffd982') : new THREE.Color('#fff5d8');
          pLife = 2.8 + Math.random() * 1.0;
          pDrag = 0.972;
          pGrav = 0.72;
          pSize = 0.9 + Math.random() * 0.6;
          pCrackle = 1;
        }
      } else {
        // 3D Romantic Heart (supports Grand Double-Layer Heart on double-tap!)
        if (grandHeart) {
          const t = (i / count) * TAU;
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy =
            13 * Math.cos(t) -
            5 * Math.cos(2 * t) -
            2 * Math.cos(3 * t) -
            Math.cos(4 * t);
          if (i < count * 0.58) {
            // Outer radiant rose-pink layer
            const scale = 0.27 + Math.random() * 0.03;
            vx = hx * scale;
            vy = hy * scale;
            vz = (Math.random() - 0.5) * 1.05;
            col = i % 3 === 0 ? new THREE.Color('#ff8bb8') : new THREE.Color('#ff5e9c');
            pSize = 1.2 + Math.random() * 0.85;
          } else if (i < count * 0.88) {
            // Inner champagne-gold contour
            const scale = 0.165 + Math.random() * 0.025;
            vx = hx * scale;
            vy = hy * scale;
            vz = (Math.random() - 0.5) * 0.75;
            col = new THREE.Color('#ffe09a');
            pSize = 1.0 + Math.random() * 0.7;
          } else {
            // Sparkling romantic dust core
            const ang = Math.random() * TAU;
            const spd = 0.5 + Math.random() * 1.5;
            vx = Math.cos(ang) * spd;
            vy = Math.sin(ang) * spd;
            vz = (Math.random() - 0.5) * 1.1;
            col = new THREE.Color('#fff4d8');
            pSize = 0.85 + Math.random() * 0.65;
          }
          pLife = 1.85 + Math.random() * 0.75;
          pDrag = 0.96;
          pGrav = 0.85;
        } else {
          const t = (i / count) * TAU;
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy =
            13 * Math.cos(t) -
            5 * Math.cos(2 * t) -
            2 * Math.cos(3 * t) -
            Math.cos(4 * t);
          const scale = 0.21 + Math.random() * 0.03;
          vx = hx * scale;
          vy = hy * scale;
          vz = (Math.random() - 0.5) * 0.9;
          col = new THREE.Color('#ff70a6');
          pDrag = 0.955;
          pGrav = 1.15;
        }
      }

      spawnParticle(
        origin.x,
        origin.y,
        origin.z,
        vx,
        vy,
        vz,
        col,
        pSize,
        pLife,
        pDrag,
        pGrav,
        pCrackle
      );
    }
  }

  function launchFirework(targetPos, theme, opts = {}) {
    const safeTheme = resolveTheme(theme);
    if (opts.instant) {
      burst(targetPos, safeTheme, opts);
      return;
    }
    const startX = targetPos.x + (Math.random() - 0.5) * 1.6;
    const startZ = targetPos.z + (Math.random() - 0.5) * 1.2;
    const start = new THREE.Vector3(startX, 0.2, startZ);
    const duration = opts.duration || 0.65 + Math.random() * 0.25;
    rockets.push({
      pos: start.clone(),
      start,
      target: targetPos.clone(),
      elapsed: 0,
      duration,
      theme: safeTheme,
      opts,
    });
  }

  function instantBurst(targetPos, theme, opts = {}) {
    burst(targetPos, resolveTheme(theme), opts);
  }

  function launchHeartFirework(targetPos, theme, opts = {}) {
    const safeTheme = resolveTheme(theme);
    if (opts.instant) {
      burst(targetPos, safeTheme, { forcedType: 3, grandHeart: true });
      return;
    }
    launchFirework(targetPos, safeTheme, { forcedType: 3, grandHeart: true, duration: 0.48 });
  }

  function launchSlowWillow(targetPos, theme, opts = {}) {
    const safeTheme = resolveTheme(theme);
    launchFirework(targetPos, safeTheme, {
      forcedType: 5,
      golden: true,
      duration: opts.duration || 0.82,
      ...opts,
    });
  }

  function launchGrandDualHeart(targetPos, theme, opts = {}) {
    const safeTheme = resolveTheme(theme);
    launchFirework(targetPos, safeTheme, {
      forcedType: 6,
      duration: opts.duration || 0.62,
      ...opts,
    });
  }

  function clearScheduled() {
    scheduledSalvos.length = 0;
  }

  function launchFinaleSalvo(theme, isPortrait = false) {
    scheduledSalvos.length = 0;
    const sx = isPortrait ? 0.55 : 1.0;
    const cues = [
      { delay: 0.0, pos: new THREE.Vector3(-4.2 * sx, 6.8, -5.2), opts: { forcedType: 5, golden: true, duration: 0.82 } },
      { delay: 0.35, pos: new THREE.Vector3(4.2 * sx, 7.1, -5.2), opts: { forcedType: 5, golden: true, duration: 0.82 } },
      { delay: 1.05, pos: new THREE.Vector3(0.0, 8.2, -5.8), opts: { forcedType: 2, golden: true, duration: 0.85 } },
    ];
    cues.forEach((cue) => {
      scheduledSalvos.push({ ...cue, theme });
    });
  }

  let autoShow = true;
  let nextAutoTime = 1.8;

  return {
    launchFirework,
    instantBurst,
    launchHeartFirework,
    launchSlowWillow,
    launchGrandDualHeart,
    launchFinaleSalvo,
    clearScheduled,
    setAutoShow(enabled) {
      autoShow = enabled;
    },
    isAutoShow() {
      return autoShow;
    },
    update(dt, time, canAutoShow, theme, audioBands = null, chorusMix = 0, isFinale = false, isPortrait = false) {
      // Trigger queued finale celebratory fireworks
      for (let i = scheduledSalvos.length - 1; i >= 0; i--) {
        const salvo = scheduledSalvos[i];
        salvo.delay -= dt;
        if (salvo.delay <= 0) {
          launchFirework(salvo.pos, theme || salvo.theme, salvo.opts);
          scheduledSalvos.splice(i, 1);
        }
      }

      // Auto firework show behind the tree (dramatically elevated during Chorus, poetic slow willows in Finale)
      if (autoShow && canAutoShow) {
        nextAutoTime -= dt;
        const energy = audioBands ? audioBands.energy : 0;
        const bass = audioBands ? audioBands.bass : 0;
        const beat = audioBands ? audioBands.beat : 0;
        const isChorusNow = chorusMix > 0.35;
        const beatSnap = isFinale
          ? nextAutoTime <= 0
          : !audioBands || (nextAutoTime <= 0.65 && beat > (isChorusNow ? 0.34 : 0.42)) || nextAutoTime <= -0.5;
        if ((isFinale && beatSnap) || (!isFinale && nextAutoTime <= 0.65 && beatSnap)) {
          const isQuiet = !isChorusNow && audioBands && energy < 0.20 && bass < 0.26;
          const isEnergetic = isChorusNow || (audioBands && (bass > 0.38 || energy > 0.34));
          nextAutoTime = isFinale
            ? 3.4 + Math.random() * 1.6
            : isChorusNow
              ? 1.05 + Math.random() * 0.65
              : isQuiet
                ? 3.8 + Math.random() * 1.4
                : isEnergetic
                  ? 1.5 + Math.random() * 1.0
                  : 2.3 + Math.random() * 1.6;
          const sx = isPortrait ? 0.54 : 1.0;
          const side = Math.random() > 0.5 ? 1 : -1;
          const tx = side * (2.6 + Math.random() * 3.8) * sx;
          const ty = isFinale ? 6.0 + Math.random() * 2.4 : 5.4 + Math.random() * 3.6;
          const tz = -4.5 - Math.random() * 6.0;
          if (isFinale) {
            const pickWillow = Math.random() < 0.75;
            launchFirework(new THREE.Vector3(tx, ty, tz), theme, {
              forcedType: pickWillow ? 5 : 2,
              golden: true,
              duration: pickWillow ? 0.82 : 0.85,
            });
          } else {
            const roll = isChorusNow ? Math.random() : 1.0;
            if (roll < 0.24) {
              launchFirework(new THREE.Vector3(tx, ty, tz), theme, { forcedType: 4, golden: true });
            } else if (roll < 0.38) {
              launchHeartFirework(new THREE.Vector3(tx * 0.72, ty + 0.5, tz), theme);
            } else {
              launchFirework(new THREE.Vector3(tx, ty, tz), theme, { golden: isChorusNow && roll < 0.72 });
            }
          }
        }
      }

      // Update rising rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const rk = rockets[i];
        rk.elapsed += dt;
        const t = Math.min(1, rk.elapsed / rk.duration);
        const ease = 1 - Math.pow(1 - t, 2);
        rk.pos.lerpVectors(rk.start, rk.target, ease);
        rk.pos.x += Math.sin(t * 9.0) * 0.04;

        // Golden tail sparks
        const rkStarColor = (rk.theme && rk.theme.starColor) || FALLBACK_STAR_COLOR;
        for (let k = 0; k < 2; k++) {
          spawnParticle(
            rk.pos.x,
            rk.pos.y,
            rk.pos.z,
            (Math.random() - 0.5) * 0.45,
            -1.2 - Math.random() * 0.8,
            (Math.random() - 0.5) * 0.45,
            rkStarColor,
            0.95,
            0.38,
            0.94,
            1.4,
            0
          );
        }

        if (t >= 1) {
          burst(rk.target, rk.theme, rk.opts);
          rockets.splice(i, 1);
        }
      }

      // Update active burst/trail particles
      const dragPow = Math.max(0.01, dt * 60);
      for (let i = 0; i < MAX_PARTICLES; i++) {
        if (age[i] <= 0) continue;
        age[i] += dt;
        if (age[i] >= life[i]) {
          age[i] = 0;
          alphas[i] = 0;
          continue;
        }

        const dFactor = Math.pow(drag[i], dragPow);
        velX[i] *= dFactor;
        velY[i] = velY[i] * dFactor - grav[i] * dt;
        velZ[i] *= dFactor;

        positions[i * 3] += velX[i] * dt;
        positions[i * 3 + 1] += velY[i] * dt;
        positions[i * 3 + 2] += velZ[i] * dt;

        const norm = age[i] / life[i];
        let a = Math.pow(1 - norm, 1.35);
        if (crackle[i] > 0.5 && norm > 0.55) {
          a *= 0.4 + 0.6 * Math.abs(Math.sin((time + i) * 28.0));
        }
        alphas[i] = a;
      }

      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
    },
  };
}
