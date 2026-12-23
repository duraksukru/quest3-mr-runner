import * as THREE from '../vendor/three.module.js?v=12';
import { ChristmasBoardWorld } from './world.js?v=12';
import { HandLockedTracker } from './handTracker.js?v=12';
import { SoundFX } from './audio.js?v=12';
import { CHARACTERS, PETS } from './catalog.js?v=12';

const STORAGE_BEST_KEY = 'santa_tabletop_mr_best';
const STORAGE_HEIGHT_KEY = 'santa_tabletop_mr_height_offset';
const STORAGE_WALLET_KEY = 'santa_tabletop_mr_wallet_v1';

function loadWallet() {
  try {
    const raw = localStorage.getItem(STORAGE_WALLET_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        gifts: Number(parsed.gifts || 0),
        unlockedChars: Array.isArray(parsed.unlockedChars) ? parsed.unlockedChars : ['classic_santa'],
        unlockedPets: Array.isArray(parsed.unlockedPets) ? parsed.unlockedPets : [],
        selectedChar: parsed.selectedChar || 'classic_santa',
        selectedPet: parsed.selectedPet || null
      };
    }
  } catch {}
  return {
    gifts: 0,
    unlockedChars: ['classic_santa'],
    unlockedPets: [],
    selectedChar: 'classic_santa',
    selectedPet: null
  };
}

const wallet = loadWallet();
function saveWallet() {
  try {
    localStorage.setItem(STORAGE_WALLET_KEY, JSON.stringify(wallet));
  } catch {}
}

const state = {
  phase: 'ready', // 'ready' | 'playing' | 'gameover'
  xrActive: false,
  xrSupported: false,
  xrSession: null,
  xrRefSpace: null,

  score: 0,
  gifts: 0,
  bestScore: Number(localStorage.getItem(STORAGE_BEST_KEY) || 0),
  heightOffset: Number(localStorage.getItem(STORAGE_HEIGHT_KEY) || 0),
  speed: 0,
  maxSpeed: 21,
  gameOverAtMs: 0,
  last3DBtnMs: 0,

  // Shop state
  shopOpen: false,
  shopReturnPhase: 'ready',
  shopTab: 'chars', // 'chars' | 'pets'

  // Power-ups
  iceCharges: 0,
  slowMoTimer: 0
};

const dom = {
  container: document.getElementById('canvas-host'),
  overlay: document.getElementById('mr-overlay'),
  startScreen: document.getElementById('start-screen'),
  gameOverScreen: document.getElementById('gameover-screen'),
  shopScreen: document.getElementById('shop-screen'),
  hud: document.getElementById('hud'),

  btnStartXR: document.getElementById('btn-start-xr'),
  btnStartDemo: document.getElementById('btn-start-demo'),
  btnOpenShopStart: document.getElementById('btn-open-shop-start'),
  btnOpenShopOver: document.getElementById('btn-open-shop-over'),
  btnCloseShop: document.getElementById('btn-close-shop'),
  tabChars: document.getElementById('tab-chars'),
  tabPets: document.getElementById('tab-pets'),
  shopGrid: document.getElementById('shop-grid'),
  shopBankVal: document.getElementById('shop-bank-val'),

  btnRestart: document.getElementById('btn-restart'),
  btnCalibrate: document.getElementById('btn-calibrate'),
  btnMusic: document.getElementById('btn-music'),
  btnExitXR: document.getElementById('btn-exit-xr'),
  btnCastIce: document.getElementById('btn-cast-ice'),

  heightDownStart: document.getElementById('height-down-start'),
  heightUpStart: document.getElementById('height-up-start'),
  heightValStart: document.getElementById('height-val-start'),
  heightDownOver: document.getElementById('height-down-over'),
  heightUpOver: document.getElementById('height-up-over'),
  heightValOver: document.getElementById('height-val-over'),

  xrStatusBadge: document.getElementById('xr-status-badge'),
  handDot: document.getElementById('hand-dot'),
  handText: document.getElementById('hand-text'),
  liftBar: document.getElementById('lift-bar'),

  icePill: document.getElementById('ice-pill'),
  iceCount: document.getElementById('ice-count'),
  slowMoPill: document.getElementById('slowmo-pill'),
  slowMoTime: document.getElementById('slowmo-time'),

  scoreVal: document.getElementById('score-val'),
  giftVal: document.getElementById('gift-val'),
  distVal: document.getElementById('dist-val'),
  bestVal: document.getElementById('best-val'),
  speedFill: document.getElementById('speed-fill'),
  laneDots: [
    document.getElementById('lane-dot-0'),
    document.getElementById('lane-dot-1'),
    document.getElementById('lane-dot-2')
  ],

  finalScore: document.getElementById('final-score'),
  finalGifts: document.getElementById('final-gifts'),
  finalDist: document.getElementById('final-dist'),
  finalBest: document.getElementById('final-best'),
  crashReason: document.getElementById('crash-reason'),

  touchPad: document.getElementById('touch-pad'),
  btnLaneLeft: document.getElementById('btn-lane-left'),
  btnJump: document.getElementById('btn-jump'),
  btnSlide: document.getElementById('btn-slide'),
  btnLaneRight: document.getElementById('btn-lane-right')
};

