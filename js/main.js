import * as THREE from '../vendor/three.module.js';
import { LowPolyRunnerWorld } from './world.js';
import { TwoFingerHandTracker } from './handTracker.js';
import { SoundFX } from './audio.js';

const STORAGE_BEST_KEY = 'parmak_kosusu_mr_best';

const state = {
  phase: 'ready', // 'ready' | 'playing' | 'gameover'
  xrActive: false,
  xrSupported: false,
  xrSession: null,
  xrRefSpace: null,
  mrScaleMode: 'diorama', // 'diorama' | 'immersive'
  autoRun: false,

  score: 0,
  coins: 0,
  bestScore: Number(localStorage.getItem(STORAGE_BEST_KEY) || 0),
  speed: 0,
  targetSpeed: 0,
  maxSpeed: 21,
  lastStepAlt: 0,
  simFingerAlt: 0
};

// DOM References
const dom = {
  container: document.getElementById('canvas-host'),
  overlay: document.getElementById('mr-overlay'),
  startScreen: document.getElementById('start-screen'),
  gameOverScreen: document.getElementById('gameover-screen'),
  hud: document.getElementById('hud'),

  btnStartXR: document.getElementById('btn-start-xr'),
  btnStartDemo: document.getElementById('btn-start-demo'),
  btnRestart: document.getElementById('btn-restart'),
  btnCalibrate: document.getElementById('btn-calibrate'),
  btnScaleMode: document.getElementById('btn-scale-mode'),
  btnAutoRun: document.getElementById('btn-autorun'),
  btnMute: document.getElementById('btn-mute'),
  btnExitXR: document.getElementById('btn-exit-xr'),

  xrStatusBadge: document.getElementById('xr-status-badge'),
  handPill: document.getElementById('hand-pill'),
  handDot: document.getElementById('hand-dot'),
  handText: document.getElementById('hand-text'),

  scoreVal: document.getElementById('score-val'),
  coinVal: document.getElementById('coin-val'),
  distVal: document.getElementById('dist-val'),
  speedFill: document.getElementById('speed-fill'),
  bestVal: document.getElementById('best-val'),
  finalScore: document.getElementById('final-score'),
  finalCoins: document.getElementById('final-coins'),
  finalDist: document.getElementById('final-dist'),
  finalBest: document.getElementById('final-best'),
  crashReason: document.getElementById('crash-reason'),

  barIndex: document.getElementById('bar-index'),
  barMiddle: document.getElementById('bar-middle'),
  laneDots: [
    document.getElementById('lane-dot-0'),
    document.getElementById('lane-dot-1'),
    document.getElementById('lane-dot-2')
  ],

  fingerPad: document.getElementById('finger-pad'),
  btnFingerLeft: document.getElementById('btn-finger-index'),
  btnFingerRight: document.getElementById('btn-finger-middle'),
  btnPadJump: document.getElementById('btn-pad-jump'),
  btnLaneLeft: document.getElementById('btn-lane-left'),
  btnLaneRight: document.getElementById('btn-lane-right')
};

// Three.js Renderer (alpha: true is required for Quest 3 AR passthrough!)
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.xr.enabled = true;
dom.container.appendChild(renderer.domElement);

const scene = new THREE.Scene();

// Bright crisp atmospheric daylight lighting (low GPU cost, looks vivid on Quest 3)
const hemiLight = new THREE.HemisphereLight(0xf0f7ff, 0x7c7468, 1.05);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.15);
sunLight.position.set(12, 24, 14);
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight(0x9bd3ff, 0.35);
fillLight.position.set(-10, 8, -8);
scene.add(fillLight);

// Camera for desktop/non-XR preview
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.05, 160);
camera.position.set(0, 4.6, 8.2);
camera.lookAt(0, 1.4, -10);

// World & Systems
const world = new LowPolyRunnerWorld(scene);
world.applyPlacement('preview');

const sound = new SoundFX();

const handTracker = new TwoFingerHandTracker(scene, {
  onStep: (strength, fingerIdx) => {
    if (state.phase === 'playing') {
      registerStep(strength, fingerIdx);
    } else if (state.phase === 'ready' && state.xrActive) {
      // Starting to walk with two fingers can auto-start the run!
      startGame();
      registerStep(strength, fingerIdx);
    }
  },
  onJump: () => {
    if (state.phase === 'playing') {
      performJump();
    }
  },
  onLane: (lane) => {
    if (state.phase !== 'gameover') {
      setLane(lane);
    }
  }
});

