import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { AURORA_STYLES, THEMES, THEME_ORDER, TREE_CONFIG } from './common.js';
import { makeFir } from './fir.js';
import { createEnvironment } from './environment.js';
import { createDecorations } from './decorations.js';
import { createFireworks } from './fireworks.js';
import { createMusicBox } from './audio.js';
import { createPhotoGallery } from './gallery.js';
import {
  CHRISTMAS_LIST_CUES,
  CHRISTMAS_LIST_LYRICS,
  getActiveLyricIndex,
  getChorusState,
} from './lyrics.js';
import {
  MAX_PHOTO_SLOTS,
  clearUploadedPhotos,
  compressImageFile,
  getDemoPhotos,
  loadInitialPhotos,
  saveUploadedPhotos,
} from './photos-config.js';

// =========================================================
// 1. Three.js Renderer, Scene, Camera, Controls & Bloom
// =========================================================
const isMobile =
  window.innerWidth <= 900 ||
  /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

function getFraming() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w < h) {
    return {
      targetX: 0,
      targetY: 3.1,
      startZ: 14.5,
      endZ: 16.4,
      startY: 3.3,
      endY: 3.85,
    };
  }
  return {
    targetX: w <= 900 ? 0 : -0.65,
    targetY: 3.15,
    startZ: 10.6,
    endZ: 12.6,
    startY: 3.2,
    endY: 4.05,
  };
}

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !isMobile,
  powerPreference: 'high-performance',
});
const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.94;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#02050d', 0.010);

const initialFraming = getFraming();
const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  180
);
camera.position.set(0.4, initialFraming.startY, initialFraming.startZ);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.target.set(initialFraming.targetX, initialFraming.targetY, 0);
controls.minDistance = 4.8;
controls.maxDistance = 24;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minPolarAngle = 0.25;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.45;

// Subtle lighting for 3D metallic baubles & star topper
const ambientLight = new THREE.AmbientLight(0xb8d4ff, 0.42);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.25);
keyLight.position.set(6, 10, 8);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x56d8ff, 0.85);
rimLight.position.set(-7, 6, -6);
scene.add(rimLight);

const treeWarmLight = new THREE.PointLight(0xffcf70, 1.2, 12);
treeWarmLight.position.set(0, 3.2, 0);
scene.add(treeWarmLight);

// Post-processing UnrealBloom
const bloomScale = isMobile ? 0.5 : 1.0;
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(
    Math.max(1, Math.floor(window.innerWidth * bloomScale)),
    Math.max(1, Math.floor(window.innerHeight * bloomScale))
  ),
  0.42, // strength
  0.45, // radius
  0.80  // threshold
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// =========================================================
// 3. World, Tree, Decorations, Fireworks, Audio & Cursor Trail
// =========================================================
const environment = createEnvironment(scene, { isMobile, pixelRatio });
const fir = makeFir({
  ...TREE_CONFIG,
  needleDensity: isMobile ? 0.40 : TREE_CONFIG.needleDensity,
});
scene.add(fir.points);

const decorations = createDecorations(scene, fir, TREE_CONFIG);
const photoGallery = createPhotoGallery(scene, camera, { isMobile, pixelRatio });
const musicBox = createMusicBox();
const fireworks = createFireworks(scene, null, { isMobile });

// Invisible cone collider for click-on-tree Energy Wave interaction
const treeCollider = new THREE.Mesh(
  new THREE.ConeGeometry(TREE_CONFIG.radius * 1.04, TREE_CONFIG.height + 0.6, 16),
  new THREE.MeshBasicMaterial({ visible: false })
);
treeCollider.position.y = TREE_CONFIG.height * 0.5;
scene.add(treeCollider);

// Cursor Magic Stardust Trail (280 additive particles)
const TRAIL_COUNT = 280;
const trailPos = new Float32Array(TRAIL_COUNT * 3);
const trailAge = new Float32Array(TRAIL_COUNT);
const trailVel = new Float32Array(TRAIL_COUNT * 3);
let trailCursor = 0;

const trailGeo = new THREE.BufferGeometry();
const trailPosAttr = new THREE.BufferAttribute(trailPos, 3);
const trailAgeAttr = new THREE.BufferAttribute(trailAge, 1);
trailGeo.setAttribute('position', trailPosAttr);
trailGeo.setAttribute('aLife', trailAgeAttr);