window.addEventListener('error', (e) => {
  if (dom.xrStatusBadge) {
    dom.xrStatusBadge.textContent = `Error: ${e.message || 'Unknown error'}`;
  }
});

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

const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x7c8ea0, 1.15);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.1);
sunLight.position.set(10, 22, 12);
scene.add(sunLight);
const fillLight = new THREE.DirectionalLight(0x9bd3ff, 0.45);
fillLight.position.set(-10, 8, -12);
scene.add(fillLight);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.05, 120);
camera.position.set(0, 13.5, 18.5);
camera.lookAt(0, 1.0, -9.5);

const world = new ChristmasBoardWorld(scene);
world.setCharacter(wallet.selectedChar);
world.setPet(wallet.selectedPet);
world.applyPlacement('preview');

const sound = new SoundFX();

const handTracker = new HandLockedTracker(scene, {
  onJump: () => {
    if (state.phase === 'playing' && !state.shopOpen) performJump();
  },
  onSlide: () => {
    if (state.phase === 'playing' && !state.shopOpen) performSlide();
  },
  onIceCast: (leftTipWorldPos) => {
    if (state.phase === 'playing' && !state.shopOpen && state.iceCharges > 0) {
      castIceSpell(leftTipWorldPos);
    }
  },
  onLiftRestart: () => {
    if (
      state.phase === 'gameover' &&
      !state.shopOpen &&
      performance.now() - state.gameOverAtMs > 850
    ) {
      sound.playButton();
      startGame();
    }
  }
});

document.body.classList.add('preview-mode');

// --- Helper Labels ---
function getHeightLabel() {
  const cm = Math.round(state.heightOffset * 100);
  return cm === 0 ? '0 cm' : cm > 0 ? `+${cm} cm` : `${cm} cm`;
}

function updateHeightLabels() {
  const label = getHeightLabel();
  if (dom.heightValStart) dom.heightValStart.textContent = label;
  if (dom.heightValOver) dom.heightValOver.textContent = label;
  if (state.phase === 'gameover') {
    world.setGameOverVisible(true, Math.floor(state.score), state.gifts, state.bestScore, label);
  }
}

// --- Shop Logic ---
function openShop() {
  sound.playButton();
  state.shopOpen = true;
  state.shopReturnPhase = state.phase;
  dom.startScreen.classList.add('hidden');
  dom.gameOverScreen.classList.add('hidden');
  dom.shopScreen.classList.remove('hidden');
  world.setGameOverVisible(false);
  renderShop();
}

function closeShop() {
  sound.playButton();
  state.shopOpen = false;
  dom.shopScreen.classList.add('hidden');
  if (state.shopReturnPhase === 'gameover') {
    dom.gameOverScreen.classList.remove('hidden');
    world.setGameOverVisible(
      true,
      Math.floor(state.score),
      state.gifts,
      state.bestScore,
      getHeightLabel()
    );
  } else if (state.shopReturnPhase === 'ready') {
    dom.startScreen.classList.remove('hidden');
  }
}