// Subtle sky backdrop only for desktop preview (hidden in XR passthrough!)
scene.fog = new THREE.Fog(0xdcebf7, 28, 108);
document.body.classList.add('preview-mode');

// --- Actions ---
function registerStep(strength = 1.0, fingerIdx = 0) {
  state.lastStepAlt = fingerIdx;
  const boost = 5.4 * strength;
  state.targetSpeed = Math.min(state.maxSpeed, Math.max(state.targetSpeed + boost, 9.5));
  state.speed = Math.min(state.maxSpeed, state.speed + boost * 0.55);
  sound.playStep(fingerIdx);
}

function performJump() {
  if (world.triggerJump()) {
    sound.playJump();
  }
}

function setLane(lane) {
  const clamped = Math.max(-1, Math.min(1, lane));
  if (clamped !== world.runnerState.lane) {
    world.setRunnerLane(clamped);
    sound.playLaneSwitch();
    updateLaneDots(clamped);
  }
}

function shiftLane(delta) {
  setLane(world.runnerState.lane + delta);
}

function updateLaneDots(lane) {
  dom.laneDots.forEach((dot, idx) => {
    dot.classList.toggle('active', idx - 1 === lane);
  });
}

function startGame() {
  sound.ensureContext();
  world.reset();
  state.phase = 'playing';
  state.score = 0;
  state.coins = 0;
  state.speed = state.autoRun ? 13.5 : 8.5;
  state.targetSpeed = state.autoRun ? 15.5 : 9.0;
  handTracker.currentLane = 0;

  dom.startScreen.classList.add('hidden');
  dom.gameOverScreen.classList.add('hidden');
  dom.hud.classList.remove('hidden');
  if (!state.xrActive) {
    dom.fingerPad.classList.remove('hidden');
  }
  updateLaneDots(0);
  updateHUD();
}

function endGame(obsType) {
  if (state.phase === 'gameover') return;
  state.phase = 'gameover';
  state.speed = 0;
  state.targetSpeed = 0;
  sound.playCrash();

  const totalScore = Math.floor(state.score);
  if (totalScore > state.bestScore) {
    state.bestScore = totalScore;
    localStorage.setItem(STORAGE_BEST_KEY, String(state.bestScore));
  }

  dom.finalScore.textContent = totalScore.toLocaleString('tr-TR');
  dom.finalCoins.textContent = state.coins.toLocaleString('tr-TR');
  dom.finalDist.textContent = `${Math.floor(world.distance)} m`;
  dom.finalBest.textContent = state.bestScore.toLocaleString('tr-TR');
  dom.bestVal.textContent = state.bestScore.toLocaleString('tr-TR');
  dom.crashReason.textContent =
    obsType === 'tram'
      ? 'Tramvaya çarptın! Şerit değiştirmeyi dene.'
      : 'Engele takıldın! İki parmağını kaldırıp zıpla.';

  dom.gameOverScreen.classList.remove('hidden');
}

function updateHUD() {
  dom.scoreVal.textContent = Math.floor(state.score).toLocaleString('tr-TR');
  dom.coinVal.textContent = String(state.coins);
  dom.distVal.textContent = `${Math.floor(world.distance)} m`;
  dom.bestVal.textContent = state.bestScore.toLocaleString('tr-TR');
  const pct = Math.min(100, Math.max(0, (state.speed / state.maxSpeed) * 100));
  dom.speedFill.style.width = `${pct.toFixed(1)}%`;

  if (state.xrActive) {
    if (handTracker.handDetected) {
      const label = handTracker.handedness === 'right' ? 'Sağ el' : 'Sol el';
      dom.handText.textContent = handTracker.calibrated
        ? `${label} hazır · İki parmakla yürü`
        : `${label} kalibre ediliyor...`;
      dom.handDot.className = handTracker.calibrated ? 'dot ready' : 'dot warn';
    } else {
      dom.handText.textContent = 'Sağ elini masaya getir';
      dom.handDot.className = 'dot idle';
    }

    const idxH = THREE.MathUtils.clamp((handTracker.indexRelY + 0.02) / 0.08, 0.08, 1);
    const midH = THREE.MathUtils.clamp((handTracker.middleRelY + 0.02) / 0.08, 0.08, 1);
    dom.barIndex.style.height = `${Math.round(idxH * 100)}%`;
    dom.barMiddle.style.height = `${Math.round(midH * 100)}%`;
  } else {
    dom.handText.textContent = state.autoRun ? 'Otomatik koşu aktif' : 'Masaüstü önizleme';
    dom.handDot.className = 'dot preview';
  }
}

