import * as THREE from '../vendor/three.module.js?v=6';

/**
 * Meta Quest 3 WebXR Hand Tracker:
 * - Right hand: direct lateral steering, lift-up to jump, quick downward dip/tap to slide.
 * - Left hand: aim & pinch to cast Ice Spell onto the road when charged!
 */
export class HandLockedTracker {
  constructor(scene, callbacks = {}) {
    this.scene = scene;
    this.onJump = callbacks.onJump || (() => {});
    this.onSlide = callbacks.onSlide || (() => {});
    this.onLiftRestart = callbacks.onLiftRestart || (() => {});
    this.onIceCast = callbacks.onIceCast || (() => {});

    // Calibration reference (desk center relative to XR local-floor space)
    this.calibrated = false;
    this.calibrationSamples = [];
    this.tableY = 0.72;
    this.centerX = 0.08;
    this.centerZ = -0.34;

    // Right hand state
    this.handDetected = false;
    this.handedness = 'none';
    this.handPos = new THREE.Vector3();
    this.tipPos = new THREE.Vector3();
    this.normX = 0;
    this.relY = 0;
    this.pinching = false;

    // Left hand state (for casting Ice Spell!)
    this.leftDetected = false;
    this.leftTipPos = new THREE.Vector3();
    this.leftPinching = false;
    this.lastIceCastMs = 0;
    this.iceReadyVisual = false;

    // Steering span: ±14 cm left/right spans the 3-lane road
    this.lateralRange = 0.14;

    // Jump / lift detection
    this.smoothedY = 0;
    this.prevY = 0;
    this.jumpArmed = true;
    this.jumpHeight = 0.05;
    this.jumpResetHeight = 0.024;
    this.lastJumpMs = 0;
    this.jumpCooldownMs = 340;

    // Fixed Slide detection: triggers on a downward dip OR quick tap down toward desk
    // (Never requires pushing hand below a solid wooden table!)
    this.slideArmed = true;
    this.slideDepth = -0.014;
    this.slideResetDepth = 0.008;
    this.lastSlideMs = 0;
    this.slideCooldownMs = 420;

    this.lastPinchMs = 0;

    // Right hand MR cursor
    this.markersGroup = new THREE.Group();
    this.markersGroup.visible = false;

    this.cursorMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9 })
    );

    const ringGeo = new THREE.RingGeometry(0.032, 0.04, 20);
    ringGeo.rotateX(-Math.PI / 2);
    this.anchorRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55
      })
    );

    // Left hand glowing Ice Spell orb marker
    this.leftIceOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.026, 0),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85
      })
    );
    this.leftIceOrb.visible = false;

    this.markersGroup.add(this.cursorMesh, this.anchorRing);
    this.scene.add(this.markersGroup, this.leftIceOrb);
  }

  setIceReady(ready) {
    this.iceReadyVisual = ready;
    if (!ready) this.leftIceOrb.visible = false;
  }

  requestCalibration() {
    this.calibrated = false;
    this.calibrationSamples = [];
  }

  calibrateImmediate() {
    if (!this.handDetected) return false;
    this.centerX = this.handPos.x;
    this.tableY = this.handPos.y;
    this.centerZ = this.handPos.z;
    this.smoothedY = this.tableY;
    this.prevY = this.tableY;
    this.calibrated = true;
    this.calibrationSamples = [];
    return true;
  }

  hideMarkers() {
    this.markersGroup.visible = false;
    this.leftIceOrb.visible = false;
    this.handDetected = false;
    this.leftDetected = false;
  }

  update(frame, refSpace, session, dt, isGameOver = false) {
    if (!frame || !refSpace || !session) {
      this.hideMarkers();
      return;
    }

    const nowMs = performance.now();
    let rightSource = null;
    let leftSource = null;

    for (const src of session.inputSources) {
      if (!src.hand) continue;
      if (src.handedness === 'right') rightSource = src;
      else if (src.handedness === 'left') leftSource = src;
    }

    // --- LEFT HAND: Ice Spell aiming & pinch-to-cast ---
    if (leftSource) {
      const lIdx = leftSource.hand.get('index-finger-tip');
      const lThumb = leftSource.hand.get('thumb-tip');
      const lIdxPose = lIdx ? frame.getJointPose(lIdx, refSpace) : null;
      const lThumbPose = lThumb ? frame.getJointPose(lThumb, refSpace) : null;

      if (lIdxPose) {
        this.leftDetected = true;
        const p = lIdxPose.transform.position;
        this.leftTipPos.set(p.x, p.y, p.z);

        if (this.iceReadyVisual && !isGameOver) {
          this.leftIceOrb.visible = true;
          this.leftIceOrb.position.copy(this.leftTipPos);
          this.leftIceOrb.rotation.y += dt * 4.2;
          this.leftIceOrb.rotation.x += dt * 2.4;
        } else {
          this.leftIceOrb.visible = false;
        }

        let isLPinch = false;
        if (lThumbPose) {
          const tp = lThumbPose.transform.position;
          isLPinch = Math.hypot(p.x - tp.x, p.y - tp.y, p.z - tp.z) < 0.03;
        }
        if (
          isLPinch &&
          !this.leftPinching &&
          this.iceReadyVisual &&
          !isGameOver &&
          nowMs - this.lastIceCastMs > 380
        ) {
          this.lastIceCastMs = nowMs;
          this.onIceCast(this.leftTipPos.clone());
        }
        this.leftPinching = isLPinch;
      } else {
        this.leftDetected = false;
        this.leftIceOrb.visible = false;
      }
    } else {
      this.leftDetected = false;
      this.leftIceOrb.visible = false;
    }

    // --- RIGHT HAND (fallback to left if right absent) ---
    const steerSource = rightSource || leftSource;
    if (!steerSource) {
      this.handDetected = false;
      this.markersGroup.visible = false;
      return;
    }

    const indexTipSpace = steerSource.hand.get('index-finger-tip');
    const thumbTipSpace = steerSource.hand.get('thumb-tip');
    const midMetaSpace =
      steerSource.hand.get('middle-finger-metacarpal') ||
      steerSource.hand.get('wrist');

    if (!indexTipSpace) {
      this.handDetected = false;
      this.markersGroup.visible = false;
      return;
    }

    const indexPose = frame.getJointPose(indexTipSpace, refSpace);
    const thumbPose = thumbTipSpace ? frame.getJointPose(thumbTipSpace, refSpace) : null;
    const palmPose = midMetaSpace ? frame.getJointPose(midMetaSpace, refSpace) : null;

    if (!indexPose) {
      this.handDetected = false;
      this.markersGroup.visible = false;
      return;
    }

    this.handDetected = true;
    this.handedness = steerSource.handedness;

    const ip = indexPose.transform.position;
    this.tipPos.set(ip.x, ip.y, ip.z);

    if (palmPose) {
      const pp = palmPose.transform.position;
      this.handPos.set(
        ip.x * 0.45 + pp.x * 0.55,
        ip.y * 0.55 + pp.y * 0.45,
        ip.z * 0.45 + pp.z * 0.55
      );
    } else {
      this.handPos.copy(this.tipPos);
    }

    this.markersGroup.visible = true;
    this.cursorMesh.position.copy(this.tipPos);

    if (!this.calibrated) {
      this.calibrationSamples.push(this.handPos.clone());
      if (this.calibrationSamples.length >= 16) {
        const avg = new THREE.Vector3();
        for (const s of this.calibrationSamples) avg.add(s);
        avg.divideScalar(this.calibrationSamples.length);
        this.centerX = avg.x;
        this.tableY = avg.y;
        this.centerZ = avg.z;
        this.smoothedY = this.tableY;
        this.prevY = this.tableY;
        this.calibrated = true;
      }
      return;
    }

    this.anchorRing.position.set(this.handPos.x, this.tableY - 0.008, this.handPos.z);

    const rawNorm = (this.handPos.x - this.centerX) / this.lateralRange;
    this.normX = THREE.MathUtils.clamp(rawNorm, -1, 1);

    this.prevY = this.smoothedY;
    this.smoothedY = this.smoothedY * 0.35 + this.handPos.y * 0.65;
    this.relY = this.smoothedY - this.tableY;
    const velY = dt > 0 ? (this.smoothedY - this.prevY) / dt : 0;

    if (!this.jumpArmed && this.relY < this.jumpResetHeight) {
      this.jumpArmed = true;
    }
    if (!this.slideArmed && this.relY > this.slideResetDepth) {
      this.slideArmed = true;
    }

    const lifted = this.relY > this.jumpHeight || (this.relY > 0.032 && velY > 0.36);
    // Reliable slide detection: works even on top of a solid wooden table!
    const tappedDown =
      this.relY < this.slideDepth ||
      (velY < -0.22 && this.relY < 0.015);

    let isPinchNow = false;
    if (thumbPose) {
      const tp = thumbPose.transform.position;
      const dist = Math.hypot(ip.x - tp.x, ip.y - tp.y, ip.z - tp.z);
      isPinchNow = dist < 0.026;
    }
    const pinchEdge = isPinchNow && !this.pinching && nowMs - this.lastPinchMs > 400;
    this.pinching = isPinchNow;

    if (isGameOver) {
      if ((lifted && this.jumpArmed && nowMs - this.lastJumpMs > 450) || pinchEdge) {
        this.jumpArmed = false;
        this.lastJumpMs = nowMs;
        this.lastPinchMs = nowMs;
        this.onLiftRestart();
      }
      return;
    }

    if (this.jumpArmed && lifted && nowMs - this.lastJumpMs > this.jumpCooldownMs) {
      this.jumpArmed = false;
      this.lastJumpMs = nowMs;
      this.onJump();
    } else if (this.slideArmed && tappedDown && nowMs - this.lastSlideMs > this.slideCooldownMs) {
      this.slideArmed = false;
      this.lastSlideMs = nowMs;
      this.onSlide();
    }
  }
}