function renderShop() {
  dom.shopBankVal.textContent = String(wallet.gifts);
  dom.tabChars.classList.toggle('active', state.shopTab === 'chars');
  dom.tabPets.classList.toggle('active', state.shopTab === 'pets');

  const items = state.shopTab === 'chars' ? CHARACTERS : PETS;
  dom.shopGrid.innerHTML = '';

  for (const item of items) {
    const isChar = state.shopTab === 'chars';
    const owned = isChar
      ? wallet.unlockedChars.includes(item.id)
      : wallet.unlockedPets.includes(item.id);
    const equipped = isChar
      ? wallet.selectedChar === item.id
      : wallet.selectedPet === item.id;
    const canAfford = wallet.gifts >= item.price;

    const card = document.createElement('div');
    card.className = `shop-card${equipped ? ' equipped' : ''}`;

    const btnLabel = equipped
      ? isChar
        ? 'Equipped'
        : 'Remove Pet'
      : owned
      ? 'Equip'
      : `🎁 ${item.price}`;

    card.innerHTML = `
      <div class="shop-icon">${item.icon}</div>
      <div class="shop-name">${item.name}</div>
      <div class="shop-desc">${item.desc}</div>
      <button type="button" class="shop-btn ${
        equipped ? 'is-equipped' : owned ? 'is-owned' : canAfford ? 'can-buy' : 'is-locked'
      }">${btnLabel}</button>
    `;

    const btn = card.querySelector('button');
    btn.addEventListener('click', () => {
      if (isChar) {
        if (owned) {
          wallet.selectedChar = item.id;
          world.setCharacter(item.id);
          sound.playButton();
        } else if (canAfford) {
          wallet.gifts -= item.price;
          wallet.unlockedChars.push(item.id);
          wallet.selectedChar = item.id;
          world.setCharacter(item.id);
          sound.playPowerup();
        } else {
          sound.playCrash();
          return;
        }
      } else {
        if (equipped) {
          wallet.selectedPet = null;
          world.setPet(null);
          sound.playButton();
        } else if (owned) {
          wallet.selectedPet = item.id;
          world.setPet(item.id);
          sound.playButton();
        } else if (canAfford) {
          wallet.gifts -= item.price;
          wallet.unlockedPets.push(item.id);
          wallet.selectedPet = item.id;
          world.setPet(item.id);
          sound.playPowerup();
        } else {
          sound.playCrash();
          return;
        }
      }
      saveWallet();
      renderShop();
    });

    dom.shopGrid.appendChild(card);
  }
}

// --- Actions ---
function performJump() {
  if (world.triggerJump()) sound.playJump();
}

function performSlide() {
  if (world.triggerSlide()) sound.playSlide();
}

function castIceSpell(worldPos = null) {
  if (state.iceCharges <= 0) return;
  state.iceCharges -= 1;
  handTracker.setIceReady(state.iceCharges > 0);
  const shattered = world.castIceSpellAt(worldPos);
  sound.playIceBlast();
  if (shattered > 0) state.score += shattered * 25;
  updatePowerupHUD();
}

function adjustHeight(deltaMeters) {
  state.heightOffset = THREE.MathUtils.clamp(
    Math.round((state.heightOffset + deltaMeters) * 100) / 100,
    -0.4,
    0.4
  );
  localStorage.setItem(STORAGE_HEIGHT_KEY, String(state.heightOffset));
  sound.playButton();
  updateHeightLabels();
  applyXRPlacement();
}

function updatePowerupHUD() {
  dom.iceCount.textContent = String(state.iceCharges);
  dom.icePill.classList.toggle('hidden', state.iceCharges <= 0);
  dom.btnCastIce.classList.toggle('hidden', state.iceCharges <= 0 || state.phase !== 'playing');

  if (state.slowMoTimer > 0) {
    dom.slowMoPill.classList.remove('hidden');
    dom.slowMoTime.textContent = `${state.slowMoTimer.toFixed(1)}s`;
  } else {
    dom.slowMoPill.classList.add('hidden');
  }
}