function applyXRPlacement() {
  if (!state.xrActive) {
    world.applyPlacement('preview');
    return;
  }
  const deskY = handTracker.calibrated ? handTracker.tableY : 0.75;
  const centerZ = handTracker.calibrated ? handTracker.centerZ : -0.35;
  world.applyPlacement(state.mrScaleMode, deskY, centerZ);
  dom.btnScaleMode.textContent =
    state.mrScaleMode === 'diorama' ? 'Tam Boy Sokak' : 'Masaüstü Diorama';
}

// --- WebXR Session Handling ---
async function checkXRSupport() {
  if (!navigator.xr) {
    dom.xrStatusBadge.textContent = 'WebXR tarayıcıda yok · Masaüstü önizleme hazır';
    dom.btnStartXR.classList.add('hidden');
    return;
  }
  try {
    state.xrSupported = await navigator.xr.isSessionSupported('immersive-ar');
  } catch {
    state.xrSupported = false;
  }

  if (state.xrSupported) {
    dom.xrStatusBadge.textContent = 'Meta Quest 3 MR & El Takibi Destekleniyor';
    dom.xrStatusBadge.classList.add('supported');
    dom.btnStartXR.classList.remove('hidden');
  } else {
    dom.xrStatusBadge.textContent = 'Önizleme modu · Quest 3 Browser ile MR açılır';
    dom.btnStartXR.classList.add('hidden');
  }
}

async function startXRSession() {
  if (!navigator.xr) return;
  try {
    const session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['local-floor'],
      optionalFeatures: ['hand-tracking', 'dom-overlay', 'hit-test'],
      domOverlay: { root: dom.overlay }
    });

    state.xrSession = session;
    state.xrActive = true;
    document.body.classList.remove('preview-mode');
    document.body.classList.add('xr-active');
    scene.fog = null; // Clear fog so real room passthrough stays completely sharp
    renderer.setClearColor(0x000000, 0);

    await renderer.xr.setSession(session);
    state.xrRefSpace = await session.requestReferenceSpace('local-floor');

    dom.btnExitXR.classList.remove('hidden');
    dom.btnCalibrate.classList.remove('hidden');
    dom.btnScaleMode.classList.remove('hidden');
    dom.fingerPad.classList.add('hidden');

    handTracker.requestCalibration();
    applyXRPlacement();
    startGame();

    session.addEventListener('end', () => {
      state.xrSession = null;
      state.xrActive = false;
      state.xrRefSpace = null;
      handTracker.hideMarkers();
      document.body.classList.remove('xr-active');
      document.body.classList.add('preview-mode');
      scene.fog = new THREE.Fog(0xdcebf7, 28, 108);
      dom.btnExitXR.classList.add('hidden');
      dom.btnCalibrate.classList.add('hidden');
      dom.btnScaleMode.classList.add('hidden');
      camera.position.set(0, 4.6, 8.2);
      camera.lookAt(0, 1.4, -10);
      world.applyPlacement('preview');
      if (state.phase === 'playing') {
        dom.fingerPad.classList.remove('hidden');
      }
    });
  } catch (err) {
    console.warn('XR session failed:', err);
    dom.xrStatusBadge.textContent = 'MR başlatılamadı — Masaüstü modu açılıyor';
    startGame();
  }
}

// --- Event Listeners ---
dom.btnStartXR.addEventListener('click', startXRSession);
dom.btnStartDemo.addEventListener('click', startGame);
dom.btnRestart.addEventListener('click', startGame);

dom.btnCalibrate.addEventListener('click', () => {
  if (handTracker.calibrateImmediate()) {
    applyXRPlacement();
    sound.playLaneSwitch();
  } else {
    handTracker.requestCalibration();
  }
});

dom.btnScaleMode.addEventListener('click', () => {
  state.mrScaleMode = state.mrScaleMode === 'diorama' ? 'immersive' : 'diorama';
  applyXRPlacement();
  sound.playLaneSwitch();
});

dom.btnAutoRun.addEventListener('click', () => {
  state.autoRun = !state.autoRun;
  dom.btnAutoRun.classList.toggle('active', state.autoRun);
  dom.btnAutoRun.textContent = state.autoRun ? 'Otomatik: Açık' : 'Otomatik Koş';
  if (state.autoRun && state.phase === 'playing') {
    state.targetSpeed = Math.max(state.targetSpeed, 14.5);
  }
});

