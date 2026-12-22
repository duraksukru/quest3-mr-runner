import * as THREE from '../vendor/three.module.js';

/**
 * Meta Quest 3 WebXR Hand Tracking controller designed for
 * two-finger "walking on the table" locomotion (right index + middle fingers).
 */
export class TwoFingerHandTracker {
  constructor(scene, callbacks = {}) {
    this.scene = scene;
    this.onStep = callbacks.onStep || (() => {});
    this.onJump = callbacks.onJump || (() => {});
    this.onLane = callbacks.onLane || (() => {});

    // Calibration reference (recorded relative to XR reference space)
    this.calibrated = false;
    this.calibrationSamples = [];
    this.tableY = 0.72; // Default desk height fallback (meters)
    this.centerX = 0.16; // Slightly right of center for right hand
    this.centerZ = -0.38;

    // Live telemetry for HUD feedback
    this.handDetected = false;
    this.handedness = 'none';
    this.indexRelY = 0;
    this.middleRelY = 0;
    this.midRelX = 0;
    this.currentLane = 0;
    this.stepCount = 0;
    this.stepsPerSec = 0;
    this.recentStepTimes = [];

    // Stride detection state (zero-crossing with hysteresis)
    this.smoothedDy = 0;
    this.smoothedMidY = 0;
    this.prevMidY = 0;
    this.lastPhase = 0; // -1 = middle higher, +1 = index higher
    this.lastStepMs = 0;
    this.minStrideAmp = 0.011; // 1.1 cm alternating finger lift triggers a step
    this.stepCooldownMs = 105;

    // Jump detection state
    this.jumpArmed = true;
    this.lastJumpMs = 0;
    this.jumpHeightThreshold = 0.045; // 4.5 cm lift above desk surface
    this.jumpResetThreshold = 0.022;
    this.jumpCooldownMs = 360;

    // Lane hysteresis
    this.laneWidth = 0.085; // 8.5 cm hand shift per lane

    // Visual fingertip markers in MR space so user sees finger tracking live
    this.markersGroup = new THREE.Group();
    this.markersGroup.visible = false;

    const tipGeo = new THREE.SphereGeometry(0.011, 10, 8);
    this.indexMarker = new THREE.Mesh(
      tipGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
    );
    this.middleMarker = new THREE.Mesh(
      tipGeo,
      new THREE.MeshBasicMaterial({ color: 0xf5b82e, transparent: true, opacity: 0.9 })
    );

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3()
    ]);
    this.bridgeLine = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 })
    );

    // Subtle desk baseline ring
    const ringGeo = new THREE.RingGeometry(0.055, 0.062, 24);
    ringGeo.rotateX(-Math.PI / 2);
    this.deskRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0x22c58b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55
      })
    );

    this.markersGroup.add(this.indexMarker, this.middleMarker, this.bridgeLine, this.deskRing);
    this.scene.add(this.markersGroup);

    // Temp vectors
    this._idxPos = new THREE.Vector3();
    this._midPos = new THREE.Vector3();
    this._wristPos = new THREE.Vector3();
  }

  requestCalibration() {
    this.calibrated = false;
    this.calibrationSamples = [];
  }

  calibrateImmediate() {
    if (!this.handDetected) return false;
    this.tableY = (this._idxPos.y + this._midPos.y) * 0.5;
    this.centerX = (this._idxPos.x + this._midPos.x) * 0.5;
    this.centerZ = (this._idxPos.z + this._midPos.z) * 0.5;
    this.deskRing.position.set(this.centerX, this.tableY - 0.004, this.centerZ);
    this.calibrated = true;
    this.calibrationSamples = [];
    this.smoothedMidY = this.tableY;
    this.prevMidY = this.tableY;
    return true;
  }

  hideMarkers() {
    this.markersGroup.visible = false;
    this.handDetected = false;
  }

  update(frame, refSpace, session, dt) {
    if (!frame || !refSpace || !session) {
      this.hideMarkers();
      return;
    }

    const nowMs = performance.now();

    // Trim rolling step-rate window (1.2s)
    while (this.recentStepTimes.length && nowMs - this.recentStepTimes[0] > 1200) {
      this.recentStepTimes.shift();
    }
    this.stepsPerSec = this.recentStepTimes.length / 1.2;

    // Prefer right hand as requested; fall back to left if right isn't tracked
    let handSource = null;
    for (const src of session.inputSources) {
      if (src.hand) {
        if (src.handedness === 'right') {
          handSource = src;
          break;
        }
        if (!handSource) handSource = src;
      }
    }

    if (!handSource) {
      this.handDetected = false;
      this.markersGroup.visible = false;
      return;
    }

    const indexSpace = handSource.hand.get('index-finger-tip');
    const middleSpace = handSource.hand.get('middle-finger-tip');
    const wristSpace = handSource.hand.get('wrist');

    if (!indexSpace || !middleSpace) {
      this.handDetected = false;
      this.markersGroup.visible = false;
      return;
    }

    const indexPose = frame.getJointPose(indexSpace, refSpace);
    const middlePose = frame.getJointPose(middleSpace, refSpace);
    const wristPose = wristSpace ? frame.getJointPose(wristSpace, refSpace) : null;

    if (!indexPose || !middlePose) {
      this.handDetected = false;
      this.markersGroup.visible = false;
      return;
    }

    this.handDetected = true;
    this.handedness = handSource.handedness;

    const ip = indexPose.transform.position;
    const mp = middlePose.transform.position;
    this._idxPos.set(ip.x, ip.y, ip.z);
    this._midPos.set(mp.x, mp.y, mp.z);
    if (wristPose) {
      const wp = wristPose.transform.position;
      this._wristPos.set(wp.x, wp.y, wp.z);
    }

    // Update 3D fingertip markers
    this.markersGroup.visible = true;
    this.indexMarker.position.copy(this._idxPos);
    this.middleMarker.position.copy(this._midPos);
    const posAttr = this.bridgeLine.geometry.getAttribute('position');
    posAttr.setXYZ(0, ip.x, ip.y, ip.z);
    posAttr.setXYZ(1, mp.x, mp.y, mp.z);
    posAttr.needsUpdate = true;

    const midX = (ip.x + mp.x) * 0.5;
    const midY = (ip.y + mp.y) * 0.5;
    const midZ = (ip.z + mp.z) * 0.5;

    // Auto-calibrate during the first ~0.6s after hand enters view
    if (!this.calibrated) {
      this.calibrationSamples.push({ x: midX, y: midY, z: midZ });
      if (this.calibrationSamples.length >= 24) {
        let sx = 0, sy = 0, sz = 0;
        for (const s of this.calibrationSamples) {
          sx += s.x; sy += s.y; sz += s.z;
        }
        const n = this.calibrationSamples.length;
        this.centerX = sx / n;
        this.tableY = sy / n;
        this.centerZ = sz / n;
        this.smoothedMidY = this.tableY;
        this.prevMidY = this.tableY;
        this.deskRing.position.set(this.centerX, this.tableY - 0.004, this.centerZ);
        this.calibrated = true;
      }
      return;
    }

    // Keep desk ring anchored on calibrated table center
    this.deskRing.position.set(this.centerX, this.tableY - 0.004, this.centerZ);

    // Relative metrics for HUD & detection
    this.indexRelY = ip.y - this.tableY;
    this.middleRelY = mp.y - this.tableY;
    this.midRelX = midX - this.centerX;

    // --- 1) Two-finger walking step detection ---
    // Combine vertical lift alternation (primary) + small Z alternation (secondary)
    const rawDy = ip.y - mp.y;
    const rawDz = (ip.z - mp.z) * 0.35;
    const strideSignal = rawDy + rawDz;
    this.smoothedDy = this.smoothedDy * 0.45 + strideSignal * 0.55;

    // Only register walking steps while hand is close to the desk surface
    const nearDesk = midY - this.tableY < 0.065;
    if (nearDesk && Math.abs(this.smoothedDy) > this.minStrideAmp) {
      const phase = this.smoothedDy > 0 ? 1 : -1;
      if (phase !== this.lastPhase && nowMs - this.lastStepMs > this.stepCooldownMs) {
        this.lastPhase = phase;
        this.lastStepMs = nowMs;
        this.stepCount += 1;
        this.recentStepTimes.push(nowMs);
        const strength = Math.min(1.6, Math.max(0.7, Math.abs(this.smoothedDy) / 0.028));
        this.onStep(strength, phase === 1 ? 0 : 1);

        // Pulse fingertip color briefly
        this.indexMarker.scale.setScalar(phase === 1 ? 1.45 : 1.0);
        this.middleMarker.scale.setScalar(phase === -1 ? 1.45 : 1.0);
      }
    }

    // Smoothly relax marker pulse
    this.indexMarker.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 12));
    this.middleMarker.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 12));

    // --- 2) Jump detection (lifting both fingers up off the table) ---
    this.prevMidY = this.smoothedMidY;
    this.smoothedMidY = this.smoothedMidY * 0.45 + midY * 0.55;
    const relMidY = this.smoothedMidY - this.tableY;
    const velY = dt > 0 ? (this.smoothedMidY - this.prevMidY) / dt : 0;

    if (!this.jumpArmed && relMidY < this.jumpResetThreshold) {
      this.jumpArmed = true;
    }

    const highLift = relMidY > this.jumpHeightThreshold;
    const quickFlick = relMidY > 0.028 && velY > 0.42;

    if (
      this.jumpArmed &&
      (highLift || quickFlick) &&
      nowMs - this.lastJumpMs > this.jumpCooldownMs
    ) {
      this.jumpArmed = false;
      this.lastJumpMs = nowMs;
      this.onJump();
    }

    // --- 3) Lateral lane steering (3 lanes with hysteresis) ---
    const lx = this.midRelX;
    const halfBand = this.laneWidth * 0.5;
    const hyst = 0.016;
    let targetLane = this.currentLane;

    if (this.currentLane === 0) {
      if (lx < -(halfBand + hyst)) targetLane = -1;
      else if (lx > halfBand + hyst) targetLane = 1;
    } else if (this.currentLane === -1) {
      if (lx > -halfBand + hyst) targetLane = 0;
      if (lx > halfBand + hyst) targetLane = 1;
    } else if (this.currentLane === 1) {
      if (lx < halfBand - hyst) targetLane = 0;
      if (lx < -(halfBand + hyst)) targetLane = -1;
    }

    if (targetLane !== this.currentLane) {
      this.currentLane = targetLane;
      this.onLane(targetLane);
    }
  }
}