function updateLaneDots(lane) {
  dom.laneDots.forEach((dot, idx) => {
    dot.classList.toggle('active', idx - 1 === lane);
  });
}

function startGame() {
  sound.ensureContext();
  sound.startMusic();
  state.shopOpen = false;
  world.reset();
  world.setCharacter(wallet.selectedChar);
  world.setPet(wallet.selectedPet);

  state.phase = 'playing';
  state.score = 0;
  state.gifts = 0;
  state.speed = 11.2;
  state.iceCharges = 0;
  state.slowMoTimer = 0;
  handTracker.setIceReady(false);

  dom.startScreen.classList.add('hidden');
  dom.gameOverScreen.classList.add('hidden');
  dom.shopScreen.classList.add('hidden');
  dom.hud.classList.remove('hidden');
  if (!state.xrActive) dom.touchPad.classList.remove('hidden');
  updateLaneDots(0);
  updatePowerupHUD();
  updateHUD();
}

function endGame(obsType) {
  if (state.phase === 'gameover') return;
  state.phase = 'gameover';
  state.speed = 0;
  state.slowMoTimer = 0;
  state.gameOverAtMs = performance.now();
  handTracker.setIceReady(false);
  saveWallet();
  sound.playCrash();

  const totalScore = Math.floor(state.score);
  if (totalScore > state.bestScore) {
    state.bestScore = totalScore;
    localStorage.setItem(STORAGE_BEST_KEY, String(state.bestScore));
  }

  const hLabel = getHeightLabel();
  world.setGameOverVisible(true, totalScore, state.gifts, state.bestScore, hLabel);

  dom.finalScore.textContent = totalScore.toLocaleString('en-US');
  dom.finalGifts.textContent = `${state.gifts} (Bank: ${wallet.gifts})`;
  dom.finalDist.textContent = `${Math.floor(world.distance)} m`;
  dom.finalBest.textContent = state.bestScore.toLocaleString('en-US');
  dom.bestVal.textContent = state.bestScore.toLocaleString('en-US');
  dom.crashReason.textContent =
    obsType === 'sleigh'
      ? 'Hit a snow sleigh! Move your hand left or right to dodge.'
      : obsType === 'arch'
      ? 'Hit an arch! Tap your hand down to slide underneath.'
      : obsType === 'reindeer'
      ? 'Bumped a reindeer! Lift your hand up to jump over.'
      : 'Hit a barrier! Lift your hand up to jump.';

  updateHeightLabels();
  updatePowerupHUD();
  dom.gameOverScreen.classList.remove('hidden');
}

function updateHUD() {
  dom.scoreVal.textContent = Math.floor(state.score).toLocaleString('en-US');
  dom.giftVal.textContent = String(wallet.gifts);
  dom.distVal.textContent = `${Math.floor(world.distance)} m`;
  dom.bestVal.textContent = state.bestScore.toLocaleString('en-US');

  const pct = Math.min(100, Math.max(0, (state.speed / state.maxSpeed) * 100));
  dom.speedFill.style.width = `${pct.toFixed(1)}%`;

  if (state.xrActive) {
    if (handTracker.handDetected) {
      const side = handTracker.handedness === 'right' ? 'Right' : 'Left';
      dom.handText.textContent = handTracker.calibrated
        ? `${side} hand · Lift: Jump · Down: Slide`
        : `Calibrating ${side.toLowerCase()} hand...`;
      dom.handDot.className = handTracker.calibrated ? 'dot ready' : 'dot warn';
    } else {
      dom.handText.textContent = 'Hold your right hand above the table';
      dom.handDot.className = 'dot idle';
    }
    const liftPct = THREE.MathUtils.clamp((handTracker.relY + 0.025) / 0.09, 0.08, 1);
    dom.liftBar.style.height = `${Math.round(liftPct * 100)}%`;
  } else {
    dom.handText.textContent =
      state.iceCharges > 0
        ? 'Ice ready! Press F or tap Cast Ice'
        : 'Preview · ↑ Jump · ↓ Slide · F Ice';
    dom.handDot.className = 'dot preview';
    dom.liftBar.style.height = world.runnerState.sliding
      ? '8%'
      : world.runnerState.grounded
      ? '26%'
      : '95%';
  }

  updateLaneDots(world.runnerState.lane);
  updatePowerupHUD();
}

