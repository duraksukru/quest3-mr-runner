import * as THREE from '../vendor/three.module.js?v=13';

/**
 * Meta Quest 3 WebXR Hand Tracker:
 * - Right hand (playing): direct lateral steering, lift-up to jump, quick downward dip/tap to slide.
 * - Right hand (menus / Game Over / Shop): distant laser ray + glowing dot cursor + pinch-to-click!
 * - Left hand (playing with Ice Spell): swing back-to-front & point to blast obstacles with lightning!
 */
export class HandLockedTracker {
  constructor(scene, callbacks = {}) {
    this.scene = scene;
    this.onJump = callbacks.onJump || (() => {});
    this.onSlide = callbacks.onSlide || (() => {});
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
    this.pinchClicked = false; // edge-triggered single frame click!

    // Menu pointer ray (distant aiming onto 3D Game Over / 3D Shop boards!)
    this.pointerActive = false;
    this.pointerOrigin = new THREE.Vector3();
    this.pointerDir = new THREE.Vector3(0, 0, -1);
    this.pointerRay = new THREE.Ray(this.pointerOrigin, this.pointerDir);
    this._rawOrigin = new THREE.Vector3();
    this._rawDir = new THREE.Vector3();

    // Left hand state (swing forward & point to blast obstacles with Ice Spell)
    this.leftDetected = false;
    this.leftTipPos = new THREE.Vector3();
    this.leftKnucklePos = new THREE.Vector3();
    this.leftPrevZ = 0;
    this.leftAimPoint = new THREE.Vector3();
    this.leftAimValid = false;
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

    // Slide detection: works cleanly on top of a solid wooden table
    this.slideArmed = true;
    this.slideDepth = -0.014;
    this.slideResetDepth = 0.008;
    this.lastSlideMs = 0;
    this.slideCooldownMs = 420;

    this.lastPinchMs = 0;

    // Right hand MR tabletop cursor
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

    // Distant Menu Laser Pointer (line + glowing dot reticle on the 3D menu!)
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -1)
    ]);
    this.pointerLine = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.78 })
    );
    this.pointerLine.frustumCulled = false;
    this.pointerLine.visible = false;

    this.pointerDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.014, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.96 })
    );
    this.pointerDot.renderOrder = 999;
    this.pointerDot.visible = false;

    this.pointerDotHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.017, 0.025, 20),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        depthTest: false,
        transparent: true,
        opacity: 0.85
      })
    );
    this.pointerDotHalo.renderOrder = 998;
    this.pointerDot.add(this.pointerDotHalo);

    // Left hand glowing Ice Spell orb + road target reticle
    this.leftIceOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.026, 0),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
    );
    this.leftIceOrb.visible = false;

    const aimGeo = new THREE.RingGeometry(0.045, 0.062, 24);
    aimGeo.rotateX(-Math.PI / 2);
    this.leftAimRing = new THREE.Mesh(
      aimGeo,
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85
      })
    );
    this.leftAimRing.visible = false;

    this._dir = new THREE.Vector3();
    this._quat = new THREE.Quaternion();

    this.markersGroup.add(this.cursorMesh, this.anchorRing);
    this.scene.add(
      this.markersGroup,
      this.pointerLine,
      this.pointerDot,
      this.leftIceOrb,
      this.leftAimRing
    );
  }

  setIceReady(ready) {
    this.iceReadyVisual = ready;
    if (!ready) {
      this.leftIceOrb.visible = false;
      this.leftAimRing.visible = false;
    }
  }

  updatePointerVisual(hitWorldPoint, isHoveringButton, cameraPos = null) {
    if (!this.pointerActive) {
      this.hidePointer();
      return;
    }

    const endPt = hitWorldPoint
      ? hitWorldPoint
      : this.pointerOrigin.clone().addScaledVector(this.pointerDir, 1.4);

    // Update laser line endpoints
    const attr = this.pointerLine.geometry.getAttribute('position');
    attr.setXYZ(0, this.pointerOrigin.x, this.pointerOrigin.y, this.pointerOrigin.z);
    attr.setXYZ(1, endPt.x, endPt.y, endPt.z);
    attr.needsUpdate = true;
    this.pointerLine.visible = true;

    if (hitWorldPoint) {
      this.pointerDot.visible = true;
      this.pointerDot.position.copy(hitWorldPoint);
      if (cameraPos) {
        this.pointerDot.lookAt(cameraPos);
      }
      const dotColor = this.pinching ? 0x22c58b : isHoveringButton ? 0xfacc15 : 0xffffff;
      this.pointerDot.material.color.setHex(dotColor);
      this.pointerDotHalo.material.color.setHex(isHoveringButton ? 0xfacc15 : 0x38bdf8);
      const sc = this.pinching ? 1.35 : isHoveringButton ? 1.18 : 0.9;
      this.pointerDot.scale.setScalar(sc);
    } else {
      this.pointerDot.visible = false;
    }
  }

  hidePointer() {
    this.pointerLine.visible = false;
    this.pointerDot.visible = false;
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
    this.leftAimRing.visible = false;
    this.hidePointer();
    this.handDetected = false;
    this.leftDetected = false;
    this.pointerActive = false;
  }

  update(frame, refSpace, session, dt, menuMode = false) {
    this.pinchClicked = false;
    this.pointerActive = false;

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

    // --- LEFT HAND (only used for Ice Spell during active gameplay) ---
    if (leftSource && !menuMode) {
      const lIdx = leftSource.hand.get('index-finger-tip');
      const lKnuckle =
        leftSource.hand.get('index-finger-phalanx-proximal') ||
        leftSource.hand.get('index-finger-metacarpal') ||
        leftSource.hand.get('wrist');
      const lThumb = leftSource.hand.get('thumb-tip');

      const lIdxPose = lIdx ? frame.getJointPose(lIdx, refSpace) : null;
      const lKnucklePose = lKnuckle ? frame.getJointPose(lKnuckle, refSpace) : null;
      const lThumbPose = lThumb ? frame.getJointPose(lThumb, refSpace) : null;

      if (lIdxPose) {
        const p = lIdxPose.transform.position;
        const velZ = this.leftDetected && dt > 0 ? (p.z - this.leftPrevZ) / dt : 0;
        this.leftPrevZ = p.z;
        this.leftDetected = true;
        this.leftTipPos.set(p.x, p.y, p.z);

        if (lKnucklePose) {
          const kp = lKnucklePose.transform.position;
          this.leftKnucklePos.set(kp.x, kp.y, kp.z);
          this._dir.subVectors(this.leftTipPos, this.leftKnucklePos).normalize();
          const planeY = this.tableY - 0.02;
          if (this._dir.y < -0.06) {
            const t = (planeY - this.leftTipPos.y) / this._dir.y;
            if (t > 0.02 && t < 3.5) {
              this.leftAimPoint.copy(this.leftTipPos).addScaledVector(this._dir, t);
              this.leftAimValid = true;
            } else {
              this.leftAimPoint.set(p.x, planeY, p.z - 0.45);
              this.leftAimValid = true;
            }
          } else {
            this.leftAimPoint.set(p.x + this._dir.x * 0.65, planeY, p.z + this._dir.z * 0.65);
            this.leftAimValid = true;
          }
        } else {
          this.leftAimPoint.set(p.x, this.tableY - 0.02, p.z - 0.45);
          this.leftAimValid = true;
        }

        if (this.iceReadyVisual) {
          this.leftIceOrb.visible = true;
          this.leftIceOrb.position.copy(this.leftTipPos);
          this.leftIceOrb.rotation.y += dt * 4.2;
          this.leftIceOrb.rotation.x += dt * 2.4;

          this.leftAimRing.visible = this.leftAimValid;
          this.leftAimRing.position.set(
            this.leftAimPoint.x,
            this.tableY - 0.012,
            this.leftAimPoint.z
          );
        } else {
          this.leftIceOrb.visible = false;
          this.leftAimRing.visible = false;
        }

        const swungForward = velZ < -0.52;
        let isLPinch = false;
        if (lThumbPose) {
          const tp = lThumbPose.transform.position;
          isLPinch = Math.hypot(p.x - tp.x, p.y - tp.y, p.z - tp.z) < 0.03;
        }
        const lPinchEdge = isLPinch && !this.leftPinching;
        this.leftPinching = isLPinch;

        if (
          this.iceReadyVisual &&
          (swungForward || lPinchEdge) &&
          nowMs - this.lastIceCastMs > 450
        ) {
          this.lastIceCastMs = nowMs;
          this.onIceCast(this.leftAimPoint.clone());
        }
      } else {
        this.leftDetected = false;
        this.leftIceOrb.visible = false;
        this.leftAimRing.visible = false;
      }
    } else {
      this.leftDetected = false;
      this.leftIceOrb.visible = false;
      this.leftAimRing.visible = false;
    }

    // --- RIGHT HAND (fallback to left if right absent) ---
    const steerSource = rightSource || leftSource;
    if (!steerSource) {
      this.handDetected = false;
      this.markersGroup.visible = false;
      this.hidePointer();
      return;
    }

    const indexTipSpace = steerSource.hand.get('index-finger-tip');
    const thumbTipSpace = steerSource.hand.get('thumb-tip');
    const wristSpace = steerSource.hand.get('wrist');
    const midMetaSpace =
      steerSource.hand.get('middle-finger-metacarpal') || wristSpace;

    if (!indexTipSpace) {
      this.handDetected = false;
      this.markersGroup.visible = false;
      this.hidePointer();
      return;
    }

    const indexPose = frame.getJointPose(indexTipSpace, refSpace);
    const thumbPose = thumbTipSpace ? frame.getJointPose(thumbTipSpace, refSpace) : null;
    const palmPose = midMetaSpace ? frame.getJointPose(midMetaSpace, refSpace) : null;

    if (!indexPose) {
      this.handDetected = false;
      this.markersGroup.visible = false;
      this.hidePointer();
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

    // Compute pinch edge (used for clicking buttons on 3D Game Over / Shop menus!)
    let isPinchNow = false;
    if (thumbPose) {
      const tp = thumbPose.transform.position;
      const dist = Math.hypot(ip.x - tp.x, ip.y - tp.y, ip.z - tp.z);
      isPinchNow = dist < 0.032; // Slightly generous so clicking feels super crisp!
    }
    if (isPinchNow && !this.pinching && nowMs - this.lastPinchMs > 280) {
      this.pinchClicked = true;
      this.lastPinchMs = nowMs;
    }
    this.pinching = isPinchNow;

    // --- MENU MODE: Build smooth distant laser pointer ray (hide tabletop ring!) ---
    if (menuMode) {
      this.markersGroup.visible = false;
      const rayPose = steerSource.targetRaySpace
        ? frame.getPose(steerSource.targetRaySpace, refSpace)
        : null;

      if (rayPose) {
        const rp = rayPose.transform.position;
        const ro = rayPose.transform.orientation;
        this._rawOrigin.set(rp.x, rp.y, rp.z);
        this._quat.set(ro.x, ro.y, ro.z, ro.w);
        this._rawDir.set(0, 0, -1).applyQuaternion(this._quat).normalize();
      } else if (palmPose) {
        const pp = palmPose.transform.position;
        this._rawOrigin.set(pp.x, pp.y, pp.z);
        this._rawDir.copy(this.tipPos).sub(this._rawOrigin).normalize();
      } else {
        this._rawOrigin.copy(this.tipPos);
        this._rawDir.set(0, 0, -1);
      }

      if (!this.pointerActive) {
        this.pointerOrigin.lerp(this._rawOrigin, Math.min(1, dt * 16));
        this.pointerDir.lerp(this._rawDir, Math.min(1, dt * 14)).normalize();
      }
      this.pointerRay.set(this.pointerOrigin, this.pointerDir);
      this.pointerActive = true;
      return;
    }

    // --- GAMEPLAY MODE: Hide menu laser, show tabletop steering cursor ---
    this.hidePointer();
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
    const tappedDown =
      this.relY < this.slideDepth ||
      (velY < -0.22 && this.relY < 0.015);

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