const trailUniforms = {
  uPixelRatio: { value: pixelRatio },
  uColor: { value: new THREE.Color('#ffd980') },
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
      gl_PointSize = clamp(54.0 * aLife * uPixelRatio / max(1.0, -mv.z), 0.0, 20.0) * step(0.01, aLife);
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
      gl_FragColor = vec4(uColor * 1.4, glow * vLife * 0.85);
    }
  `,
});
const trailPoints = new THREE.Points(trailGeo, trailMat);
trailPoints.frustumCulled = false;
scene.add(trailPoints);

// =========================================================
// 4. State, Theme Lerping & 4-Act Cinematic Timeline
// =========================================================
const activeTheme = {
  needleDeep: THEMES.diamond.needleDeep.clone(),
  needleMid: THEMES.diamond.needleMid.clone(),
  needleBright: THEMES.diamond.needleBright.clone(),
  frost: THEMES.diamond.frost.clone(),
  bark: THEMES.diamond.bark.clone(),
  ribbonA: THEMES.diamond.ribbonA.clone(),
  ribbonB: THEMES.diamond.ribbonB.clone(),
  starColor: THEMES.diamond.starColor.clone(),
  groundRing: THEMES.diamond.groundRing.clone(),
  auroraA: THEMES.diamond.auroraA.clone(),
  auroraB: THEMES.diamond.auroraB.clone(),
  auroraC: THEMES.diamond.auroraC.clone(),
  fogColor: THEMES.diamond.fogColor.clone(),
  prismMode: 0,
};

const renderTheme = {
  needleDeep: THEMES.diamond.needleDeep.clone(),
  needleMid: THEMES.diamond.needleMid.clone(),
  needleBright: THEMES.diamond.needleBright.clone(),
  frost: THEMES.diamond.frost.clone(),
  bark: THEMES.diamond.bark.clone(),
  ribbonA: THEMES.diamond.ribbonA.clone(),
  ribbonB: THEMES.diamond.ribbonB.clone(),
  starColor: THEMES.diamond.starColor.clone(),
  groundRing: THEMES.diamond.groundRing.clone(),
  auroraA: THEMES.diamond.auroraA.clone(),
  auroraB: THEMES.diamond.auroraB.clone(),
  auroraC: THEMES.diamond.auroraC.clone(),
  fogColor: THEMES.diamond.fogColor.clone(),
  prismMode: 0,
};

function syncRenderTheme(heroAtmo) {
  renderTheme.needleDeep.copy(activeTheme.needleDeep);
  renderTheme.needleMid.copy(activeTheme.needleMid);
  renderTheme.needleBright.copy(activeTheme.needleBright);
  renderTheme.frost.copy(activeTheme.frost);
  renderTheme.bark.copy(activeTheme.bark);
  renderTheme.ribbonA.copy(activeTheme.ribbonA);
  renderTheme.ribbonB.copy(activeTheme.ribbonB);
  renderTheme.starColor.copy(activeTheme.starColor);
  renderTheme.groundRing.copy(activeTheme.groundRing);
  renderTheme.auroraA.copy(activeTheme.auroraA);
  renderTheme.auroraB.copy(activeTheme.auroraB);
  renderTheme.auroraC.copy(activeTheme.auroraC);
  renderTheme.fogColor.copy(activeTheme.fogColor);
  renderTheme.prismMode = activeTheme.prismMode;

  if (heroAtmo.focus > 0.005) {
    const tintK = heroAtmo.focus * 0.42;
    renderTheme.ribbonA.lerp(heroAtmo.colorA, tintK);
    renderTheme.auroraA.lerp(heroAtmo.colorA, tintK * 0.85);
    renderTheme.groundRing.lerp(heroAtmo.colorA, tintK * 0.75);
    renderTheme.starColor.lerp(heroAtmo.colorB, heroAtmo.focus * 0.25);
  }
}

const FINALE_THEME_CYCLE = ['frost', 'sakura', 'emerald', 'nebula', 'prism', 'diamond'];
let finaleThemeIdx = 0;
let finaleMix = 0;
let finaleElapsed = 0;
let userDraggedInFinale = false;
let colorSweepProgress = 2.0;

let targetThemeId = 'diamond';
let auroraStyleIdx = 0;
const auroraWeights = [1, 0, 0, 0, 0];
let introTime = 0;
let userInteractedCamera = false;
let scattered = false;
let scatterMix = 0;
let waveProgress = -1.0;
let ringWave = -1.0;

let autoShowcase = true;
let experienceStarted = false;
let finaleShownOnce = false;
let awaitingOutroModal = false;
let firstLyricScatterDone = false;
let userChoseTreeOnly = false;
let finaleTimerId = null;
let introPhase = 'intro'; // 'intro' | 'tree-showcase' | 'photo-show' | 'finale-tree'
let showcaseElapsed = 0;
let showcaseDuration = 5.0;
let colorStep1Done = false;
let colorStep2Done = false;
let autoThemeTimer = 0;
let autoAuroraTimer = 0;

function triggerWaveThemeSwitch(nextThemeId) {
  if (!THEMES[nextThemeId]) return;
  fir.uniforms.uPrevNeedleDeep.value.copy(activeTheme.needleDeep);
  fir.uniforms.uPrevNeedleMid.value.copy(activeTheme.needleMid);
  fir.uniforms.uPrevNeedleBright.value.copy(activeTheme.needleBright);
  fir.uniforms.uPrevFrost.value.copy(activeTheme.frost);
  colorSweepProgress = 0.0;
  waveProgress = -0.15;
  ringWave = 0.0;
  environment.spawnIceRipple(new THREE.Vector3(0, 0, 0));
  setTheme(nextThemeId, { silent: true });
  cycleAuroraStyle({ silent: true });
}

const snowModes = [
  { label: '微雪', value: 0.65, active: true },
  { label: '大雪', value: 1.0, active: true },
  { label: '关雪', value: 0.0, active: false },
];
let snowModeIdx = 0;

function setTheme(id, { silent = false } = {}) {
  if (!THEMES[id]) return;
  targetThemeId = id;
  document.querySelectorAll('.theme-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === id);
  });
  if (!silent) {
    autoThemeTimer = 0;
    musicBox.triggerChime('wave');
  }
}

function replayIntro() {
  if (finaleTimerId) {
    clearTimeout(finaleTimerId);
    finaleTimerId = null;
  }
  finaleShownOnce = false;
  awaitingOutroModal = false;
  firstLyricScatterDone = false;
  userChoseTreeOnly = false;
  finaleMix = 0;
  finaleElapsed = 0;
  userDraggedInFinale = false;
  colorSweepProgress = 2.0;
  finaleThemeIdx = 0;
  fireworks.clearScheduled();
  document.getElementById('finale-modal')?.classList.add('hidden');
  introTime = 0;
  introPhase = 'intro';
  showcaseElapsed = 0;
  firstLyricScatterDone = false;
  showcaseDuration = 5.0;
  colorStep1Done = false;
  colorStep2Done = false;
  scattered = false;
  scatterMix = 0;
  autoThemeTimer = 0;
  autoAuroraTimer = 0;
  userInteractedCamera = false;
  photoGallery.resetCycle();
  const pb = musicBox.getPlaybackInfo();
  if (pb && pb.trackType === 'audio') {
    musicBox.seek(0);
  }
  lastCueTime = -1;
  chorusMix = 0;
  lyricPulseMix = 0;
  preChargeMix = 0;
  chorusDropImpulse = 0;
  clearChorusCueTimers();
  if (camera.fov !== 45) {
    camera.fov = 45;
    camera.updateProjectionMatrix();
  }
  const f = getFraming();
  camera.position.set(0.4, f.startY, f.startZ);
  controls.target.set(f.targetX, f.targetY, 0);
  document.getElementById('btn-scatter')?.classList.remove('active');
  document.getElementById('greeting-overlay')?.classList.remove('visible');
}

function toggleScatter() {
  scattered = !scattered;
  introPhase = scattered ? 'photo-show' : 'tree-showcase';
  showcaseElapsed = 0;
  showcaseDuration = 7.5;
  colorStep1Done = true;
  colorStep2Done = true;
  if (scattered) {
    photoGallery.resetCycle();
  }
  document.getElementById('btn-scatter')?.classList.toggle('active', scattered);
  musicBox.triggerChime('scatter');
}

function triggerEnergyWave() {
  waveProgress = -0.15;
  ringWave = 0.0;
  musicBox.triggerChime('wave');
}

// =========================================================
// 5. Pointer, Gyroscope 3D Parallax & Easter-Egg Interactions
// =========================================================
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const dragPlane = new THREE.Plane();
const intersectPt = new THREE.Vector3();
let pointerDownPos = null;
let holdPauseTimer = null;
let isHoldingHero = false;
let singleTapTimer = null;
let lastTap = { x: 0, y: 0, time: 0 };

let parallaxEnabled = true;
let hasGyroData = false;
let gyroAttached = false;
let gyroBaseBeta = null;
let gyroBaseGamma = null;
let targetParallaxX = 0;
let targetParallaxY = 0;
let currentParallaxX = 0;
let currentParallaxY = 0;
const appliedParallax = new THREE.Vector3();
const parallaxRight = new THREE.Vector3();
const parallaxUp = new THREE.Vector3();

function handleDeviceOrientation(ev) {
  if (ev.beta === null || ev.gamma === null) return;
  hasGyroData = true;
  if (gyroBaseBeta === null || gyroBaseGamma === null) {
    gyroBaseBeta = ev.beta;
    gyroBaseGamma = ev.gamma;
  } else {
    gyroBaseBeta += (ev.beta - gyroBaseBeta) * 0.008;
    gyroBaseGamma += (ev.gamma - gyroBaseGamma) * 0.008;
  }
  const dx = THREE.MathUtils.clamp((ev.gamma - gyroBaseGamma) / 26, -1, 1);
  const dy = THREE.MathUtils.clamp((ev.beta - gyroBaseBeta) / 22, -1, 1);
  targetParallaxX = dx;
  targetParallaxY = -dy;
}

async function requestGyroPermission() {
  if (gyroAttached) return;
  if (typeof DeviceOrientationEvent === 'undefined') return;
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      const res = await DeviceOrientationEvent.requestPermission();
      if (res === 'granted') {
        gyroAttached = true;
        window.addEventListener('deviceorientation', handleDeviceOrientation);
      }
    } catch {
      // Ignore user denial gracefully; fallback remains active
    }
  } else {
    gyroAttached = true;
    window.addEventListener('deviceorientation', handleDeviceOrientation);
  }
}

controls.addEventListener('start', () => {
  userInteractedCamera = true;
  if (introPhase === 'finale-tree') userDraggedInFinale = true;
});

window.addEventListener('pointermove', (e) => {
  pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;

  if (!hasGyroData && !isMobile) {
    targetParallaxX = pointerNDC.x * 0.35;
    targetParallaxY = pointerNDC.y * 0.25;
  }

  if (pointerDownPos) {
    const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moveDist > 10) {
      if (holdPauseTimer) {
        clearTimeout(holdPauseTimer);
        holdPauseTimer = null;
      }
      if (isHoldingHero) {
        isHoldingHero = false;
        photoGallery.setHoldPause(false);
      }
    }
  }

  raycaster.setFromCamera(pointerNDC, camera);
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  dragPlane.setFromNormalAndCoplanarPoint(camDir, new THREE.Vector3(0, 3.0, 0));

  if (raycaster.ray.intersectPlane(dragPlane, intersectPt)) {
    for (let k = 0; k < 2; k++) {
      const idx = trailCursor;
      trailCursor = (trailCursor + 1) % TRAIL_COUNT;
      trailPos[idx * 3] = intersectPt.x + (Math.random() - 0.5) * 0.14;
      trailPos[idx * 3 + 1] = intersectPt.y + (Math.random() - 0.5) * 0.14;
      trailPos[idx * 3 + 2] = intersectPt.z + (Math.random() - 0.5) * 0.14;
      trailVel[idx * 3] = (Math.random() - 0.5) * 0.35;
      trailVel[idx * 3 + 1] = 0.18 + Math.random() * 0.35;
      trailVel[idx * 3 + 2] = (Math.random() - 0.5) * 0.35;
      trailAge[idx] = 1.0;
    }
  }
});

canvas.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY, time: performance.now() };
  if (scattered && experienceStarted) {
    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    if (photoGallery.hitTestHero(raycaster)) {
      if (holdPauseTimer) clearTimeout(holdPauseTimer);
      holdPauseTimer = setTimeout(() => {
        holdPauseTimer = null;
        isHoldingHero = true;
        photoGallery.setHoldPause(true);
      }, 180);
    }
  }
});

canvas.addEventListener('pointercancel', () => {
  if (holdPauseTimer) {
    clearTimeout(holdPauseTimer);
    holdPauseTimer = null;
  }
  if (isHoldingHero) {
    isHoldingHero = false;
    photoGallery.setHoldPause(false);
  }
  pointerDownPos = null;
});

function handleSingleTapRay(rayOrigin, rayDir) {
  raycaster.ray.origin.copy(rayOrigin);
  raycaster.ray.direction.copy(rayDir);

  if (!scattered) {
    const treeHits = raycaster.intersectObject(treeCollider, false);
    if (treeHits.length > 0) {
      triggerEnergyWave();
      return;
    }
  }

  const floorMesh = environment.getFloorMesh();
  if (floorMesh) {
    const floorHits = raycaster.intersectObject(floorMesh, false);
    if (
      floorHits.length > 0 &&
      floorHits[0].distance <= 26 &&
      floorHits[0].point.length() <= 24
    ) {
      environment.spawnIceRipple(floorHits[0].point);
      musicBox.triggerChime('ice');
      return;
    }
  }

  const target = rayOrigin.clone().addScaledVector(rayDir, 16);
  target.y = Math.max(3.6, Math.min(9.5, target.y));
  fireworks.launchFirework(target, activeTheme);
}

canvas.addEventListener('pointerup', (e) => {
  if (holdPauseTimer) {
    clearTimeout(holdPauseTimer);
    holdPauseTimer = null;
  }
  if (isHoldingHero) {
    isHoldingHero = false;
    photoGallery.setHoldPause(false);
    pointerDownPos = null;
    return;
  }
  if (!pointerDownPos) return;
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  pointerDownPos = null;
  if (dist > 8) return; // Ignore camera drag

  pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);

  // Priority 1: Immediate Photo Pause / Resume / Orb Summon
  if (scattered) {
    const photoAction = photoGallery.handleClick(raycaster);
    if (photoAction === 'paused') {
      musicBox.triggerChime('wave');
      return;
    }
    if (photoAction === 'resumed') {
      musicBox.triggerChime('burst');
      return;
    }
    if (photoAction === 'summoned') {
      musicBox.triggerChime('scatter');
      return;
    }
  }

  // Priority 2: Double-Tap Heart Firework vs Single-Tap (Tree Wave / Ice Ripple / Sky Firework)
  const now = performance.now();
  if (
    now - lastTap.time <= 280 &&
    Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) <= 38
  ) {
    if (singleTapTimer) {
      clearTimeout(singleTapTimer);
      singleTapTimer = null;
    }
    lastTap.time = 0;
    const target = raycaster.ray.origin
      .clone()
      .addScaledVector(raycaster.ray.direction, 15.5);
    target.y = Math.max(4.6, Math.min(9.2, target.y));
    fireworks.launchHeartFirework(target, activeTheme);
    return;
  }

  lastTap = { x: e.clientX, y: e.clientY, time: now };
  const snapOrigin = raycaster.ray.origin.clone();
  const snapDir = raycaster.ray.direction.clone();
  if (singleTapTimer) clearTimeout(singleTapTimer);
  singleTapTimer = setTimeout(() => {
    singleTapTimer = null;
    handleSingleTapRay(snapOrigin, snapDir);
  }, 215);
});

// =========================================================
// 6. UI Dock & Keyboard Wiring
// =========================================================
document.querySelectorAll('.theme-btn').forEach((btn) => {
  btn.addEventListener('click', () => setTheme(btn.dataset.theme));
});

document.getElementById('btn-scatter')?.addEventListener('click', toggleScatter);
document.getElementById('btn-replay')?.addEventListener('click', replayIntro);

const btnFirework = document.getElementById('btn-firework');
btnFirework?.addEventListener('click', () => {
  const next = !fireworks.isAutoShow();
  fireworks.setAutoShow(next);
  btnFirework.classList.toggle('active', next);
  // Launch an immediate celebratory burst when enabled or clicked
  fireworks.launchFirework(
    new THREE.Vector3((Math.random() - 0.5) * 7, 6.2 + Math.random() * 2.2, -5.5),
    activeTheme
  );
});

const btnAuto = document.getElementById('btn-auto');
function toggleAutoShowcase() {
  autoShowcase = !autoShowcase;
  btnAuto?.classList.toggle('active', autoShowcase);
}
btnAuto?.addEventListener('click', toggleAutoShowcase);

const btnMusic = document.getElementById('btn-music');
const bgmPanel = document.getElementById('bgm-panel');
const bgmTrackName = document.getElementById('bgm-track-name');
const bgmStatusPill = document.getElementById('bgm-status-pill');
const btnBgmPlay = document.getElementById('btn-bgm-play');
const bgmPlaylist = document.getElementById('bgm-playlist');
const bgmVolume = document.getElementById('bgm-volume');
const inputBgm = document.getElementById('input-bgm');

function renderBgmUI(st) {
  const activeTrack = st.tracks[st.currentIndex];
  if (bgmTrackName) bgmTrackName.textContent = activeTrack ? activeTrack.title : '无曲目';
  if (bgmStatusPill) {
    bgmStatusPill.textContent = st.playing ? '播放中' : '已暂停';
    bgmStatusPill.classList.toggle('playing', st.playing);
  }
  if (btnBgmPlay) btnBgmPlay.textContent = st.playing ? '⏸ 暂停' : '▶ 播放';
  btnMusic?.classList.toggle('active', st.playing);
  document.getElementById('btn-mini-music')?.classList.toggle('playing', st.playing);
  if (bgmVolume && Number(bgmVolume.value) !== st.volume) {
    bgmVolume.value = String(st.volume);
  }
  if (bgmPlaylist) {
    bgmPlaylist.innerHTML = '';
    st.tracks.forEach((tr, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `bgm-item${idx === st.currentIndex ? ' active' : ''}`;
      const nameSpan = document.createElement('span');
      nameSpan.textContent = `${idx + 1}. ${tr.title}`;
      const tagSpan = document.createElement('span');
      tagSpan.className = 'bgm-item-tag';
      tagSpan.textContent = tr.type === 'synth' ? '八音盒' : tr.isLocal ? '本地试听' : '内置BGM';
      btn.appendChild(nameSpan);
      btn.appendChild(tagSpan);
      btn.addEventListener('click', () => musicBox.selectTrack(idx, true));
      bgmPlaylist.appendChild(btn);
    });
  }
}

musicBox.onChange(renderBgmUI);

btnMusic?.addEventListener('click', async () => {
  const wasHidden = bgmPanel?.classList.toggle('hidden') === false;
  if (wasHidden && !musicBox.isPlaying()) {
    await musicBox.play();
  }
});

document.getElementById('btn-bgm-close')?.addEventListener('click', () => {
  bgmPanel?.classList.add('hidden');
});
btnBgmPlay?.addEventListener('click', () => musicBox.toggle());
document.getElementById('btn-bgm-prev')?.addEventListener('click', () => musicBox.prevTrack());
document.getElementById('btn-bgm-next')?.addEventListener('click', () => musicBox.nextTrack());
bgmVolume?.addEventListener('input', (e) => musicBox.setVolume(e.target.value));
inputBgm?.addEventListener('change', async (e) => {
  await musicBox.addLocalTracks(e.target.files);
  inputBgm.value = '';
});

const btnAurora = document.getElementById('btn-aurora');
function cycleAuroraStyle({ silent = false } = {}) {
  auroraStyleIdx = (auroraStyleIdx + 1) % AURORA_STYLES.length;
  const style = AURORA_STYLES[auroraStyleIdx];
  const label = btnAurora?.querySelector('.label');
  if (label) label.textContent = style.label;
  if (btnAurora) btnAurora.title = `${style.name} (A)`;
  if (!silent) {
    autoAuroraTimer = 0;
    musicBox.triggerChime('wave');
  }
}
btnAurora?.addEventListener('click', () => cycleAuroraStyle());

const btnSnow = document.getElementById('btn-snow');
btnSnow?.addEventListener('click', () => {
  snowModeIdx = (snowModeIdx + 1) % snowModes.length;
  const mode = snowModes[snowModeIdx];
  const label = btnSnow.querySelector('.label');
  if (label) label.textContent = mode.label;
  btnSnow.classList.toggle('active', mode.active);
});

const btnPure = document.getElementById('btn-pure');
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnMiniFullscreen = document.getElementById('btn-mini-fullscreen');
const visitorBar = document.getElementById('visitor-bar');
const btnVisitorToggle = document.getElementById('btn-visitor-toggle');
const btnMiniMenu = document.getElementById('btn-mini-menu');
const btnMiniMusic = document.getElementById('btn-mini-music');
const btnMiniLyrics = document.getElementById('btn-mini-lyrics');
const btnLyrics = document.getElementById('btn-lyrics');
const btnMiniLetter = document.getElementById('btn-mini-letter');
const btnLetter = document.getElementById('btn-letter');

let visitorAutoHideTimer = null;
function setVisitorCollapsed(collapsed) {
  if (!visitorBar) return;
  visitorBar.classList.toggle('collapsed', collapsed);
  btnVisitorToggle?.setAttribute('aria-expanded', String(!collapsed));
  if (visitorAutoHideTimer) {
    clearTimeout(visitorAutoHideTimer);
    visitorAutoHideTimer = null;
  }
  if (!collapsed) {
    visitorAutoHideTimer = setTimeout(() => {
      if (bgmPanel && !bgmPanel.classList.contains('hidden')) return;
      setVisitorCollapsed(true);
    }, 7000);
  }
}

btnVisitorToggle?.addEventListener('click', () => {
  const isCollapsed = visitorBar?.classList.contains('collapsed');
  setVisitorCollapsed(!isCollapsed);
});

visitorBar?.querySelector('.visitor-drawer')?.addEventListener('click', () => {
  if (!visitorBar.classList.contains('collapsed')) {
    setVisitorCollapsed(false);
  }
});

const lyricsOverlay = document.getElementById('lyrics-overlay');
const lyricsViewport = document.getElementById('lyrics-viewport');
const lyricsTrack = document.getElementById('lyrics-track');
const lyricLineEls = [];
let lyricsEnabled = true;
let lastLyricIndex = -1;
let lastLyricVisible = false;
let lastLyricPaused = false;
let lastLyricSupported = true;
let lastCueTime = -1;
let chorusMix = 0;
let lyricPulseMix = 0;
let preChargeMix = 0;
let chorusDropImpulse = 0;
const chorusCueTimers = [];
function clearChorusCueTimers() {
  while (chorusCueTimers.length) {
    clearTimeout(chorusCueTimers.pop());
  }
}

window.__christmasApp = {
  seekBgm: (s) => musicBox.seek(s),
  getPlayback: () => musicBox.getPlaybackInfo(),
  getDebugState: () => ({
    isMobile,
    introPhase,
    scattered,
    scatterMix: Number(scatterMix.toFixed(2)),
    finaleMix: Number(finaleMix.toFixed(2)),
    finaleElapsed: Number(finaleElapsed.toFixed(2)),
    targetThemeId,
    colorSweepProgress: Number(colorSweepProgress.toFixed(2)),
    photoCount: photoGallery.getCount(),
    gallery: photoGallery.getDebugState?.() || null,
  }),
};

if (lyricsTrack) {
  CHRISTMAS_LIST_LYRICS.forEach((line) => {
    const row = document.createElement('div');
    row.className = 'lyric-line';
    const enEl = document.createElement('div');
    enEl.className = 'lyric-en';
    enEl.textContent = line.en;
    const zhEl = document.createElement('div');
    zhEl.className = 'lyric-zh';
    zhEl.textContent = line.zh;
    row.appendChild(enEl);
    row.appendChild(zhEl);
    lyricsTrack.appendChild(row);
    lyricLineEls.push(row);
  });
}

function centerLyricLine(idx) {
  if (!lyricsTrack || !lyricsViewport) return;
  if (window.innerWidth <= 900) {
    if (lyricsTrack.style.transform) lyricsTrack.style.transform = '';
    return;
  }
  if (idx < 0 || idx >= lyricLineEls.length) return;
  const el = lyricLineEls[idx];
  const centerY = el.offsetTop + el.offsetHeight * 0.5;
  const offsetY = Math.round(lyricsViewport.clientHeight * 0.5 - centerY);
  lyricsTrack.style.transform = `translate3d(0, ${offsetY}px, 0)`;
}

function toggleLyrics() {
  lyricsEnabled = !lyricsEnabled;
  lyricsOverlay?.classList.toggle('user-hidden', !lyricsEnabled);
  btnLyrics?.classList.toggle('active', lyricsEnabled);
  btnMiniLyrics?.classList.toggle('active', lyricsEnabled);
}

btnLyrics?.addEventListener('click', toggleLyrics);
btnMiniLyrics?.addEventListener('click', toggleLyrics);

function updateLyricsUI(playbackArg = null, stArg = null) {
  if (!lyricsOverlay) return;
  const playback = playbackArg || musicBox.getPlaybackInfo();
  const st = stArg || getActiveLyricIndex(playback);
  const paused = st.visible && !playback.playing;

  if (st.supported !== lastLyricSupported) {
    lastLyricSupported = st.supported;
    btnLyrics?.classList.toggle('hidden', !st.supported);
    btnMiniLyrics?.classList.toggle('hidden', !st.supported);
  }

  if (st.visible !== lastLyricVisible) {
    lastLyricVisible = st.visible;
    lyricsOverlay.classList.toggle('visible', st.visible);
    if (st.visible && st.index >= 0) {
      centerLyricLine(st.index);
    }
  }

  if (paused !== lastLyricPaused) {
    lastLyricPaused = paused;
    lyricsOverlay.classList.toggle('paused', paused);
  }

  if (st.index !== lastLyricIndex) {
    lastLyricIndex = st.index;
    lyricLineEls.forEach((el, i) => {
      el.classList.toggle('active', i === st.index);
      el.classList.toggle('past', st.index >= 0 && i < st.index);
    });
    if (st.index >= 0) {
      centerLyricLine(st.index);
      const r = Math.round(renderTheme.ribbonA.r * 255);
      const g = Math.round(renderTheme.ribbonA.g * 255);
      const b = Math.round(renderTheme.ribbonA.b * 255);
      lyricsOverlay.style.setProperty('--lyric-glow', `rgba(${r}, ${g}, ${b}, 0.52)`);
    }
  }
}

function updateMusicalCues(playback) {
  if (!experienceStarted || !playback || !playback.playing || playback.trackType !== 'audio') return;
  const srcMatch = (playback.trackSrc || '').toLowerCase().includes('christmas-list');
  const titleMatch = /christmas\s+list/i.test(playback.trackTitle || '');
  if (!srcMatch && !titleMatch) return;

  const t = playback.currentTime || 0;
  if (t < 5.0) {
    lastCueTime = -1;
  }

  for (const cue of CHRISTMAS_LIST_CUES) {
    if (t >= cue.time && lastCueTime < cue.time) {
      lastCueTime = cue.time;
      if (cue.type === 'wave') {
        waveProgress = -0.15;
      } else if (cue.type === 'chorus-drop') {
        chorusDropImpulse = 1.0;
        waveProgress = -0.15;
        ringWave = 0.0;
        const curIdx = THEME_ORDER.indexOf(targetThemeId);
        setTheme(THEME_ORDER[(curIdx + 1) % THEME_ORDER.length], { silent: true });
        cycleAuroraStyle({ silent: true });
        fireworks.instantBurst(new THREE.Vector3(-5.6, 7.0, -6.2), activeTheme, { forcedType: 4, golden: true });
        fireworks.instantBurst(new THREE.Vector3(5.6, 7.0, -6.2), activeTheme, { forcedType: 4, golden: true });
        fireworks.launchHeartFirework(new THREE.Vector3(0.0, 8.5, -5.0), activeTheme, { instant: true });
        chorusCueTimers.push(
          setTimeout(() => {
            if (experienceStarted && introPhase === 'photo-show') {
              fireworks.launchFirework(new THREE.Vector3(-3.2, 8.4, -5.8), activeTheme, { forcedType: 1, golden: true });
              fireworks.launchFirework(new THREE.Vector3(3.2, 8.4, -5.8), activeTheme, { forcedType: 1, golden: true });
            }
          }, 240)
        );
        chorusCueTimers.push(
          setTimeout(() => {
            if (experienceStarted && introPhase === 'photo-show') {
              fireworks.launchFirework(new THREE.Vector3(0.0, 9.6, -6.6), activeTheme, { forcedType: 4, golden: true });
            }
          }, 540)
        );
      } else if (cue.type === 'bridge-lift') {
        chorusDropImpulse = 0.85;
        waveProgress = -0.15;
        ringWave = 0.0;
        cycleAuroraStyle({ silent: true });
        fireworks.instantBurst(new THREE.Vector3(-4.8, 6.6, -5.8), activeTheme, { forcedType: 4, golden: true });
        fireworks.instantBurst(new THREE.Vector3(4.8, 6.6, -5.8), activeTheme, { forcedType: 4, golden: true });
        fireworks.launchFirework(new THREE.Vector3(0.0, 8.4, -6.2), activeTheme, { forcedType: 1, golden: true });
      } else if (cue.type === 'bridge-climax') {
        chorusDropImpulse = 1.0;
        waveProgress = -0.15;
        ringWave = 0.0;
        cycleAuroraStyle({ silent: true });
        fireworks.instantBurst(new THREE.Vector3(-4.8, 7.2, -5.6), activeTheme, { forcedType: 4, golden: true });
        fireworks.instantBurst(new THREE.Vector3(4.8, 7.2, -5.6), activeTheme, { forcedType: 4, golden: true });
        fireworks.launchHeartFirework(new THREE.Vector3(-2.8, 8.0, -4.8), activeTheme, { instant: true });
        fireworks.launchHeartFirework(new THREE.Vector3(2.8, 8.0, -4.8), activeTheme, { instant: true });
        chorusCueTimers.push(
          setTimeout(() => {
            if (experienceStarted && introPhase === 'photo-show') {
              fireworks.launchFirework(new THREE.Vector3(-3.6, 8.8, -6.0), activeTheme, { forcedType: 1, golden: true });
              fireworks.launchFirework(new THREE.Vector3(3.6, 8.8, -6.0), activeTheme, { forcedType: 1, golden: true });
            }
          }, 280)
        );
      } else if (cue.type === 'heart') {
        waveProgress = -0.15;
        fireworks.launchHeartFirework(new THREE.Vector3(0.0, 7.3, -4.6), activeTheme);
      } else if (cue.type === 'outro-calm') {
        ringWave = 0.0;
        waveProgress = -0.15;
      } else if (
        cue.type === 'outro-swirl' ||
        cue.type === 'outro-wave-gold' ||
        cue.type === 'outro-willow-pair' ||
        cue.type === 'outro-prism' ||
        cue.type === 'outro-climax'
      ) {
        if (introPhase === 'finale-tree') {
          const sx = camera.aspect < 1.0 ? 0.56 : 1.0;
          if (cue.type === 'outro-swirl') {
            triggerWaveThemeSwitch('sakura');
            fireworks.launchFirework(new THREE.Vector3(0.0, 7.6, -5.6), activeTheme, {
              forcedType: 2,
              golden: true,
              duration: 0.85,
            });
            fireworks.launchSlowWillow(new THREE.Vector3(-3.8 * sx, 6.8, -5.4), activeTheme);
          } else if (cue.type === 'outro-wave-gold') {
            triggerWaveThemeSwitch('emerald');
            fireworks.launchSlowWillow(new THREE.Vector3(3.8 * sx, 7.0, -5.4), activeTheme);
          } else if (cue.type === 'outro-willow-pair') {
            triggerWaveThemeSwitch('nebula');
            fireworks.launchSlowWillow(new THREE.Vector3(-4.4 * sx, 7.3, -5.5), activeTheme);
            chorusCueTimers.push(
              setTimeout(() => {
                if (experienceStarted && introPhase === 'finale-tree') {
                  fireworks.launchSlowWillow(new THREE.Vector3(4.4 * sx, 7.3, -5.5), activeTheme);
                }
              }, 260)
            );
          } else if (cue.type === 'outro-prism') {
            triggerWaveThemeSwitch('prism');
            fireworks.launchSlowWillow(new THREE.Vector3(0.0, 8.2, -5.8), activeTheme);
          } else if (cue.type === 'outro-climax') {
            triggerWaveThemeSwitch('emerald');
            fireworks.launchGrandDualHeart(new THREE.Vector3(0.0, 8.2, -4.8), activeTheme);
            chorusCueTimers.push(
              setTimeout(() => {
                if (experienceStarted && introPhase === 'finale-tree') {
                  fireworks.launchSlowWillow(new THREE.Vector3(-3.9 * sx, 6.8, -5.4), activeTheme);
                  fireworks.launchSlowWillow(new THREE.Vector3(3.9 * sx, 6.8, -5.4), activeTheme);
                }
              }, 380)
            );
          }
        }
      }
      break;
    }
  }
}

function togglePureMode() {
  const isPure = document.body.classList.toggle('pure-mode');
  if (isPure) {
    bgmPanel?.classList.add('hidden');
    scheduleCursorIdleHide();
  } else {
    clearCursorIdle();
  }
}
btnPure?.addEventListener('click', togglePureMode);
btnMiniMenu?.addEventListener('click', togglePureMode);
btnMiniMusic?.addEventListener('click', () => musicBox.toggle());

// OS-level Fullscreen Cinema Immersion & Idle Cursor Auto-Hide
function isFullscreenSupported() {
  const el = document.documentElement;
  return Boolean(
    document.fullscreenEnabled ||
      document.webkitFullscreenEnabled ||
      el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.msRequestFullscreen
  );
}

function isInFullscreen() {
  return Boolean(
    document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
  );
}

function enterImmersiveFullscreen() {
  if (!isFullscreenSupported() || isInFullscreen()) return;
  const el = document.documentElement;
  try {
    if (el.requestFullscreen) {
      const p = el.requestFullscreen({ navigationUI: 'hide' });
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else if (el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
    } else if (el.msRequestFullscreen) {
      el.msRequestFullscreen();
    }
  } catch {
    // Ignore browser rejection if user gesture is missing
  }
}

function exitImmersiveFullscreen() {
  if (!isInFullscreen()) return;
  try {
    if (document.exitFullscreen) {
      const p = document.exitFullscreen();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    } else if (document.msExitFullscreen) {
      document.msExitFullscreen();
    }
  } catch {
    // Ignore
  }
}

function toggleFullscreen() {
  if (isInFullscreen()) {
    exitImmersiveFullscreen();
  } else {
    enterImmersiveFullscreen();
  }
}

let cursorIdleTimer = null;
function isAnyPanelOpen() {
  return (
    (modal && !modal.classList.contains('hidden')) ||
    (photosModal && !photosModal.classList.contains('hidden')) ||
    (finaleModal && !finaleModal.classList.contains('hidden')) ||
    (bgmPanel && !bgmPanel.classList.contains('hidden'))
  );
}

function clearCursorIdle() {
  document.body.classList.remove('cursor-idle');
  if (cursorIdleTimer) {
    clearTimeout(cursorIdleTimer);
    cursorIdleTimer = null;
  }
}

function scheduleCursorIdleHide() {
  clearCursorIdle();
  if (!isInFullscreen() || !document.body.classList.contains('pure-mode')) return;
  cursorIdleTimer = setTimeout(() => {
    cursorIdleTimer = null;
    if (
      isInFullscreen() &&
      document.body.classList.contains('pure-mode') &&
      !isAnyPanelOpen()
    ) {
      document.body.classList.add('cursor-idle');
    }
  }, 2800);
}

function syncFullscreenUI() {
  const fs = isInFullscreen();
  document.body.classList.toggle('is-fullscreen', fs);
  btnFullscreen?.classList.toggle('active', fs);
  btnMiniFullscreen?.classList.toggle('active', fs);
  const labelText = fs ? '退出全屏' : '全屏';
  const dockLabel = btnFullscreen?.querySelector('.label');
  const miniLabel = btnMiniFullscreen?.querySelector('.visitor-label');
  if (dockLabel) dockLabel.textContent = labelText;
  if (miniLabel) miniLabel.textContent = labelText;
  if (fs) {
    scheduleCursorIdleHide();
  } else {
    clearCursorIdle();
  }
}

if (!isFullscreenSupported()) {
  if (btnFullscreen) btnFullscreen.style.display = 'none';
  if (btnMiniFullscreen) btnMiniFullscreen.style.display = 'none';
} else {
  btnFullscreen?.addEventListener('click', toggleFullscreen);
  btnMiniFullscreen?.addEventListener('click', toggleFullscreen);
}

['pointermove', 'pointerdown', 'keydown'].forEach((evName) => {
  window.addEventListener(
    evName,
    () => {
      if (isInFullscreen()) {
        scheduleCursorIdleHide();
      } else if (document.body.classList.contains('cursor-idle')) {
        clearCursorIdle();
      }
    },
    { passive: true }
  );
});

// Personalization (Greeting + Opening Envelope + Finale Christmas Letter)
const GIFT_STORAGE_KEY = 'christmas-tree-gift-v1';
const DEFAULT_GIFT = {
  recipient: '致 特别的你',
  title: 'Merry Christmas',
  subtitle: '圣诞快乐 · 2026',
  letter:
    '这一年所有的星光与风雪，我都替你收集在这棵圣诞树里。\n愿你往后的每个冬夜都有温柔灯光，有爱的人在身旁，所盼皆如愿，岁岁常欢愉。',
};

function loadGiftPersonalization() {
  try {
    const raw = localStorage.getItem(GIFT_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_GIFT, ...JSON.parse(raw) };
    }
  } catch {
    // Ignore storage parse error
  }
  return { ...DEFAULT_GIFT };
}

function saveGiftPersonalization(data) {
  try {
    localStorage.setItem(GIFT_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota error
  }
}

let giftData = loadGiftPersonalization();

const modal = document.getElementById('greeting-modal');
const inputRecipient = document.getElementById('input-recipient');
const inputTitle = document.getElementById('input-title');
const inputSubtitle = document.getElementById('input-subtitle');
const inputLetter = document.getElementById('input-letter');
const greetingTitle = document.getElementById('greeting-title');
const greetingSubtitle = document.getElementById('greeting-subtitle');
const introRecipientEl = document.getElementById('intro-recipient');
const introHeadlineEl = document.getElementById('intro-headline');

const finaleModal = document.getElementById('finale-modal');
const finaleRecipientEl = document.getElementById('finale-recipient');
const finaleBodyEl = document.getElementById('finale-body');
const finaleSignatureEl = document.getElementById('finale-signature');

function applyGiftPersonalization(data) {
  const r = data.recipient || DEFAULT_GIFT.recipient;
  const t = data.title || DEFAULT_GIFT.title;
  const s = data.subtitle || DEFAULT_GIFT.subtitle;
  const l = data.letter || DEFAULT_GIFT.letter;

  if (introRecipientEl) introRecipientEl.textContent = r;
  if (introHeadlineEl) introHeadlineEl.textContent = t;
  if (greetingTitle) greetingTitle.textContent = t;
  if (greetingSubtitle) greetingSubtitle.textContent = s;
  if (finaleRecipientEl) finaleRecipientEl.textContent = `${r}：`;
  if (finaleBodyEl) finaleBodyEl.textContent = l;
  if (finaleSignatureEl) finaleSignatureEl.textContent = `—— ${s}`;
}

applyGiftPersonalization(giftData);

function openFinaleModal() {
  finaleModal?.classList.remove('hidden');
  btnMiniLetter?.classList.add('unlocked');
}

btnMiniLetter?.addEventListener('click', openFinaleModal);
btnLetter?.addEventListener('click', openFinaleModal);

document.getElementById('btn-finale-close')?.addEventListener('click', () => {
  finaleModal?.classList.add('hidden');
});
finaleModal?.addEventListener('click', (e) => {
  if (e.target === finaleModal) {
    finaleModal.classList.add('hidden');
  }
});

document.getElementById('btn-finale-rewatch')?.addEventListener('click', () => {
  finaleModal?.classList.add('hidden');
  awaitingOutroModal = false;
  userChoseTreeOnly = false;
  finaleMix = 0;
  finaleElapsed = 0;
  userDraggedInFinale = false;
  colorSweepProgress = 2.0;
  fireworks.clearScheduled();
  if (introTime < 7.6) introTime = 7.6;
  const pb = musicBox.getPlaybackInfo();
  if (pb && pb.trackType === 'audio' && pb.currentTime > 155) {
    lastCueTime = -1;
    chorusMix = 0;
    preChargeMix = 0;
    chorusDropImpulse = 0;
    clearChorusCueTimers();
    musicBox.seek(10.0);
  }
  introPhase = 'photo-show';
  if (!scattered) {
    toggleScatter();
  } else {
    photoGallery.resetCycle();
  }
});

document.getElementById('btn-finale-tree')?.addEventListener('click', () => {
  finaleModal?.classList.add('hidden');
  userChoseTreeOnly = true;
  scattered = false;
  introPhase = 'finale-tree';
  document.getElementById('btn-scatter')?.classList.remove('active');
});

document.getElementById('btn-edit-greeting')?.addEventListener('click', () => {
  if (inputRecipient) inputRecipient.value = giftData.recipient;
  if (inputTitle) inputTitle.value = giftData.title;
  if (inputSubtitle) inputSubtitle.value = giftData.subtitle;
  if (inputLetter) inputLetter.value = giftData.letter;
  modal?.classList.remove('hidden');
  inputTitle?.focus();
});
document.getElementById('btn-modal-cancel')?.addEventListener('click', () => {
  modal?.classList.add('hidden');
});
document.getElementById('btn-modal-save')?.addEventListener('click', () => {
  giftData = {
    recipient: inputRecipient?.value.trim() || DEFAULT_GIFT.recipient,
    title: inputTitle?.value.trim() || DEFAULT_GIFT.title,
    subtitle: inputSubtitle?.value.trim() || DEFAULT_GIFT.subtitle,
    letter: inputLetter?.value.trim() || DEFAULT_GIFT.letter,
  };
  saveGiftPersonalization(giftData);
  applyGiftPersonalization(giftData);
  modal?.classList.add('hidden');
});

// Opening Wax-Seal Envelope Curtain Unseal Logic
const introCurtain = document.getElementById('intro-curtain');
const btnUnsealGift = document.getElementById('btn-unseal-gift');
const hintToast = document.getElementById('hint-toast');

const btnParallax = document.getElementById('btn-parallax');
function toggleParallax() {
  parallaxEnabled = !parallaxEnabled;
  btnParallax?.classList.toggle('active', parallaxEnabled);
  if (parallaxEnabled) {
    gyroBaseBeta = null;
    gyroBaseGamma = null;
    requestGyroPermission();
  }
}
btnParallax?.addEventListener('click', toggleParallax);

btnUnsealGift?.addEventListener('click', unsealGiftExperience);
introCurtain?.addEventListener('click', unsealGiftExperience);

function unsealGiftExperience() {
  if (experienceStarted) return;
  experienceStarted = true;
  document.body.classList.add('experience-started');

  introTime = 0;
  introPhase = 'intro';
  showcaseElapsed = 0;
  firstLyricScatterDone = false;

  musicBox.play();
  enterImmersiveFullscreen();
  musicBox.triggerChime('scatter');
  requestGyroPermission();

  if (visitorAutoHideTimer) {
    clearTimeout(visitorAutoHideTimer);
    visitorAutoHideTimer = null;
  }
  setVisitorCollapsed(true);

  if (introCurtain) {
    introCurtain.classList.add('unsealing');
    setTimeout(() => {
      introCurtain.classList.add('hidden');
    }, 850);
  }

  setTimeout(() => hintToast?.classList.add('visible'), 1400);
  setTimeout(() => hintToast?.classList.remove('visible'), 5200);
}

// Starburst Photo Gallery Manager Modal (30 slots)
const photosModal = document.getElementById('photos-modal');
const photosGrid = document.getElementById('photos-grid');
const photosSlotBadge = document.getElementById('photos-slot-badge');
const btnPhotos = document.getElementById('btn-photos');
const inputPhotos = document.getElementById('input-photos');
const photoCaptionEditor = document.getElementById('photo-caption-editor');
const photoEditLabel = document.getElementById('photo-edit-label');
const photoEditSaved = document.getElementById('photo-edit-saved');
const inputPhotoDate = document.getElementById('input-photo-date');
const inputPhotoCaption = document.getElementById('input-photo-caption');
const btnPhotoCaptionSave = document.getElementById('btn-photo-caption-save');
let currentPhotos = [];
let selectedPhotoIdx = -1;

function selectPhotoForEdit(idx) {
  selectedPhotoIdx = idx;
  if (idx < 0 || idx >= currentPhotos.length) {
    photoCaptionEditor?.classList.add('hidden');
    return;
  }
  const item = currentPhotos[idx];
  photoCaptionEditor?.classList.remove('hidden');
  if (photoEditLabel) {
    photoEditLabel.textContent = `正在编辑第 ${String(idx + 1).padStart(2, '0')} 张 · ${item.title || '照片'}`;
  }
  if (inputPhotoDate) inputPhotoDate.value = item.date || '';
  if (inputPhotoCaption) inputPhotoCaption.value = item.caption || item.title || '';
  photoEditSaved?.classList.remove('show');
  photosGrid?.querySelectorAll('.photo-thumb').forEach((el, i) => {
    el.classList.toggle('selected', i === idx);
  });
}

function renderPhotosUI() {
  const count = currentPhotos.length;
  const btnLabel = btnPhotos?.querySelector('.label');
  if (btnLabel) btnLabel.textContent = `照片(${count}/${MAX_PHOTO_SLOTS})`;
  if (photosSlotBadge) {
    photosSlotBadge.textContent = `已预留 ${MAX_PHOTO_SLOTS} 位 · 当前 ${count} / ${MAX_PHOTO_SLOTS}`;
  }
  if (!photosGrid) return;
  photosGrid.innerHTML = '';
  if (selectedPhotoIdx >= count) selectedPhotoIdx = count > 0 ? 0 : -1;
  currentPhotos.forEach((item, idx) => {
    const cell = document.createElement('div');
    cell.className = `photo-thumb${idx === selectedPhotoIdx ? ' selected' : ''}`;
    cell.addEventListener('click', () => selectPhotoForEdit(idx));
    if (item.src) {
      const img = document.createElement('img');
      img.src = item.src;
      img.alt = item.title || `照片 ${idx + 1}`;
      cell.appendChild(img);
    } else {
      const demo = document.createElement('div');
      demo.className = 'photo-thumb-demo';
      const [c0, c1] = item.palette || ['#12274a', '#356bb3'];
      demo.style.background = `linear-gradient(135deg, ${c0}, ${c1})`;
      demo.textContent = item.title || `示例 ${idx + 1}`;
      cell.appendChild(demo);
    }
    const badge = document.createElement('span');
    badge.className = 'photo-thumb-idx';
    badge.textContent = String(idx + 1).padStart(2, '0');
    cell.appendChild(badge);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'photo-del-btn';
    del.title = '移除';
    del.textContent = '×';
    del.addEventListener('click', async (ev) => {
      ev.stopPropagation();
      currentPhotos.splice(idx, 1);
      if (currentPhotos.length === 0) {
        await clearUploadedPhotos();
        const { items } = await loadInitialPhotos();
        currentPhotos = items;
      } else if (currentPhotos.some((p) => !p.isDemo)) {
        await saveUploadedPhotos(currentPhotos);
      }
      await photoGallery.setPhotos(currentPhotos);
      renderPhotosUI();
    });
    cell.appendChild(del);
    photosGrid.appendChild(cell);
  });
  if (selectedPhotoIdx >= 0) {
    selectPhotoForEdit(selectedPhotoIdx);
  } else {
    photoCaptionEditor?.classList.add('hidden');
  }
}

btnPhotoCaptionSave?.addEventListener('click', async () => {
  if (selectedPhotoIdx < 0 || selectedPhotoIdx >= currentPhotos.length) return;
  const item = currentPhotos[selectedPhotoIdx];
  item.date = inputPhotoDate?.value.trim() || '';
  item.caption = inputPhotoCaption?.value.trim() || item.title || '';
  if (currentPhotos.some((p) => !p.isDemo)) {
    await saveUploadedPhotos(currentPhotos);
  }
  await photoGallery.setPhotos(currentPhotos);
  if (photoEditSaved) {
    photoEditSaved.classList.add('show');
    setTimeout(() => photoEditSaved.classList.remove('show'), 1800);
  }
});

(async function initPhotos() {
  const { items } = await loadInitialPhotos();
  currentPhotos = items;
  await photoGallery.setPhotos(currentPhotos);
  renderPhotosUI();
})();

btnPhotos?.addEventListener('click', () => {
  renderPhotosUI();
  photosModal?.classList.remove('hidden');
});

document.getElementById('btn-photos-close')?.addEventListener('click', () => {
  photosModal?.classList.add('hidden');
});

document.getElementById('btn-photos-reset')?.addEventListener('click', async () => {
  await clearUploadedPhotos();
  const { items } = await loadInitialPhotos();
  currentPhotos = items;
  await photoGallery.setPhotos(currentPhotos);
  renderPhotosUI();
});

document.getElementById('btn-photos-play')?.addEventListener('click', () => {
  photosModal?.classList.add('hidden');
  if (introTime < 7.6) introTime = 7.6;
  if (!scattered) {
    toggleScatter();
  } else {
    photoGallery.resetCycle();
  }
});

inputPhotos?.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []);
  inputPhotos.value = '';
  if (files.length === 0) return;

  const existingReal = currentPhotos.filter((p) => !p.isDemo);
  const remaining = MAX_PHOTO_SLOTS - existingReal.length;
  const toProcess = files.slice(0, Math.max(0, remaining));
  if (toProcess.length === 0) return;

  const compressed = await Promise.all(toProcess.map((f) => compressImageFile(f, 1280)));
  currentPhotos = [...existingReal, ...compressed].slice(0, MAX_PHOTO_SLOTS);
  await saveUploadedPhotos(currentPhotos);
  await photoGallery.setPhotos(currentPhotos);
  renderPhotosUI();
});

window.addEventListener('keydown', (e) => {
  if (!experienceStarted) {
    if (e.key === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      unsealGiftExperience();
    }
    return;
  }
  if (finaleModal && !finaleModal.classList.contains('hidden')) {
    if (e.key === 'Escape') finaleModal.classList.add('hidden');
    return;
  }
  if (modal && !modal.classList.contains('hidden')) {
    if (e.key === 'Escape') modal.classList.add('hidden');
    return;
  }
  if (photosModal && !photosModal.classList.contains('hidden')) {
    if (e.key === 'Escape') photosModal.classList.add('hidden');
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    toggleScatter();
  } else if (e.key >= '1' && e.key <= '6') {
    setTheme(THEME_ORDER[Number(e.key) - 1]);
  } else if (e.key === 'r' || e.key === 'R') {
    replayIntro();
  } else if (e.key === 'f' || e.key === 'F') {
    btnFirework?.click();
  } else if (e.key === 'm' || e.key === 'M') {
    musicBox.toggle();
  } else if (e.key === 'a' || e.key === 'A') {
    cycleAuroraStyle();
  } else if (e.key === 'p' || e.key === 'P') {
    toggleAutoShowcase();
  } else if (e.key === 's' || e.key === 'S') {
    btnSnow?.click();
  } else if (e.key === 'g' || e.key === 'G') {
    toggleParallax();
  } else if (e.key === 'h' || e.key === 'H') {
    togglePureMode();
  } else if (e.key === 'v' || e.key === 'V') {
    toggleFullscreen();
  } else if (e.key === 'l' || e.key === 'L') {
    toggleLyrics();
  }
});

// Resize & Fullscreen viewport handling
function handleViewportResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(
    Math.max(1, Math.floor(w * bloomScale)),
    Math.max(1, Math.floor(h * bloomScale))
  );
  if (!userInteractedCamera) {
    const f = getFraming();
    controls.target.set(f.targetX, f.targetY, 0);
  }
  centerLyricLine(lastLyricIndex);
}

window.addEventListener('resize', handleViewportResize);
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
});
canvas.addEventListener('webglcontextrestored', () => {
  handleViewportResize();
});
['fullscreenchange', 'webkitfullscreenchange'].forEach((evName) => {
  document.addEventListener(evName, () => {
    syncFullscreenUI();
    handleViewportResize();
    requestAnimationFrame(handleViewportResize);
  });
});

// =========================================================
// 7. Main Animation Loop
// =========================================================
const clock = new THREE.Clock();
const greetingEl = document.getElementById('greeting-overlay');
const photoCaptionEl = document.getElementById('photo-caption');
const photoCaptionIndexEl = document.getElementById('photo-caption-index');
const photoCaptionDateEl = document.getElementById('photo-caption-date');
const photoCaptionPauseEl = document.getElementById('photo-caption-pause');
const photoCaptionTextEl = document.getElementById('photo-caption-text');
let lastCaptionSig = '';
let lastCaptionTop = '';

function lerpActiveTheme(dt) {
  const target = THEMES[targetThemeId];
  const sweepActive = colorSweepProgress < 1.4;
  const k = Math.min(1, dt * (sweepActive ? 8.5 : 3.6));
  activeTheme.needleDeep.lerp(target.needleDeep, k);
  activeTheme.needleMid.lerp(target.needleMid, k);
  activeTheme.needleBright.lerp(target.needleBright, k);
  activeTheme.frost.lerp(target.frost, k);
  activeTheme.bark.lerp(target.bark, k);
  activeTheme.ribbonA.lerp(target.ribbonA, k);
  activeTheme.ribbonB.lerp(target.ribbonB, k);
  activeTheme.starColor.lerp(target.starColor, k);
  activeTheme.groundRing.lerp(target.groundRing, k);
  activeTheme.auroraA.lerp(target.auroraA, k);
  activeTheme.auroraB.lerp(target.auroraB, k);
  activeTheme.auroraC.lerp(target.auroraC, k);
  activeTheme.fogColor.lerp(target.fogColor, k);
  activeTheme.prismMode += (target.prismMode - activeTheme.prismMode) * k;
  scene.fog.color.copy(activeTheme.fogColor);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;
  camera.position.sub(appliedParallax);
  if (experienceStarted) {
    introTime += dt;
  } else {
    introTime = 0;
  }

  lerpActiveTheme(dt);
  for (let i = 0; i < auroraWeights.length; i++) {
    const tgt = i === auroraStyleIdx ? 1 : 0;
    auroraWeights[i] += (tgt - auroraWeights[i]) * Math.min(1, dt * 2.4);
  }
  const audioBands = musicBox.getAudioBands(dt);
  const audioEnergy = audioBands.energy;
  const playback = musicBox.getPlaybackInfo();
  const lyricState = getActiveLyricIndex(playback);
  const chorusState = getChorusState(playback);
  chorusMix += (chorusState.targetIntensity - chorusMix) * Math.min(1, dt * 2.4);
  preChargeMix += ((chorusState.preCharge || 0) - preChargeMix) * Math.min(1, dt * 6.5);
  chorusDropImpulse = Math.max(0, chorusDropImpulse - dt * 0.44);
  const rawLyricBeat = lyricState.visible && playback.playing ? (lyricState.lyricBeat || 0) : 0;
  lyricPulseMix += (rawLyricBeat - lyricPulseMix) * Math.min(1, dt * 12.0);

  const targetFov = 45 + Math.sin(chorusDropImpulse * Math.PI) * 5.0 - preChargeMix * 2.4;
  if (Math.abs(camera.fov - targetFov) > 0.01) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 7.5);
    camera.updateProjectionMatrix();
  }
  const heroAtmo = photoGallery.getHeroAtmosphere();
  syncRenderTheme(heroAtmo);
  scene.fog.color.copy(renderTheme.fogColor);

  // 4-Act Cinematic Progression (0s -> 9.2s)
  // Act 1 (0.15 - 2.6s): Silver star sweeps down from sky, skims diagonally across dark ice
  // Act 2 (2.1 - 6.5s): Star spirals upward around growing fir tree until crowning apex at 6.2s
  // Act 3 (3.8 - 8.2s): Laser spiral light-ribbon wraps upward, ground rings bloom, ornaments pop in
  // Act 4 (6.6s+): Greeting fades in, fireworks show begins
  const starU = THREE.MathUtils.smoothstep(introTime, 0.15, 6.2);
  const trailOpacity = 1.0 - THREE.MathUtils.smoothstep(introTime, 6.2, 7.6);
  const crownFlash = Math.exp(-Math.pow((introTime - 6.25) / 0.45, 2));
  const treeProgress = THREE.MathUtils.smoothstep(introTime, 2.1, 6.5);
  const ringExpand = THREE.MathUtils.smoothstep(introTime, 1.6, 5.8);
  const ribbonProgress = THREE.MathUtils.smoothstep(introTime, 3.8, 7.6);
  const ornamentScale = THREE.MathUtils.smoothstep(introTime, 5.4, 8.2);
  const introComet = (1.0 - THREE.MathUtils.smoothstep(introTime, 2.6, 5.0)) * 0.35;

  if (introTime > 6.6 && greetingEl && !greetingEl.classList.contains('visible')) {
    greetingEl.classList.add('visible');
  }

  // Smoothly pull back camera during intro unless user took manual control
  if (!userInteractedCamera && introTime < 9.5) {
    const f = getFraming();
    const camT = THREE.MathUtils.smoothstep(introTime, 0.0, 8.8);
    const desiredZ = THREE.MathUtils.lerp(f.startZ, f.endZ, camT);
    const desiredY = THREE.MathUtils.lerp(f.startY, f.endY, camT);
    camera.position.y += (desiredY - camera.position.y) * Math.min(1, dt * 2.5);
    const horizLen = Math.hypot(camera.position.x, camera.position.z);
    if (horizLen > 0.01) {
      const scale = THREE.MathUtils.lerp(horizLen, desiredZ, Math.min(1, dt * 2.5)) / horizLen;
      camera.position.x *= scale;
      camera.position.z *= scale;
    }
  }

  // Auto-Showcase Flow:
  // 1) Intro completes at 7.6s -> 5s glowing & color-changing tree showcase
  // 2) At 12.6s -> Starburst Nebula scatter + rotation + 1-by-1 sci-fi flying photos
  // 3) After full photo cycle -> smoothly reform tree for 6.5s, then repeat!
  if (
    introPhase === 'intro' &&
    (introTime >= 7.6 ||
      (lyricState.supported && playback.playing && playback.currentTime >= 9.6 && introTime >= 5.2))
  ) {
    if (introTime < 7.6) introTime = 7.6;
    introPhase = 'tree-showcase';
    showcaseElapsed = 0;
    showcaseDuration = 5.0;
    colorStep1Done = false;
    colorStep2Done = false;
  }

  if (autoShowcase && introPhase === 'tree-showcase') {
    showcaseElapsed += dt;
    if (!colorStep1Done && showcaseElapsed >= 1.2) {
      colorStep1Done = true;
      const curIdx = THEME_ORDER.indexOf(targetThemeId);
      setTheme(THEME_ORDER[(curIdx + 1) % THEME_ORDER.length], { silent: true });
      waveProgress = -0.15;
      ringWave = 0.0;
    }
    if (!colorStep2Done && showcaseElapsed >= 3.2) {
      colorStep2Done = true;
      const curIdx = THEME_ORDER.indexOf(targetThemeId);
      setTheme(THEME_ORDER[(curIdx + 1) % THEME_ORDER.length], { silent: true });
      cycleAuroraStyle({ silent: true });
      waveProgress = -0.15;
      ringWave = 0.0;
    }
    const shouldScatterForLyric =
      !firstLyricScatterDone &&
      lyricState.supported &&
      playback.playing &&
      playback.currentTime >= 10.05;
    if (
      shouldScatterForLyric ||
      ((!lyricState.supported || !playback.playing) && showcaseElapsed >= showcaseDuration)
    ) {
      firstLyricScatterDone = true;
      introPhase = 'photo-show';
      scattered = true;
      photoGallery.resetCycle();
      document.getElementById('btn-scatter')?.classList.add('active');
      musicBox.triggerChime('scatter');
    }
  } else if (autoShowcase && introPhase === 'photo-show') {
    autoThemeTimer += dt;
    autoAuroraTimer += dt;
    if (autoThemeTimer >= 9.0) {
      autoThemeTimer = 0;
      const curIdx = THEME_ORDER.indexOf(targetThemeId);
      setTheme(THEME_ORDER[(curIdx + 1) % THEME_ORDER.length], { silent: true });
    }
    if (autoAuroraTimer >= 11.0) {
      autoAuroraTimer = 0;
      cycleAuroraStyle({ silent: true });
    }
    if (photoGallery.consumeCompletedCycle()) {
      scattered = false;
      waveProgress = -0.15;
      ringWave = 0.0;
      document.getElementById('btn-scatter')?.classList.remove('active');
      musicBox.triggerChime('scatter');
      finaleElapsed = 0;
      userDraggedInFinale = false;
      autoThemeTimer = 0;
      finaleThemeIdx = 0;
      fireworks.launchFinaleSalvo(activeTheme, camera.aspect < 1.0);
      triggerWaveThemeSwitch(FINALE_THEME_CYCLE[0]);
      btnMiniLetter?.classList.add('unlocked');
      introPhase = 'finale-tree';

      const inLyricOutro =
        lyricState.supported && playback.playing && lyricState.songTime < 197.5;
      if (!finaleShownOnce) {
        if (inLyricOutro) {
          // Keep the Christmas tree completely unobstructed throughout the final 7 outro lyric lines
          awaitingOutroModal = true;
        } else {
          finaleShownOnce = true;
          if (finaleTimerId) clearTimeout(finaleTimerId);
          finaleTimerId = setTimeout(() => {
            finaleTimerId = null;
            if (introPhase === 'finale-tree') {
              openFinaleModal();
            }
          }, 2200);
        }
      }
    }
  } else if (autoShowcase && introPhase === 'finale-tree') {
    finaleElapsed += dt;
    autoThemeTimer += dt;
    const isOutOfCueOutro =
      !lyricState.supported || !playback.playing || lyricState.songTime >= 196.4;
    if (isOutOfCueOutro && autoThemeTimer >= 5.8) {
      autoThemeTimer = 0;
      finaleThemeIdx = (finaleThemeIdx + 1) % FINALE_THEME_CYCLE.length;
      triggerWaveThemeSwitch(FINALE_THEME_CYCLE[finaleThemeIdx]);
    }
    if (
      awaitingOutroModal &&
      !finaleShownOnce &&
      lyricState.supported &&
      (lyricState.songTime >= 198.2 || lyricState.songTime < 5.0)
    ) {
      awaitingOutroModal = false;
      finaleShownOnce = true;
      openFinaleModal();
    }
    if (
      lyricState.supported &&
      playback.playing &&
      playback.currentTime >= 10.05 &&
      playback.currentTime < 15.0 &&
      !userChoseTreeOnly &&
      (!finaleModal || finaleModal.classList.contains('hidden'))
    ) {
      introPhase = 'photo-show';
      scattered = true;
      photoGallery.resetCycle();
      document.getElementById('btn-scatter')?.classList.add('active');
      musicBox.triggerChime('scatter');
    }
  }

  // Smoothly ramp finale atmosphere + bottom-to-top tree color sweep
  const targetFinaleMix = introPhase === 'finale-tree' ? 1.0 : 0.0;
  finaleMix += (targetFinaleMix - finaleMix) * Math.min(1, dt * 1.4);
  if (colorSweepProgress < 1.45) {
    colorSweepProgress += dt * 0.78;
  } else {
    colorSweepProgress = 2.0;
  }

  // 3-Act Slow Cinematic Ballad Camera Choreography during finale outro
  if (introPhase === 'finale-tree' && !userDraggedInFinale) {
    const f = getFraming();
    const ft = finaleElapsed;
    const tAct2 = THREE.MathUtils.smoothstep(ft, 6.5, 11.5);
    const tAct3 = THREE.MathUtils.smoothstep(ft, 16.5, 22.5);

    const zMul1 = 0.96;
    const zMul2 = 0.79;
    const zMul3 = 1.13 + Math.sin(Math.max(0, ft - 18) * 0.22) * 0.04;
    const zMul = THREE.MathUtils.lerp(THREE.MathUtils.lerp(zMul1, zMul2, tAct2), zMul3, tAct3);

    const yOff1 = -0.95;
    const yOff2 = -0.15;
    const yOff3 = 0.85;
    const yOff = THREE.MathUtils.lerp(THREE.MathUtils.lerp(yOff1, yOff2, tAct2), yOff3, tAct3);

    const tyOff = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.42, 0.15, tAct2), 0.55, tAct3);

    const desiredZ = f.endZ * zMul;
    const desiredY = Math.max(1.35, f.endY + yOff);
    const desiredTargetY = f.targetY + tyOff;

    const camDamp = Math.min(1, dt * 1.15);
    camera.position.y += (desiredY - camera.position.y) * camDamp;
    controls.target.y += (desiredTargetY - controls.target.y) * camDamp;
    const horizLen = Math.hypot(camera.position.x, camera.position.z);
    if (horizLen > 0.01) {
      const nextHoriz = THREE.MathUtils.lerp(horizLen, desiredZ, camDamp);
      const scale = nextHoriz / horizLen;
      camera.position.x *= scale;
      camera.position.z *= scale;
    }
  }

  // Boost galaxy rotation speed smoothly while scattered & during Chorus
  const targetRotSpeed =
    (scattered ? 0.85 + chorusMix * 0.42 : 0.45 + chorusMix * 0.18) +
    chorusDropImpulse * 2.85 +
    preChargeMix * 0.85;
  controls.autoRotateSpeed += (targetRotSpeed - controls.autoRotateSpeed) * Math.min(1, dt * 3.0);

  // Starburst nebula scatter interpolation
  const targetScatter = scattered ? 1.0 : 0.0;
  scatterMix += (targetScatter - scatterMix) * Math.min(1, dt * 2.4);

  // Click Energy Wave propagation
  if (waveProgress >= -0.2 && waveProgress < 1.35) {
    waveProgress += dt * 0.92;
  } else {
    waveProgress = -1.0;
  }
  if (ringWave >= 0.0 && ringWave < 1.3) {
    ringWave += dt * 0.78;
  } else {
    ringWave = -1.0;
  }

  // Update fir tree uniforms
  fir.uniforms.uTime.value = elapsed;
  fir.uniforms.uProgress.value = treeProgress;
  fir.uniforms.uScatter.value = scatterMix;
  fir.uniforms.uWaveProgress.value = waveProgress;
  fir.uniforms.uAudio.value = Math.min(1.4, audioEnergy + audioBands.bass * 0.55 + audioBands.beat * 0.35);
  fir.uniforms.uBeat.value = audioBands.beat;
  fir.uniforms.uLyricPulse.value = lyricPulseMix;
  fir.uniforms.uChorus.value = chorusMix;
  fir.uniforms.uPreCharge.value = preChargeMix;
  fir.uniforms.uChorusDrop.value = chorusDropImpulse;
  fir.uniforms.uPrism.value = renderTheme.prismMode;
  fir.uniforms.uNeedleDeep.value.copy(renderTheme.needleDeep);
  fir.uniforms.uNeedleMid.value.copy(renderTheme.needleMid);
  fir.uniforms.uNeedleBright.value.copy(renderTheme.needleBright);
  fir.uniforms.uFrost.value.copy(renderTheme.frost);
  fir.uniforms.uColorSweep.value = colorSweepProgress;
  fir.uniforms.uBark.value.copy(renderTheme.bark);
  fir.uniforms.uGlowAccent.value.copy(renderTheme.ribbonA);

  bloomPass.strength = THREE.MathUtils.clamp(
    0.27 +
      audioBands.bass * 0.06 +
      audioBands.beat * 0.09 +
      lyricPulseMix * 0.03 +
      chorusMix * 0.04 +
      chorusDropImpulse * 0.05 +
      preChargeMix * 0.02 -
      heroAtmo.focus * 0.05,
    0.24,
    0.46
  );
  treeWarmLight.color.copy(renderTheme.ribbonA);
  treeWarmLight.intensity = 0.88 + audioBands.energy * 0.35 + audioBands.bass * 0.45 + audioBands.beat * 0.35 + chorusDropImpulse * 0.18;

  // Update decorations (returns live shooting star position), environment, fireworks
  const starPos = decorations.update(elapsed, {
    progress: treeProgress,
    ornamentScale,
    ribbonProgress,
    introComet,
    starU,
    trailOpacity,
    crownFlash,
    scatter: scatterMix,
    audio: audioEnergy,
    bass: audioBands.bass,
    beat: audioBands.beat,
    lyricPulse: lyricPulseMix,
    chorus: chorusMix,
    chorusDrop: chorusDropImpulse,
    theme: renderTheme,
  });

  environment.update(elapsed, {
    progress: treeProgress,
    ringExpand,
    ringWave,
    audio: audioEnergy,
    bass: audioBands.bass,
    beat: audioBands.beat,
    lyricPulse: lyricPulseMix,
    scatter: scatterMix,
    chorus: chorusMix,
    chorusDrop: chorusDropImpulse,
    finale: finaleMix,
    snowIntensity: snowModes[snowModeIdx].value,
    theme: renderTheme,
    auroraWeights,
    starPos,
    starReflect: trailOpacity,
    cameraQuat: camera.quaternion,
  });

  controls.update();

  const pTargetX = parallaxEnabled && experienceStarted ? targetParallaxX : 0;
  const pTargetY = parallaxEnabled && experienceStarted ? targetParallaxY : 0;
  currentParallaxX += (pTargetX - currentParallaxX) * Math.min(1, dt * 6.5);
  currentParallaxY += (pTargetY - currentParallaxY) * Math.min(1, dt * 6.5);
  const pScaleX = hasGyroData ? 1.55 : 0.75;
  const pScaleY = hasGyroData ? 1.05 : 0.5;
  parallaxRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
  parallaxUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
  appliedParallax
    .set(0, 0, 0)
    .addScaledVector(parallaxRight, currentParallaxX * pScaleX)
    .addScaledVector(parallaxUp, currentParallaxY * pScaleY);
  camera.position.add(appliedParallax);
  camera.lookAt(controls.target);
  camera.updateMatrixWorld();

  fireworks.update(
    dt,
    elapsed,
    experienceStarted && introTime > 7.2,
    renderTheme,
    audioBands,
    chorusMix,
    introPhase === 'finale-tree',
    camera.aspect < 1.0
  );
  photoGallery.update(
    dt,
    elapsed,
    scatterMix,
    renderTheme,
    audioBands.bass,
    audioBands.beat,
    lyricState,
    chorusMix,
    preChargeMix,
    chorusDropImpulse,
    lyricPulseMix
  );

  const cap = photoGallery.getHeroCaptionState(scatterMix);
  if (photoCaptionEl) {
    if (cap.visible) {
      const idxText = `${String(cap.index).padStart(2, '0')} / ${String(cap.total).padStart(2, '0')}`;
      const sig = `${idxText}|${cap.date}|${cap.caption}`;
      if (sig !== lastCaptionSig) {
        lastCaptionSig = sig;
        if (photoCaptionIndexEl) photoCaptionIndexEl.textContent = idxText;
        if (photoCaptionDateEl) {
          photoCaptionDateEl.textContent = cap.date || 'WINTER · 2026';
        }
        if (photoCaptionTextEl) photoCaptionTextEl.textContent = cap.caption;
      }
      if (heroAtmo.focus > 0.05) {
        const cr = Math.round(heroAtmo.colorA.r * 255);
        const cg = Math.round(heroAtmo.colorA.g * 255);
        const cb = Math.round(heroAtmo.colorA.b * 255);
        photoCaptionEl.style.setProperty('--photo-accent', `rgba(${cr}, ${cg}, ${cb}, 0.65)`);
        photoCaptionEl.style.setProperty('--photo-accent-border', `rgba(${cr}, ${cg}, ${cb}, 0.36)`);
        photoCaptionEl.style.setProperty('--photo-accent-glow', `rgba(${cr}, ${cg}, ${cb}, 0.24)`);
      }
      if (window.innerWidth <= 900) {
        const bottomPx = (cap.bottomRatio || 0.62) * window.innerHeight;
        const maxTop =
          window.innerHeight - (document.body.classList.contains('pure-mode') ? 168 : 196);
        const topPx = Math.round(
          Math.min(maxTop, Math.max(window.innerHeight * 0.48, bottomPx + 14))
        );
        const nextTop = `${topPx}px`;
        if (lastCaptionTop !== nextTop) {
          lastCaptionTop = nextTop;
          photoCaptionEl.style.top = nextTop;
          photoCaptionEl.style.bottom = 'auto';
        }
      } else if (lastCaptionTop !== '') {
        lastCaptionTop = '';
        photoCaptionEl.style.top = '';
        photoCaptionEl.style.bottom = '';
      }
      photoCaptionPauseEl?.classList.toggle('hidden', !cap.paused);
      photoCaptionEl.classList.toggle('is-paused', Boolean(cap.paused));
      photoCaptionEl.classList.add('visible');
      photoCaptionEl.style.opacity = cap.opacity.toFixed(3);
    } else {
      photoCaptionPauseEl?.classList.add('hidden');
      photoCaptionEl.classList.remove('is-paused');
      photoCaptionEl.classList.remove('visible');
      photoCaptionEl.style.opacity = '0';
    }
  }

  // Update cursor stardust trail
  trailUniforms.uColor.value.copy(renderTheme.ribbonA);
  for (let i = 0; i < TRAIL_COUNT; i++) {
    if (trailAge[i] > 0) {
      trailAge[i] = Math.max(0, trailAge[i] - dt * 1.45);
      trailPos[i * 3] += trailVel[i * 3] * dt;
      trailPos[i * 3 + 1] += trailVel[i * 3 + 1] * dt;
      trailPos[i * 3 + 2] += trailVel[i * 3 + 2] * dt;
    }
  }
  trailPosAttr.needsUpdate = true;
  trailAgeAttr.needsUpdate = true;

  updateLyricsUI(playback, lyricState);
  updateMusicalCues(playback);
  composer.render();
}

animate();