function applyXRPlacement() {
  if (!state.xrActive) {
    world.applyPlacement('preview');
    world.root.position.y = state.heightOffset * 2.5;
    return;
  }
  const deskY = (handTracker.calibrated ? handTracker.tableY : 0.72) + state.heightOffset;
  const centerX = handTracker.calibrated ? handTracker.centerX : 0;
  const centerZ = handTracker.calibrated ? handTracker.centerZ : -0.34;
  world.applyPlacement('tabletop', deskY, centerX, centerZ);
}

// --- WebXR Session ---
async function checkXRSupport() {
  if (!navigator.xr) {
    dom.xrStatusBadge.textContent = 'WebXR unavailable · Desktop preview ready';
    dom.btnStartXR.classList.add('hidden');
    return;
  }
  try {
    state.xrSupported = await navigator.xr.isSessionSupported('immersive-ar');
  } catch {
    state.xrSupported = false;
  }

  if (state.xrSupported) {
    dom.xrStatusBadge.textContent = 'Meta Quest 3 MR & Hand Tracking Ready';
    dom.xrStatusBadge.classList.add('supported');
    dom.btnStartXR.classList.remove('hidden');
  } else {
    dom.xrStatusBadge.textContent = 'Preview mode · Open in Quest 3 Browser for MR';
    dom.btnStartXR.classList.add('hidden');
  }
}

async function startXRSession() {
  if (!navigator.xr) return;
  try {
    const session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['local-floor'],
      optionalFeatures: ['hand-tracking', 'dom-overlay'],
      domOverlay: { root: dom.overlay }
    });

    state.xrSession = session;
    state.xrActive = true;
    document.body.classList.remove('preview-mode');
    document.body.classList.add('xr-active');
    renderer.setClearColor(0x000000, 0);

    await renderer.xr.setSession(session);
    state.xrRefSpace = await session.requestReferenceSpace('local-floor');

    dom.btnExitXR.classList.remove('hidden');
    dom.btnCalibrate.classList.remove('hidden');
    dom.touchPad.classList.add('hidden');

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
      dom.btnExitXR.classList.add('hidden');
      dom.btnCalibrate.classList.add('hidden');
      camera.position.set(0, 13.5, 18.5);
      camera.lookAt(0, 1.0, -9.5);
      world.applyPlacement('preview');
      if (state.phase === 'playing') dom.touchPad.classList.remove('hidden');
    });
  } catch (err) {
    console.warn('XR session failed:', err);
    dom.xrStatusBadge.textContent = 'MR unavailable — starting preview mode';
    startGame();
  }
}

// --- Event Listeners ---
dom.btnStartXR.addEventListener('click', startXRSession);
dom.btnStartDemo.addEventListener('click', startGame);
dom.btnRestart.addEventListener('click', () => {
  sound.playButton();
  startGame();
});

dom.btnOpenShopStart.addEventListener('click', openShop);
dom.btnOpenShopOver.addEventListener('click', openShop);
dom.btnCloseShop.addEventListener('click', closeShop);
dom.tabChars.addEventListener('click', () => {
  state.shopTab = 'chars';
  renderShop();
});
dom.tabPets.addEventListener('click', () => {
  state.shopTab = 'pets';
  renderShop();
});

dom.btnCalibrate.addEventListener('click', () => {
  sound.playButton();
  if (handTracker.calibrateImmediate()) applyXRPlacement();
  else handTracker.requestCalibration();
});

dom.btnMusic.addEventListener('click', () => {
  const on = sound.toggleMusic();
  dom.btnMusic.textContent = on ? 'Music: ON' : 'Music: OFF';
});

dom.btnCastIce.addEventListener('click', () => castIceSpell(null));

dom.btnExitXR.addEventListener('click', () => {
  if (state.xrSession) state.xrSession.end();
});