dom.btnMute.addEventListener('click', () => {
  const nextMuted = !sound.muted;
  sound.setMuted(nextMuted);
  dom.btnMute.textContent = nextMuted ? 'Ses Kapalı' : 'Ses Açık';
});

dom.btnExitXR.addEventListener('click', () => {
  if (state.xrSession) state.xrSession.end();
});

// Virtual 2-finger desktop pad (simulates walking with index & middle finger on table!)
function pulseFingerBar(barEl) {
  barEl.style.height = '92%';
  setTimeout(() => {
    if (!state.xrActive) barEl.style.height = '24%';
  }, 140);
}

dom.btnFingerLeft.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (state.phase !== 'playing') return;
  registerStep(1.05, 0);
  pulseFingerBar(dom.barIndex);
});

dom.btnFingerRight.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (state.phase !== 'playing') return;
  registerStep(1.05, 1);
  pulseFingerBar(dom.barMiddle);
});

dom.btnPadJump.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (state.phase === 'playing') performJump();
});

dom.btnLaneLeft.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (state.phase !== 'gameover') shiftLane(-1);
});

dom.btnLaneRight.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (state.phase !== 'gameover') shiftLane(1);
});

// Keyboard fallback controls
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    shiftLane(-1);
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    shiftLane(1);
  } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    if (state.phase === 'playing') {
      e.preventDefault();
      performJump();
    } else {
      startGame();
    }
  } else if (e.code === 'KeyE') {
    if (state.phase === 'playing') {
      registerStep(1.05, 0);
      pulseFingerBar(dom.barIndex);
    }
  } else if (e.code === 'KeyR') {
    if (state.phase === 'playing') {
      registerStep(1.05, 1);
      pulseFingerBar(dom.barMiddle);
    }
  }
});

// Resize handler
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Main animation loop (supports both WebXR 72/90Hz frames & desktop preview)
let lastTime = performance.now();
let hudAccum = 0;

renderer.setAnimationLoop((now, frame) => {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Update Quest 3 hand tracking when in XR session
  if (state.xrActive && frame && state.xrRefSpace && state.xrSession) {
    handTracker.update(frame, state.xrRefSpace, state.xrSession, dt);
    if (handTracker.calibrated && world.mode === 'diorama') {
      // Gently keep diorama aligned to calibrated table height
      world.root.position.y = THREE.MathUtils.lerp(
        world.root.position.y,
        handTracker.tableY + 0.01,
        Math.min(1, dt * 4)
      );
    }
  }

  // Speed decay & momentum physics (two-finger walking fuels forward motion!)
  if (state.phase === 'playing') {
    const cruiseFloor = state.autoRun ? 14.5 + Math.min(6, world.distance * 0.012) : 0;
    if (state.autoRun) {
      state.targetSpeed = Math.max(state.targetSpeed, cruiseFloor);
    } else {
      // Natural friction so you keep running while walking your fingers on the table
      state.targetSpeed = Math.max(0, state.targetSpeed - dt * 5.2);
    }

    const accelRate = state.targetSpeed > state.speed ? 10 : 4.2;
    state.speed += (state.targetSpeed - state.speed) * Math.min(1, dt * accelRate);

    // Subtle distance score growth
    state.score += state.speed * dt * 1.6;
  } else if (state.phase === 'ready' && !state.xrActive) {
    // Gentle atmospheric camera sway on the start screen
    camera.position.x = Math.sin(now * 0.00045) * 1.3;
    camera.lookAt(0, 1.5, -12);
  }

  world.update(
    dt,
    state.speed,
    state.phase === 'playing',
    () => {
      state.coins += 1;
      state.score += 10;
      sound.playCoin();
    },
    (obsType) => {
      endGame(obsType);
    }
  );

  // Subtle camera follow tilt in desktop preview
  if (!state.xrActive && state.phase === 'playing') {
    camera.position.x = THREE.MathUtils.lerp(
      camera.position.x,
      world.runnerState.x * 0.38,
      Math.min(1, dt * 5)
    );
    camera.lookAt(world.runnerState.x * 0.25, 1.5, -10);
  }

  renderer.render(scene, camera);

  hudAccum += dt;
  if (hudAccum >= 0.08) {
    hudAccum = 0;
    updateHUD();
  }
});

dom.bestVal.textContent = state.bestScore.toLocaleString('tr-TR');
checkXRSupport();
