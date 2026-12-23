import * as THREE from '../vendor/three.module.js?v=5';

/**
 * Meta Quest 3 WebXR Hand Tracker for hand-locked tabletop board runner.
 * - Lateral hand movement directly drives the runner across the 3-lane board.
 * - Lifting the hand upward triggers a jump (or restarts when on Game Over).
 * - Exposes fingertip world position for poking 3D in-world buttons (e.g. PLAY AGAIN).
 */
export class HandLockedTracker {
  constructor(scene, callbacks = {}) {
    this.scene = scene;
    this.onJump = callbacks.onJump || (() => {});
    this.onLiftRestart = callbacks.onLiftRestart || (() => {});

    // Calibration reference (desk center relative to XR local-floor space)
    this.calibrated = false;
    this.calibrationSamples = [];
    this.tableY = 0.72;
    this.centerX = 0.08;
    this.centerZ = -0.34;

    // Live hand state
    this.handDetected = false;
    this.handedness = 'none';
    this.handPos = new THREE.Vector3();
    this.tipPos = new THREE.Vector3();
    this.normX = 0; // -1 (left lane edge) to +1 (right lane edge)
    this.relY = 0;  // meters above calibrated table baseline
    this.pinching = false;

    // Steering span: moving hand ±14cm left/right spans the whole 3-lane board
    this.lateralRange = 0.14;

    // Jump / lift detection
    this.smoothedY = 0;
    this.prevY = 0;
    this.jumpArmed = true;
    this.jumpHeight = 0.05;      // 5 cm lift triggers jump
    this.jumpResetHeight = 0.025;
    this.lastJumpMs = 0;
    this.jumpCooldownMs = 340;

    // Pinch detection (index tip close to thumb tip) for restarting / tapping
    this.lastPinchMs = 0;

    // Subtle visual cursor in MR space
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

    this.markersGroup.add(this.cursorMesh, this.anchorRing);
    this.scene.add(this.markersGroup);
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
    this.handDetected = false;
  }

  update(frame, refSpace, session, dt, isGameOver = false) {
    if (!frame || !refSpace || !session) {
      this.hideMarkers();
      return;
    }

    const nowMs = performance.now();

    // Prefer right hand; fall back to left if only left is visible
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

    const indexTipSpace = handSource.hand.get('index-finger-tip');
    const thumbTipSpace = handSource.hand.get('thumb-tip');
    const midMetaSpace =
      handSource.hand.get('middle-finger-metacarpal') ||
      handSource.hand.get('wrist');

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
    this.handedness = handSource.handedness;

    const ip = indexPose.transform.position;
    this.tipPos.set(ip.x, ip.y, ip.z);

    // Use a stable blend of palm and fingertip so the runner feels glued to the hand without jitter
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

    // Visual cursor on hand
    this.markersGroup.visible = true;
    this.cursorMesh.position.copy(this.tipPos);

    // Auto-calibrate during the first ~0.45s
    if (!this.calibrated) {
      this.calibrationSamples.push(this.handPos.clone());
      if (this.calibrationSamples.length >= 18) {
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

    // Normalized direct lateral position (-1 .. +1)
    const rawNorm = (this.handPos.x - this.centerX) / this.lateralRange;
    this.normX = THREE.MathUtils.clamp(rawNorm, -1, 1);

    // Height above baseline & upward lift jump detection
    this.prevY = this.smoothedY;
    this.smoothedY = this.smoothedY * 0.4 + this.handPos.y * 0.6;
    this.relY = this.smoothedY - this.tableY;
    const velY = dt > 0 ? (this.smoothedY - this.prevY) / dt : 0;

    if (!this.jumpArmed && this.relY < this.jumpResetHeight) {
      this.jumpArmed = true;
    }
    if (!this.slideArmed && this.relY > this.slideResetDepth) {
      this.slideArmed = true;
    }

    const lifted = this.relY > this.jumpHeight || (this.relY > 0.032 && velY > 0.36);
    const tappedDown = this.relY < this.slideDepth || (this.relY < -0.012 && velY < -0.34);

    // Pinch detection (great for restarting on Game Over too)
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