dom.heightDownStart.addEventListener('click', () => adjustHeight(-0.04));
dom.heightUpStart.addEventListener('click', () => adjustHeight(0.04));
dom.heightDownOver.addEventListener('click', () => adjustHeight(-0.04));
dom.heightUpOver.addEventListener('click', () => adjustHeight(0.04));

// Preview touch pad
dom.btnLaneLeft.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  world.setRunnerLane(world.runnerState.lane - 1);
});
dom.btnLaneRight.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  world.setRunnerLane(world.runnerState.lane + 1);
});
dom.btnJump.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (state.phase === 'playing') performJump();
  else startGame();
});
dom.btnSlide.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (state.phase === 'playing') performSlide();
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    world.setRunnerLane(world.runnerState.lane - 1);
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    world.setRunnerLane(world.runnerState.lane + 1);
  } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    e.preventDefault();
    if (state.phase === 'playing' && !state.shopOpen) performJump();
    else if (!state.shopOpen) startGame();
  } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    e.preventDefault();
    if (state.phase === 'playing' && !state.shopOpen) performSlide();
  } else if (e.code === 'KeyF' || e.code === 'KeyQ') {
    if (state.phase === 'playing' && !state.shopOpen) castIceSpell(null);
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Main loop
let lastTime = performance.now();
let hudAccum = 0;

renderer.setAnimationLoop((now, frame) => {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  let timeScale = 1.0;
  if (state.slowMoTimer > 0 && state.phase === 'playing') {
    state.slowMoTimer = Math.max(0, state.slowMoTimer - dt);
    timeScale = 0.68;
  }

  if (state.xrActive && frame && state.xrRefSpace && state.xrSession) {
    const wasCalibrated = handTracker.calibrated;
    handTracker.update(
      frame,
      state.xrRefSpace,
      state.xrSession,
      dt,
      state.phase === 'gameover' && !state.shopOpen
    );

    if (!wasCalibrated && handTracker.calibrated) {
      applyXRPlacement();
    }
    if (state.phase === 'playing' && !state.shopOpen && handTracker.handDetected && handTracker.calibrated) {
      world.setTargetNormX(handTracker.normX);
    }
    if (
      state.phase === 'gameover' &&
      !state.shopOpen &&
      handTracker.handDetected &&
      now - state.gameOverAtMs > 700 &&
      now - state.last3DBtnMs > 380
    ) {
      const action = world.getGameOverActionAt(handTracker.tipPos);
      if (action) {
        state.last3DBtnMs = now;
        if (action === 'restart') {
          sound.playButton();
          startGame();
        } else if (action === 'shop') {
          openShop();
        } else if (action === 'height_down') {
          adjustHeight(-0.04);
        } else if (action === 'height_up') {
          adjustHeight(0.04);
        }
      }
    }
  }

  if (state.phase === 'playing') {
    const baseSpeed = Math.min(state.maxSpeed, 11.2 + world.distance * 0.025);
    const targetSpeed = baseSpeed * timeScale;
    state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 4.5);
    state.score += state.speed * dt * 1.5;
    world.currentScore = state.score;
  } else if (state.phase === 'ready' && !state.xrActive) {
    camera.position.x = Math.sin(now * 0.0004) * 1.8;
    camera.lookAt(0, 1.0, -9.5);
  }

  world.update(
    dt * timeScale,
    state.speed,
    state.phase === 'playing',
    () => {
      state.gifts += 1;
      wallet.gifts += 1;
      state.score += 15;
      sound.playGift();
    },
    (obsType) => {
      endGame(obsType);
    },
    (pType) => {
      if (pType === 'ice') {
        state.iceCharges += 1;
        handTracker.setIceReady(true);
        sound.playPowerup();
      } else if (pType === 'slowmo') {
        state.slowMoTimer = 5.0;
        sound.playSlowMo();
      }
      updatePowerupHUD();
    }
  );

  renderer.render(scene, camera);

  hudAccum += dt;
  if (hudAccum >= 0.08) {
    hudAccum = 0;
    updateHUD();
  }
});

dom.bestVal.textContent = state.bestScore.toLocaleString('en-US');
updateHeightLabels();
checkXRSupport();
