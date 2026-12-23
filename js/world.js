import * as THREE from '../vendor/three.module.js?v=13';
import { buildCharacterMesh, buildPetMesh } from './catalog.js?v=13';

export const LANE_WIDTH = 2.35;
export const LANE_X = [-LANE_WIDTH, 0, LANE_WIDTH];
export const CHUNK_LENGTH = 12;
export const NUM_CHUNKS = 5;

const BOARD_WIDTH = 16.4;
const BOARD_BACK_Z = -30;
const BOARD_FRONT_Z = 5.5;

const COTTAGE_COLORS = [
  0xb23a48, // festive cranberry
  0x2d6a4f, // pine green
  0x8d5b4c, // cozy timber
  0xede7dc, // warm snow cream
  0x3b607e, // winter slate
  0xc87d55  // gingerbread
];

const GIFT_PALETTES = [
  { box: 0xe63946, ribbon: 0xffd166 },
  { box: 0x22c58b, ribbon: 0xffffff },
  { box: 0x38bdf8, ribbon: 0xf8fafc },
  { box: 0xf59e0b, ribbon: 0xb91c1c }
];

export class ChristmasBoardWorld {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    // Local clipping planes for compact tabletop "board game" edges in MR
    this.clipBack = new THREE.Plane(new THREE.Vector3(0, 0, 1), -BOARD_BACK_Z);
    this.clipFront = new THREE.Plane(new THREE.Vector3(0, 0, -1), BOARD_FRONT_Z);
    this.boardClips = []; // toggled on in tabletop MR mode

    // Shared materials (low-poly, flat-shaded, guaranteed Quest 3 Adreno WebGL compatibility)
    this.mats = {
      road: new THREE.MeshLambertMaterial({ color: 0x4b5c6e }),
      snow: new THREE.MeshLambertMaterial({ color: 0xf4f8fc }),
      snowShade: new THREE.MeshLambertMaterial({ color: 0xdbe7f3 }),
      stripe: new THREE.MeshLambertMaterial({ color: 0xe6f2ff }),
      curb: new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }),
      woodDark: new THREE.MeshLambertMaterial({ color: 0x4a2f22 }),
      woodTrim: new THREE.MeshLambertMaterial({ color: 0x6b442f }),
      roofSnow: new THREE.MeshLambertMaterial({ color: 0xf8fbff, flatShading: true }),
      windowGlow: new THREE.MeshBasicMaterial({ color: 0xffdf80 }),
      door: new THREE.MeshLambertMaterial({ color: 0x5c3424 }),
      trunk: new THREE.MeshLambertMaterial({ color: 0x5c3a21 }),
      pine: new THREE.MeshLambertMaterial({ color: 0x1f5f43, flatShading: true }),
      pineSnow: new THREE.MeshLambertMaterial({ color: 0xeef5fc, flatShading: true }),
      baubleRed: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      baubleGold: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
      lampPole: new THREE.MeshLambertMaterial({ color: 0x293545 }),
      lampGlow: new THREE.MeshBasicMaterial({ color: 0xfff0b3 }),
      candyRed: new THREE.MeshLambertMaterial({ color: 0xdc2626 }),
      candyWhite: new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
      reindeerBody: new THREE.MeshLambertMaterial({ color: 0x8b5a2b, flatShading: true }),
      reindeerLight: new THREE.MeshLambertMaterial({ color: 0xb68150, flatShading: true }),
      antler: new THREE.MeshLambertMaterial({ color: 0x52341c }),
      rudolphNose: new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
      sleighRed: new THREE.MeshLambertMaterial({ color: 0xb91c1c, flatShading: true }),
      sleighGold: new THREE.MeshLambertMaterial({ color: 0xf5b82e }),
      santaRed: new THREE.MeshLambertMaterial({ color: 0xd62828 }),
      santaWhite: new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
      santaSkin: new THREE.MeshLambertMaterial({ color: 0xf6c9a0 }),
      santaBelt: new THREE.MeshLambertMaterial({ color: 0x1e293b }),
      santaGold: new THREE.MeshLambertMaterial({ color: 0xf5b82e }),
      sackGreen: new THREE.MeshLambertMaterial({ color: 0x2d6a4f })
    };

    this.cottageMats = COTTAGE_COLORS.map(
      (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true })
    );
    this.giftBoxMats = GIFT_PALETTES.map(
      (p) => new THREE.MeshLambertMaterial({ color: p.box, flatShading: true })
    );
    this.giftRibbonMats = GIFT_PALETTES.map(
      (p) => new THREE.MeshLambertMaterial({ color: p.ribbon })
    );

    // Shared geometries
    this.geos = {
      box: new THREE.BoxGeometry(1, 1, 1),
      pineCone: new THREE.ConeGeometry(0.95, 1.85, 6),
      roofCone: new THREE.ConeGeometry(1, 1, 4),
      bauble: new THREE.SphereGeometry(0.14, 6, 5),
      particle: new THREE.OctahedronGeometry(0.12, 0),
      nose: new THREE.SphereGeometry(0.14, 8, 6)
    };
    this.geos.roofCone.rotateY(Math.PI / 4);

    // Build tabletop wooden board-game frame
    this.boardFrame = this.buildBoardFrame();
    this.root.add(this.boardFrame);

    // Falling snow particle system
    this.snowSystem = this.buildFallingSnow();
    this.root.add(this.snowSystem);

    // Active sky-lightning strikes for Ice Spell
    this.lightningBolts = [];

    // Active gifts tossed from Santa into passing cottage roofs + rising hearts
    this.flyingGifts = [];
    this.floatingHearts = [];
    this.giftTossTimer = 1.6;
    this.tossSide = -1;
    this.geos.heart = this.buildHeartGeometry();
    this.mats.heart = new THREE.MeshBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 1 });

    // World chunks, pools, runner & companion pet
    this.chunks = [];
    this.particlePool = [];
    this.characterId = 'classic_santa';
    this.petId = null;
    this.runner = buildCharacterMesh(THREE, this.mats, this.characterId);
    this.root.add(this.runner);
    this.pet = null;

    const shadowGeo = new THREE.CircleGeometry(0.56, 12);
    shadowGeo.rotateX(-Math.PI / 2);
    this.runnerShadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.25, depthWrite: false })
    );
    this.runnerShadow.position.y = 0.035;
    this.root.add(this.runnerShadow);

    this.runnerState = {
      x: 0,
      targetX: 0,
      lane: 0,
      y: 0,
      vy: 0,
      grounded: true,
      sliding: false,
      slideTimer: 0,
      stridePhase: 0,
      squash: 1
    };

    // 3D in-world Game Over Sign & Restart Button (always visible in Quest 3 MR!)
    this.gameOverBoard = this.buildGameOverBoard();
    this.gameOverBoard.visible = false;
    this.root.add(this.gameOverBoard);

    this.distance = 0;
    this.currentScore = 0;
    this.mode = 'preview';
    this.initChunks();
    this.initParticlePool();
  }

  buildHeartGeometry() {
    const s = new THREE.Shape();
    s.moveTo(0, -0.32);
    s.bezierCurveTo(0.45, -0.02, 0.45, 0.36, 0.2, 0.36);
    s.bezierCurveTo(0.08, 0.36, 0, 0.26, 0, 0.18);
    s.bezierCurveTo(0, 0.26, -0.08, 0.36, -0.2, 0.36);
    s.bezierCurveTo(-0.45, 0.36, -0.45, -0.02, 0, -0.32);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2
    });
    geo.center();
    return geo;
  }

  spawnLightningStrike(targetX, targetZ) {
    const g = new THREE.Group();
    const boltMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 1
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65
    });

    // Jagged multi-segment lightning bolt dropping from the sky onto the target spot
    let cx = targetX;
    let cy = 14.5;
    let cz = targetZ;
    const segments = 6;
    const stepY = cy / segments;

    for (let i = 0; i < segments; i++) {
      const nextX = i === segments - 1 ? targetX : targetX + (Math.random() - 0.5) * 1.9;
      const nextY = cy - stepY;
      const nextZ = i === segments - 1 ? targetZ : targetZ + (Math.random() - 0.5) * 1.2;

      const start = new THREE.Vector3(cx, cy, cz);
      const end = new THREE.Vector3(nextX, nextY, nextZ);
      const dir = new THREE.Vector3().subVectors(end, start);
      const len = dir.length();

      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, len, 5), boltMat);
      seg.position.copy(start).addScaledVector(dir, 0.5);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      g.add(seg);

      const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, len, 5), glowMat);
      halo.position.copy(seg.position);
      halo.quaternion.copy(seg.quaternion);
      g.add(halo);

      cx = nextX;
      cy = nextY;
      cz = nextZ;
    }

    // Expanding ground frost shockwave ring
    const ringGeo = new THREE.RingGeometry(0.6, 1.05, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(targetX, 0.14, targetZ);
    g.add(ring);

    this.root.add(g);
    this.lightningBolts.push({ group: g, boltMat, glowMat, ring, ringMat, life: 0.46, maxLife: 0.46 });
  }

  buildBoardFrame() {
    // Frame removed so the snowy village floats cleanly on the table in MR
    return new THREE.Group();
  }

  buildFallingSnow() {
    const count = 150;
    const positions = new Float32Array(count * 3);
    this.snowSpeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * BOARD_WIDTH;
      positions[i * 3 + 1] = Math.random() * 10;
      positions[i * 3 + 2] = BOARD_BACK_Z + Math.random() * (BOARD_FRONT_Z - BOARD_BACK_Z);
      this.snowSpeeds[i] = 1.2 + Math.random() * 1.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    // Soft circular snowflake sprite so particles look like delicate snow instead of white blocks
    const texCanvas = document.createElement('canvas');
    texCanvas.width = 32;
    texCanvas.height = 32;
    const tctx = texCanvas.getContext('2d');
    const grad = tctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    tctx.fillStyle = grad;
    tctx.fillRect(0, 0, 32, 32);
    const snowTex = new THREE.CanvasTexture(texCanvas);

    // Note: PointsMaterial.size is in world-space meters (ignores root.scale),
    // so applyPlacement() sets a tiny size (0.014m) in Quest 3 tabletop MR mode!
    this.snowMaterial = new THREE.PointsMaterial({
      color: 0xffffff,
      map: snowTex,
      size: 0.24,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      sizeAttenuation: true
    });
    return new THREE.Points(geo, this.snowMaterial);
  }

  buildSantaRunner() {
    const g = new THREE.Group();
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    const cheekMat = new THREE.MeshBasicMaterial({ color: 0xf28482 });
    const sackMat = new THREE.MeshLambertMaterial({ color: 0x8d5524, flatShading: true });

    // Jolly rounded torso (layered coat)
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.78, 8), this.mats.santaRed);
    torso.position.y = 1.02;
    g.add(torso);

    // Fluffy white coat hem + front fur strip + collar
    const furHem = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.46, 0.16, 8), this.mats.santaWhite);
    furHem.position.y = 0.68;
    const furStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.74, 0.1), this.mats.santaWhite);
    furStrip.position.set(0, 1.02, -0.36);
    const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.085, 6, 10), this.mats.santaWhite);
    furCollar.rotation.x = Math.PI / 2;
    furCollar.position.y = 1.42;
    g.add(furHem, furStrip, furCollar);

    // Wide leather belt + gleaming gold buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.415, 0.425, 0.13, 8), this.mats.santaBelt);
    belt.position.y = 0.94;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.17, 0.09), this.mats.santaGold);
    buckle.position.set(0, 0.94, -0.4);
    const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.1), this.mats.santaBelt);
    buckleInner.position.set(0, 0.94, -0.41);
    g.add(belt, buckle, buckleInner);

    // Detailed bulging toy sack on Santa's back with peeking gift & candy cane!
    const sackGroup = new THREE.Group();
    sackGroup.position.set(0, 1.12, 0.36);
    sackGroup.rotation.x = 0.14;
    const sackBody = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), sackMat);
    sackBody.scale.set(1.05, 1.15, 0.85);
    const sackTie = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.12, 7), this.mats.santaGold);
    sackTie.position.y = 0.34;
    const peekGift = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), this.giftBoxMats[1]);
    peekGift.position.set(-0.14, 0.45, 0.04);
    peekGift.rotation.set(0.2, 0.5, 0.15);
    const peekGift2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), this.giftBoxMats[2]);
    peekGift2.position.set(0.16, 0.42, -0.02);
    peekGift2.rotation.set(-0.15, 0.3, -0.2);
    const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 6), this.mats.candyRed);
    cane.position.set(0.04, 0.56, 0.1);
    cane.rotation.z = 0.32;
    sackGroup.add(sackBody, sackTie, peekGift, peekGift2, cane);
    g.add(sackGroup);

    // Sculpted stylized head (rounded-box cranium, ear tufts, sideburns, golden spectacles)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.68, 0);

    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.44), this.mats.santaSkin);
    const facePlane = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.36, 0.1), this.mats.santaSkin);
    facePlane.position.set(0, -0.01, -0.2);
    headGroup.add(cranium, facePlane);

    // Sideburns, ears & cheerful white eyebrows
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.1), this.mats.santaSkin);
      ear.position.set(sx * 0.25, 0.0, 0.0);
      const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.16), this.mats.santaWhite);
      sideburn.position.set(sx * 0.22, -0.05, -0.14);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.042, 0.05), this.mats.santaWhite);
      brow.position.set(sx * 0.1, 0.1, -0.255);
      brow.rotation.z = sx * 0.18;

      // Twinkling eye + highlight speck
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.04), eyeMat);
      eye.position.set(sx * 0.095, 0.035, -0.255);
      const glint = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.045), this.mats.santaWhite);
      glint.position.set(sx * 0.082, 0.048, -0.258);

      // Rosy sculpted cheek
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.065, 0.05), cheekMat);
      cheek.position.set(sx * 0.14, -0.04, -0.245);

      // Round golden spectacles rim
      const lensRim = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 6, 12), this.mats.santaGold);
      lensRim.position.set(sx * 0.095, 0.03, -0.268);

      headGroup.add(ear, sideburn, brow, eye, glint, cheek, lensRim);
    }

    // Spectacles bridge & rosy button nose
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.018, 0.02), this.mats.santaGold);
    bridge.position.set(0, 0.035, -0.27);
    const nose = new THREE.Mesh(new THREE.DodecahedronGeometry(0.058, 0), cheekMat);
    nose.scale.set(1.15, 0.9, 1.0);
    nose.position.set(0, -0.02, -0.285);
    headGroup.add(bridge, nose);

    // Swept handlebar mustache
    for (const sx of [-1, 1]) {
      const stacheInner = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.09), this.mats.santaWhite);
      stacheInner.position.set(sx * 0.075, -0.08, -0.26);
      stacheInner.rotation.z = -sx * 0.22;
      const stacheCurl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.08), this.mats.santaWhite);
      stacheCurl.position.set(sx * 0.16, -0.065, -0.245);
      stacheCurl.rotation.z = sx * 0.35;
      headGroup.add(stacheInner, stacheCurl);
    }

    // Full sculpted layered beard framing the jaw
    const beardBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.3), this.mats.santaWhite);
    beardBack.position.set(0, -0.17, -0.08);
    const beardMid = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.22), this.mats.santaWhite);
    beardMid.position.set(0, -0.24, -0.16);
    const beardTip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.24, 6), this.mats.santaWhite);
    beardTip.rotation.x = Math.PI;
    beardTip.position.set(0, -0.4, -0.2);
    headGroup.add(beardBack, beardMid, beardTip);

    // Hair tuft at back of head so Santa looks great from behind in gameplay!
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.12), this.mats.santaWhite);
    backHair.position.set(0, -0.06, 0.21);
    headGroup.add(backHair);

    // Floppy two-segment classic Santa hat with fluffy pom-pom
    const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 6, 12), this.mats.santaWhite);
    hatBrim.rotation.x = Math.PI / 2;
    hatBrim.position.y = 0.2;
    const hatBase = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.44, 8), this.mats.santaRed);
    hatBase.position.set(0, 0.38, 0.04);
    hatBase.rotation.x = 0.28;
    const hatTail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 6), this.mats.santaRed);
    hatTail.position.set(0.11, 0.5, 0.23);
    hatTail.rotation.set(1.18, 0, -0.48);
    const pom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), this.mats.santaWhite);
    pom.position.set(0.18, 0.41, 0.41);
    headGroup.add(hatBrim, hatBase, hatTail, pom);
    g.add(headGroup);

    // Articulated two-segment winter coat arms (shoulder puff + tapered sleeve + elbow bend + fur cuff + thumbed mitten)
    const buildArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.45, 1.34, 0);

      // Rounded coat shoulder puff
      const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.145, 0), this.mats.santaRed);
      shoulder.scale.set(1.05, 0.95, 1.0);
      pivot.add(shoulder);

      // Upper sleeve
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.28, 7), this.mats.santaRed);
      upper.position.set(side * 0.04, -0.16, 0.01);
      upper.rotation.z = side * 0.18;
      pivot.add(upper);

      // Bent forearm group
      const forearmGroup = new THREE.Group();
      forearmGroup.position.set(side * 0.07, -0.29, 0.0);
      forearmGroup.rotation.x = -0.58; // Natural athletic runner bend!

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.088, 0.26, 7), this.mats.santaRed);
      forearm.position.y = -0.11;
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.036, 6, 10), this.mats.santaWhite);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.23;

      // Sculpted mitten + thumb
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.12), this.mats.santaBelt);
      palm.position.y = -0.32;
      const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.06), this.mats.santaBelt);
      thumb.position.set(-side * 0.085, -0.29, -0.02);
      thumb.rotation.z = -side * 0.45;

      forearmGroup.add(forearm, cuff, palm, thumb);
      pivot.add(forearmGroup);
      return pivot;
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    g.add(leftArm, rightArm);

    // Legs with fur-cuffed boots
    const legGeo = new THREE.CylinderGeometry(0.11, 0.105, 0.48, 6);
    legGeo.translate(0, -0.24, 0);
    const leftLeg = new THREE.Mesh(legGeo, this.mats.santaRed);
    leftLeg.position.set(-0.18, 0.66, 0);
    const rightLeg = new THREE.Mesh(legGeo, this.mats.santaRed);
    rightLeg.position.set(0.18, 0.66, 0);

    const bootCuffGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.08, 6);
    const bootGeo = new THREE.BoxGeometry(0.24, 0.2, 0.36);

    const lBootCuff = new THREE.Mesh(bootCuffGeo, this.mats.santaWhite);
    lBootCuff.position.y = -0.46;
    const rBootCuff = new THREE.Mesh(bootCuffGeo, this.mats.santaWhite);
    rBootCuff.position.y = -0.46;
    const lBoot = new THREE.Mesh(bootGeo, this.mats.santaBelt);
    lBoot.position.set(0, -0.56, -0.05);
    const rBoot = new THREE.Mesh(bootGeo, this.mats.santaBelt);
    rBoot.position.set(0, -0.56, -0.05);
    leftLeg.add(lBootCuff, lBoot);
    rightLeg.add(rBootCuff, rBoot);
    g.add(leftLeg, rightLeg);

    g.userData = { leftArm, rightArm, leftLeg, rightLeg, pom };
    return g;
  }

  setCharacter(id) {
    this.characterId = id || 'classic_santa';
    const prevPos = this.runner.position.clone();
    const prevRot = this.runner.rotation.clone();
    this.root.remove(this.runner);
    this.runner = buildCharacterMesh(THREE, this.mats, this.characterId);
    this.runner.position.copy(prevPos);
    this.runner.rotation.copy(prevRot);
    this.root.add(this.runner);
  }

  setPet(id) {
    this.petId = id || null;
    if (this.pet) {
      this.root.remove(this.pet);
      this.pet = null;
    }
    if (this.petId) {
      this.pet = buildPetMesh(THREE, this.mats, this.petId);
      if (this.pet) {
        this.pet.position.set(this.runnerState.x + 1.15, 0, 0.35);
        this.root.add(this.pet);
      }
    }
  }

  buildGameOverBoard() {
    const g = new THREE.Group();
    g.position.set(0, 4.4, -3.2);

    this.goCanvas = document.createElement('canvas');
    this.goCanvas.width = 512;
    this.goCanvas.height = 384;
    this.goCtx = this.goCanvas.getContext('2d');
    this.goTexture = new THREE.CanvasTexture(this.goCanvas);

    this.goPanelMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(8.6, 6.45),
      new THREE.MeshBasicMaterial({ map: this.goTexture, transparent: true, side: THREE.DoubleSide })
    );
    g.add(this.goPanelMesh);

    this._raycaster = new THREE.Raycaster();
    this._goLastHover = null;
    this._goLastState = { score: 0, gifts: 0, best: 0, heightLabel: '0 cm' };

    // Canvas-pixel rects for exact 1:1 UV raycast hit testing
    this.goRects = [
      { action: 'restart', x: 36, y: 192, w: 232, h: 68 },
      { action: 'shop', x: 284, y: 192, w: 192, h: 68 },
      { action: 'height_down', x: 36, y: 278, w: 134, h: 52 },
      { action: 'height_up', x: 342, y: 278, w: 134, h: 52 }
    ];

    // Also build the 3D Holiday Shop board right inside the same MR coordinate frame
    this.shopBoard = this.buildShopBoard();
    this.shopBoard.visible = false;
    this.root.add(this.shopBoard);

    this.updateGameOverBoard(0, 0, 0, '0 cm', null);
    return g;
  }

  _roundRect(ctx, x, y, rw, rh, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + rw - r, y);
    ctx.quadraticCurveTo(x + rw, y, x + rw, y + r);
    ctx.lineTo(x + rw, y + rh - r);
    ctx.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh);
    ctx.lineTo(x + r, y + rh);
    ctx.quadraticCurveTo(x, y + rh, x, y + rh - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  updateGameOverBoard(score, gifts, best, heightLabel = '0 cm', hovered = null) {
    this._goLastState = { score, gifts, best, heightLabel };
    this._goLastHover = hovered;

    const ctx = this.goCtx;
    const w = this.goCanvas.width;
    const h = this.goCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(15, 25, 38, 0.94)';
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
    ctx.lineWidth = 6;
    this._roundRect(ctx, 12, 12, w - 24, h - 24, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', w / 2, 74);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('SCORE', 112, 120);
    ctx.fillText('GIFTS', w / 2, 120);
    ctx.fillText('BEST', w - 112, 120);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillText(String(score), 112, 160);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(String(gifts), w / 2, 160);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText(String(best), w - 112, 160);

    const drawBtn = (x, y, bw, bh, r, fill, text, textColor, isHover) => {
      ctx.fillStyle = fill;
      this._roundRect(ctx, x, y, bw, bh, r);
      ctx.fill();
      if (isHover) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      ctx.fillStyle = textColor;
      ctx.font = bh >= 60 ? '800 26px system-ui, sans-serif' : '700 22px system-ui, sans-serif';
      ctx.fillText(text, x + bw / 2, y + bh / 2 + 9);
    };

    drawBtn(36, 192, 232, 68, 16, hovered === 'restart' ? '#ffd166' : '#f5b82e', 'PLAY AGAIN', '#141921', hovered === 'restart');
    drawBtn(284, 192, 192, 68, 16, hovered === 'shop' ? '#7dd3fc' : '#38bdf8', 'SHOP', '#082032', hovered === 'shop');
    drawBtn(36, 278, 134, 52, 12, hovered === 'height_down' ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.16)', '− DOWN', '#f8fafc', hovered === 'height_down');
    drawBtn(342, 278, 134, 52, 12, hovered === 'height_up' ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.16)', '+ UP', '#f8fafc', hovered === 'height_up');

    ctx.fillStyle = '#fde68a';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(`HT: ${heightLabel}`, w / 2, 312);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('Aim dot at a button & PINCH to click', w / 2, 354);

    this.goTexture.needsUpdate = true;
  }

  setGameOverHover(action) {
    if (action !== this._goLastHover) {
      const s = this._goLastState;
      this.updateGameOverBoard(s.score, s.gifts, s.best, s.heightLabel, action);
    }
  }

  raycastGameOver(ray) {
    if (!this.gameOverBoard.visible || !ray) return null;
    this.goPanelMesh.updateWorldMatrix(true, false);
    this._raycaster.ray.copy(ray);
    const hits = this._raycaster.intersectObject(this.goPanelMesh, false);
    if (!hits.length || !hits[0].uv) return null;

    const uv = hits[0].uv;
    const px = uv.x * this.goCanvas.width;
    const py = (1 - uv.y) * this.goCanvas.height;
    let action = null;
    for (const r of this.goRects) {
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        action = r.action;
        break;
      }
    }
    return { hitPoint: hits[0].point.clone(), action };
  }

  // --- Native 3D Holiday Shop Board for Meta Quest 3 MR pinch-to-click ---
  buildShopBoard() {
    const g = new THREE.Group();
    g.position.set(0, 4.6, -2.6);

    this.shopCanvas = document.createElement('canvas');
    this.shopCanvas.width = 640;
    this.shopCanvas.height = 460;
    this.shopCtx = this.shopCanvas.getContext('2d');
    this.shopTexture = new THREE.CanvasTexture(this.shopCanvas);

    this.shopPanelMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(10.2, 7.33),
      new THREE.MeshBasicMaterial({ map: this.shopTexture, transparent: true, side: THREE.DoubleSide })
    );
    g.add(this.shopPanelMesh);

    this.shopRects = [];
    this._shopLastHover = null;
    this._shopLastData = null;
    return g;
  }

  updateShopBoard(data, hovered = null) {
    this._shopLastData = data;
    this._shopLastHover = hovered;
    const { tab, page, items, totalPages, bank, unlocked, equippedId } = data;

    const ctx = this.shopCtx;
    const w = this.shopCanvas.width;
    const h = this.shopCanvas.height;
    ctx.clearRect(0, 0, w, h);
    this.shopRects = [];

    // Card backdrop
    ctx.fillStyle = 'rgba(12, 20, 32, 0.96)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 6;
    this._roundRect(ctx, 10, 10, w - 20, h - 20, 26);
    ctx.fill();
    ctx.stroke();

    // Header
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('HOLIDAY SHOP', 34, 58);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(`GIFTS: ${bank}`, w - 34, 58);

    // Tabs
    const drawTab = (action, x, y, tw, th, label, active) => {
      this.shopRects.push({ action, x, y, w: tw, h: th });
      ctx.fillStyle = active ? '#38bdf8' : 'rgba(255,255,255,0.12)';
      this._roundRect(ctx, x, y, tw, th, 12);
      ctx.fill();
      if (hovered === action) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.fillStyle = active ? '#082032' : '#e2e8f0';
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + tw / 2, y + th / 2 + 6);
    };
    drawTab('tab_chars', 34, 78, 276, 44, 'CHARACTERS (10)', tab === 'chars');
    drawTab('tab_pets', 330, 78, 276, 44, 'PETS (6)', tab === 'pets');

    // 4 visible cards (2x2 grid)
    items.forEach((item, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx = 34 + col * 296;
      const cy = 138 + row * 124;
      const cw = 276;
      const ch = 110;
      const isOwned = unlocked.includes(item.id);
      const isEq = equippedId === item.id;
      const canBuy = bank >= item.price;
      const action = `item:${item.id}`;
      this.shopRects.push({ action, x: cx, y: cy, w: cw, h: ch });

      ctx.fillStyle = isEq ? 'rgba(34,197,139,0.22)' : 'rgba(255,255,255,0.08)';
      this._roundRect(ctx, cx, cy, cw, ch, 14);
      ctx.fill();
      ctx.strokeStyle = hovered === action ? '#ffffff' : isEq ? '#22c58b' : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = hovered === action ? 4 : 2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '32px system-ui, sans-serif';
      ctx.fillText(item.icon, cx + 14, cy + 52);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.fillText(item.name, cx + 62, cy + 36);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 12px system-ui, sans-serif';
      ctx.fillText(item.desc.slice(0, 28), cx + 62, cy + 56);

      const pillLabel = isEq
        ? tab === 'chars' ? 'EQUIPPED' : 'REMOVE'
        : isOwned
        ? 'EQUIP'
        : `BUY · ${item.price}`;
      ctx.fillStyle = isEq ? '#22c58b' : isOwned ? '#38bdf8' : canBuy ? '#f5b82e' : 'rgba(255,255,255,0.16)';
      this._roundRect(ctx, cx + 62, cy + 68, 194, 30, 8);
      ctx.fill();
      ctx.fillStyle = isEq || isOwned || canBuy ? '#0b1620' : '#94a3b8';
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pillLabel, cx + 62 + 97, cy + 88);
    });

    // Footer buttons: < PREV | BACK | NEXT >
    const drawFoot = (action, x, wBtn, label, fill, color) => {
      this.shopRects.push({ action, x, y: 392, w: wBtn, h: 46 });
      ctx.fillStyle = fill;
      this._roundRect(ctx, x, 392, wBtn, 46, 12);
      ctx.fill();
      if (hovered === action) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + wBtn / 2, 421);
    };

    drawFoot('prev', 34, 150, '< PREV', 'rgba(255,255,255,0.14)', '#f8fafc');
    drawFoot('back', 204, 232, 'BACK', '#f5b82e', '#141921');
    drawFoot('next', 456, 150, 'NEXT >', 'rgba(255,255,255,0.14)', '#f8fafc');

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Page ${page + 1} / ${totalPages}`, w / 2, 384);

    this.shopTexture.needsUpdate = true;
  }

  setShopHover(action) {
    if (action !== this._shopLastHover && this._shopLastData) {
      this.updateShopBoard(this._shopLastData, action);
    }
  }

  setShopBoardVisible(visible, data = null) {
    this.shopBoard.visible = visible;
    if (visible && data) {
      this.updateShopBoard(data, null);
    }
  }

  raycastShop(ray) {
    if (!this.shopBoard.visible || !ray) return null;
    this.shopPanelMesh.updateWorldMatrix(true, false);
    this._raycaster.ray.copy(ray);
    const hits = this._raycaster.intersectObject(this.shopPanelMesh, false);
    if (!hits.length || !hits[0].uv) return null;

    const uv = hits[0].uv;
    const px = uv.x * this.shopCanvas.width;
    const py = (1 - uv.y) * this.shopCanvas.height;
    let action = null;
    for (const r of this.shopRects) {
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        action = r.action;
        break;
      }
    }
    return { hitPoint: hits[0].point.clone(), action };
  }

  setGameOverVisible(visible, score = 0, gifts = 0, best = 0, heightLabel = '0 cm') {
    this.gameOverBoard.visible = visible;
    if (visible) {
      this.updateGameOverBoard(score, gifts, best, heightLabel, null);
    }
  }

  initParticlePool() {
    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(
        this.geos.particle,
        new THREE.MeshBasicMaterial({ color: 0xffd166 })
      );
      mesh.visible = false;
      this.root.add(mesh);
      this.particlePool.push({ mesh, vel: new THREE.Vector3(), life: 0, maxLife: 0.45 });
    }
  }

  spawnBurst(x, y, z, color = 0xffd166, count = 8) {
    let spawned = 0;
    for (const p of this.particlePool) {
      if (p.life > 0) continue;
      p.life = 0.42;
      p.maxLife = 0.42;
      p.mesh.visible = true;
      p.mesh.material.color.setHex(color);
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(1);
      const a = (spawned / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.0 + Math.random() * 2.5;
      p.vel.set(Math.cos(a) * spd, 2.2 + Math.random() * 3.0, Math.sin(a) * spd);
      spawned++;
      if (spawned >= count) break;
    }
  }

  initChunks() {
    for (const c of this.chunks) this.root.remove(c.group);
    this.chunks = [];

    for (let i = 0; i < NUM_CHUNKS; i++) {
      const chunk = this.createChunk(i >= 2);
      chunk.group.position.z = BOARD_FRONT_Z - CHUNK_LENGTH * 0.5 - i * CHUNK_LENGTH;
      this.root.add(chunk.group);
      this.chunks.push(chunk);
    }
  }

  reset() {
    this.distance = 0;
    this.currentScore = 0;
    this.runnerState.x = 0;
    this.runnerState.targetX = 0;
    this.runnerState.lane = 0;
    this.runnerState.y = 0;
    this.runnerState.vy = 0;
    this.runnerState.grounded = true;
    this.runnerState.sliding = false;
    this.runnerState.slideTimer = 0;
    this.runnerState.stridePhase = 0;
    this.runnerState.squash = 1;
    this.runner.position.set(0, 0, 0);
    this.runner.rotation.set(0, 0, 0);
    this.runner.scale.set(1, 1, 1);
    this.setGameOverVisible(false);

    for (const b of this.lightningBolts) this.root.remove(b.group);
    this.lightningBolts = [];

    for (const fg of this.flyingGifts) this.root.remove(fg.mesh);
    this.flyingGifts = [];

    for (const fh of this.floatingHearts) this.root.remove(fh.mesh);
    this.floatingHearts = [];

    this.giftTossTimer = 1.4;
    this._chunksSinceIce = 3;
    this._chunksSinceSlowMo = 6;

    for (const p of this.particlePool) {
      p.life = 0;
      p.mesh.visible = false;
    }
    this.initChunks();
  }

  setClipPlanesActive(active) {
    this.boardClips.length = 0;
    if (active) {
      this.boardClips.push(this.clipBack, this.clipFront);
    }
  }

  applyPlacement(mode, tableY = 0.72, centerX = 0, centerZ = -0.35) {
    this.mode = mode;
    if (mode === 'tabletop') {
      // Compact cozy Christmas board game right on the user's real table!
      this.root.scale.setScalar(0.056);
      this.root.position.set(centerX, tableY - 0.02, centerZ - 0.28);
      this.boardFrame.visible = true;
      if (this.snowMaterial) this.snowMaterial.size = 0.014;
      this.setClipPlanesActive(false);
    } else {
      // Desktop preview framing the whole snowy board game cleanly
      this.root.scale.setScalar(1.0);
      this.root.position.set(0, 0, 0);
      this.boardFrame.visible = true;
      if (this.snowMaterial) this.snowMaterial.size = 0.24;
      this.setClipPlanesActive(false);
    }
  }

  createChunk(withHazards = true) {
    const group = new THREE.Group();
    const dynamicItems = new THREE.Group();
    const cottages = [];
    group.add(dynamicItems);

    const roadW = LANE_WIDTH * 3 + 0.8;

    // Snow-frosted street surface
    const road = new THREE.Mesh(this.geos.box, this.mats.road);
    road.scale.set(roadW, 0.25, CHUNK_LENGTH);
    road.position.set(0, -0.125, 0);
    group.add(road);

    // Subtle snow edges on left & right shoulders
    for (const side of [-1, 1]) {
      const snowStrip = new THREE.Mesh(this.geos.box, this.mats.snowShade);
      snowStrip.scale.set(0.42, 0.05, CHUNK_LENGTH);
      snowStrip.position.set(side * (roadW * 0.5 - 0.2), 0.015, 0);
      group.add(snowStrip);
    }

    // Crisp icy lane dividers
    for (const divX of [-LANE_WIDTH * 0.5, LANE_WIDTH * 0.5]) {
      for (let d = -CHUNK_LENGTH * 0.35; d <= CHUNK_LENGTH * 0.35; d += 3.2) {
        const dash = new THREE.Mesh(this.geos.box, this.mats.stripe);
        dash.scale.set(0.14, 0.025, 1.5);
        dash.position.set(divX, 0.012, d);
        group.add(dash);
      }
    }

    // Snowy sidewalks, festive lamps, decorated pines & alpine cottages
    const swW = 4.2;
    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(this.geos.box, this.mats.snow);
      sw.scale.set(swW, 0.22, CHUNK_LENGTH);
      sw.position.set(side * (roadW * 0.5 + swW * 0.5), 0.09, 0);
      group.add(sw);

      // Lamp post
      const lz = side === -1 ? -2.8 : 2.8;
      const lx = side * (roadW * 0.5 + 0.55);
      const pole = new THREE.Mesh(this.geos.box, this.mats.lampPole);
      pole.scale.set(0.14, 3.2, 0.14);
      pole.position.set(lx, 1.75, lz);
      const bulb = new THREE.Mesh(this.geos.box, this.mats.lampGlow);
      bulb.scale.set(0.36, 0.36, 0.36);
      bulb.position.set(lx, 3.45, lz);
      group.add(pole, bulb);

      // Snow-covered pine tree with ornaments
      const tz = side === -1 ? 3.2 : -3.2;
      const tx = side * (roadW * 0.5 + 1.25);
      group.add(this.buildSnowPine(tx, 0.2, tz));

      // Alpine snowy cottage on each side
      const cottage = this.buildCottage(side, side * (roadW * 0.5 + 2.85), (Math.random() - 0.5) * 1.2);
      group.add(cottage);
      cottages.push(cottage);
    }

    const chunk = { group, dynamicItems, obstacles: [], gifts: [], powerups: [], reindeerAnim: [], cottages };
    if (withHazards) this.populateHazards(chunk);
    return chunk;
  }

  buildSnowPine(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const trunk = new THREE.Mesh(this.geos.box, this.mats.trunk);
    trunk.scale.set(0.3, 0.85, 0.3);
    trunk.position.y = 0.42;
    g.add(trunk);

    const lower = new THREE.Mesh(this.geos.pineCone, this.mats.pine);
    lower.position.y = 1.45;
    lower.scale.set(1.05, 0.9, 1.05);
    const upper = new THREE.Mesh(this.geos.pineCone, this.mats.pine);
    upper.position.y = 2.35;
    upper.scale.set(0.75, 0.72, 0.75);
    const snowCap = new THREE.Mesh(this.geos.pineCone, this.mats.pineSnow);
    snowCap.position.y = 2.82;
    snowCap.scale.set(0.42, 0.35, 0.42);
    g.add(lower, upper, snowCap);

    // Tiny festive baubles
    const b1 = new THREE.Mesh(this.geos.bauble, this.mats.baubleRed);
    b1.position.set(0.55, 1.25, 0.45);
    const b2 = new THREE.Mesh(this.geos.bauble, this.mats.baubleGold);
    b2.position.set(-0.42, 1.88, -0.32);
    g.add(b1, b2);

    return g;
  }

  buildCottage(side, x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0.18, z);

    const w = 2.5 + Math.random() * 0.6;
    const h = 2.4 + Math.random() * 1.4;
    const d = 3.6 + Math.random() * 1.4;

    const wallMat = this.cottageMats[Math.floor(Math.random() * this.cottageMats.length)];
    const body = new THREE.Mesh(this.geos.box, wallMat);
    body.scale.set(w, h, d);
    body.position.y = h * 0.5;
    g.add(body);

    // Pitched snowy roof
    const roof = new THREE.Mesh(this.geos.roofCone, this.mats.roofSnow);
    roof.scale.set(w * 0.88, 1.65, d * 0.82);
    roof.position.y = h + 0.76;
    g.add(roof);

    // Cozy warm glowing window facing the street
    const win = new THREE.Mesh(this.geos.box, this.mats.windowGlow);
    win.scale.set(0.08, 0.68, d * 0.42);
    win.position.set(-side * (w * 0.5 + 0.03), h * 0.56, 0);
    g.add(win);

    // Door
    const door = new THREE.Mesh(this.geos.box, this.mats.door);
    door.scale.set(0.08, 0.92, 0.6);
    door.position.set(-side * (w * 0.5 + 0.03), 0.48, d * 0.28);
    g.add(door);

    g.userData = { side, baseY: 0.18, roofTopY: h + 1.55, hopTimer: 0 };
    return g;
  }

  buildReindeer() {
    const g = new THREE.Group();

    // Body
    const body = new THREE.Mesh(this.geos.box, this.mats.reindeerBody);
    body.scale.set(0.7, 0.62, 1.25);
    body.position.y = 0.82;
    g.add(body);

    // Belly highlight
    const chest = new THREE.Mesh(this.geos.box, this.mats.reindeerLight);
    chest.scale.set(0.56, 0.42, 0.36);
    chest.position.set(0, 0.82, 0.52);
    g.add(chest);

    // Neck & head
    const neck = new THREE.Mesh(this.geos.box, this.mats.reindeerBody);
    neck.scale.set(0.38, 0.58, 0.38);
    neck.position.set(0, 1.26, 0.48);
    neck.rotation.x = 0.25;
    const head = new THREE.Mesh(this.geos.box, this.mats.reindeerBody);
    head.scale.set(0.42, 0.38, 0.62);
    head.position.set(0, 1.54, 0.68);
    g.add(neck, head);

    // Glowing Rudolph nose!
    const nose = new THREE.Mesh(this.geos.nose, this.mats.rudolphNose);
    nose.position.set(0, 1.54, 1.04);
    g.add(nose);

    // Branched antlers
    for (const side of [-1, 1]) {
      const main = new THREE.Mesh(this.geos.box, this.mats.antler);
      main.scale.set(0.08, 0.52, 0.08);
      main.position.set(side * 0.22, 1.9, 0.52);
      main.rotation.z = -side * 0.35;
      const prong = new THREE.Mesh(this.geos.box, this.mats.antler);
      prong.scale.set(0.07, 0.28, 0.07);
      prong.position.set(side * 0.36, 1.98, 0.58);
      prong.rotation.z = -side * 0.9;
      g.add(main, prong);
    }

    // Four legs
    const legs = [];
    for (const [lx, lz] of [[-0.22, 0.42], [0.22, 0.42], [-0.22, -0.42], [0.22, -0.42]]) {
      const leg = new THREE.Mesh(this.geos.box, this.mats.reindeerBody);
      leg.scale.set(0.16, 0.56, 0.16);
      leg.position.set(lx, 0.32, lz);
      g.add(leg);
      legs.push(leg);
    }
    g.userData.legs = legs;

    return g;
  }

  buildCandyBarrier() {
    const g = new THREE.Group();
    const bar = new THREE.Mesh(this.geos.box, this.mats.candyRed);
    bar.scale.set(1.9, 0.34, 0.18);
    bar.position.y = 0.84;
    const stripe = new THREE.Mesh(this.geos.box, this.mats.candyWhite);
    stripe.scale.set(0.68, 0.36, 0.2);
    stripe.position.y = 0.84;
    const legL = new THREE.Mesh(this.geos.box, this.mats.candyWhite);
    legL.scale.set(0.15, 0.9, 0.15);
    legL.position.set(-0.78, 0.45, 0);
    const legR = new THREE.Mesh(this.geos.box, this.mats.candyWhite);
    legR.scale.set(0.15, 0.9, 0.15);
    legR.position.set(0.78, 0.45, 0);
    g.add(bar, stripe, legL, legR);
    return g;
  }

  buildSleigh() {
    const g = new THREE.Group();

    // Two long curved golden-steel ski runners with upturned front curls
    for (const sx of [-0.78, 0.78]) {
      const ski = new THREE.Mesh(this.geos.box, this.mats.sleighGold);
      ski.scale.set(0.14, 0.1, 3.35);
      ski.position.set(sx, 0.08, -0.05);
      g.add(ski);

      const curl1 = new THREE.Mesh(this.geos.box, this.mats.sleighGold);
      curl1.scale.set(0.14, 0.1, 0.72);
      curl1.position.set(sx, 0.24, 1.78);
      curl1.rotation.x = -0.52;
      g.add(curl1);

      const curl2 = new THREE.Mesh(this.geos.box, this.mats.sleighGold);
      curl2.scale.set(0.14, 0.1, 0.56);
      curl2.position.set(sx, 0.58, 2.02);
      curl2.rotation.x = -1.2;
      g.add(curl2);

      // Vertical wooden support struts
      for (const sz of [-1.0, 0.05, 1.0]) {
        const strut = new THREE.Mesh(this.geos.box, this.mats.woodTrim);
        strut.scale.set(0.11, 0.46, 0.11);
        strut.position.set(sx, 0.32, sz);
        g.add(strut);
      }

      // Swept red side walls with gold top rail
      const side = new THREE.Mesh(this.geos.box, this.mats.sleighRed);
      side.scale.set(0.16, 0.68, 2.75);
      side.position.set(sx, 0.84, -0.1);
      g.add(side);

      const rail = new THREE.Mesh(this.geos.box, this.mats.sleighGold);
      rail.scale.set(0.2, 0.1, 2.86);
      rail.position.set(sx, 1.2, -0.1);
      g.add(rail);
    }

    // Sleigh floor deck + sloped front dashboard
    const deck = new THREE.Mesh(this.geos.box, this.mats.woodDark);
    deck.scale.set(1.66, 0.14, 2.75);
    deck.position.set(0, 0.52, -0.1);
    g.add(deck);

    const frontDash = new THREE.Mesh(this.geos.box, this.mats.sleighRed);
    frontDash.scale.set(1.68, 0.82, 0.22);
    frontDash.position.set(0, 0.96, 1.32);
    frontDash.rotation.x = 0.28;
    const dashTrim = new THREE.Mesh(this.geos.box, this.mats.sleighGold);
    dashTrim.scale.set(1.74, 0.12, 0.26);
    dashTrim.position.set(0, 1.36, 1.44);
    g.add(frontDash, dashTrim);

    // Warm front lantern
    const lantern = new THREE.Mesh(this.geos.box, this.mats.lampGlow);
    lantern.scale.set(0.26, 0.26, 0.26);
    lantern.position.set(0, 1.05, 1.54);
    g.add(lantern);

    // Sloped cozy red backrest & bench seat
    const bench = new THREE.Mesh(this.geos.box, this.mats.woodTrim);
    bench.scale.set(1.48, 0.18, 0.72);
    bench.position.set(0, 0.88, 0.15);
    const back = new THREE.Mesh(this.geos.box, this.mats.sleighRed);
    back.scale.set(1.68, 1.02, 0.2);
    back.position.set(0, 1.15, -1.48);
    back.rotation.x = -0.22;
    const backTrim = new THREE.Mesh(this.geos.box, this.mats.sleighGold);
    backTrim.scale.set(1.74, 0.12, 0.24);
    backTrim.position.set(0, 1.66, -1.58);
    g.add(bench, back, backTrim);

    // Pile of colorful wrapped gifts inside the open back
    const g1 = this.buildGift();
    g1.position.set(-0.34, 1.08, -0.78);
    g1.rotation.y = 0.35;
    const g2 = this.buildGift();
    g2.scale.setScalar(0.84);
    g2.position.set(0.36, 1.02, -0.68);
    g2.rotation.y = -0.4;
    const g3 = this.buildGift();
    g3.scale.setScalar(0.76);
    g3.position.set(0.02, 1.58, -0.82);
    g3.rotation.y = 0.2;
    g.add(g1, g2, g3);

    return g;
  }

  buildOverheadArch() {
    const g = new THREE.Group();
    // Two candy-cane side posts flanking the lane
    for (const sx of [-1.02, 1.02]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.75, 8), this.mats.candyWhite);
      post.position.set(sx, 1.38, 0);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.45, 8), this.mats.candyRed);
      stripe.position.set(sx, 1.05, 0);
      const stripe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.45, 8), this.mats.candyRed);
      stripe2.position.set(sx, 2.05, 0);
      g.add(post, stripe, stripe2);
    }
    // Overhead beam suspended above Santa's slide height (slide cleanly underneath!)
    const beam = new THREE.Mesh(this.geos.box, this.mats.candyRed);
    beam.scale.set(2.26, 0.72, 0.28);
    beam.position.set(0, 1.98, 0);
    const garland = new THREE.Mesh(this.geos.box, this.mats.pine);
    garland.scale.set(2.36, 0.26, 0.34);
    garland.position.set(0, 2.38, 0);
    const snowCap = new THREE.Mesh(this.geos.box, this.mats.roofSnow);
    snowCap.scale.set(2.38, 0.14, 0.36);
    snowCap.position.set(0, 2.54, 0);
    const bell1 = new THREE.Mesh(this.geos.bauble, this.mats.baubleGold);
    bell1.position.set(-0.62, 1.62, 0.18);
    const bell2 = new THREE.Mesh(this.geos.bauble, this.mats.baubleGold);
    bell2.position.set(0.62, 1.62, 0.18);
    const bell3 = new THREE.Mesh(this.geos.bauble, this.mats.baubleRed);
    bell3.position.set(0, 1.62, 0.18);
    g.add(beam, garland, snowCap, bell1, bell2, bell3);
    return g;
  }

  buildGift() {
    const idx = Math.floor(Math.random() * this.giftBoxMats.length);
    const g = new THREE.Group();
    const box = new THREE.Mesh(this.geos.box, this.giftBoxMats[idx]);
    box.scale.set(0.46, 0.46, 0.46);
    const r1 = new THREE.Mesh(this.geos.box, this.giftRibbonMats[idx]);
    r1.scale.set(0.49, 0.48, 0.1);
    const r2 = new THREE.Mesh(this.geos.box, this.giftRibbonMats[idx]);
    r2.scale.set(0.1, 0.48, 0.49);
    const bow = new THREE.Mesh(this.geos.box, this.giftRibbonMats[idx]);
    bow.scale.set(0.24, 0.11, 0.14);
    bow.position.y = 0.28;
    g.add(box, r1, r2, bow);
    return g;
  }

  buildPowerup(type) {
    const g = new THREE.Group();
    if (type === 'ice') {
      const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide
      });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mat);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.64, 16), ringMat);
      g.add(core, ring);
      g.userData.ring = ring;
      return g;
    }

    // 3D Golden Clock / Pocket Watch symbol for 5s Slow-Mo!
    const goldMat = new THREE.MeshLambertMaterial({ color: 0xf5b82e, flatShading: true });
    const faceMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const handMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

    const caseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.16, 16), goldMat);
    caseMesh.rotation.x = Math.PI / 2;
    const faceFront = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.18, 16), faceMat);
    faceFront.rotation.x = Math.PI / 2;

    // Hour & minute hands on both front & back so it reads clearly from any angle
    for (const zSide of [-0.1, 0.1]) {
      const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.25, 0.03), handMat);
      minHand.position.set(0, 0.1, zSide);
      const hrHand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.17, 0.03), handMat);
      hrHand.position.set(0.07, 0.03, zSide);
      hrHand.rotation.z = -1.05;
      g.add(minHand, hrHand);
    }

    // Little watch crown & top loop
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), goldMat);
    crown.position.y = 0.5;
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 12), goldMat);
    loop.position.y = 0.62;

    g.add(caseMesh, faceFront, crown, loop);
    return g;
  }

  clearHazards(chunk) {
    while (chunk.dynamicItems.children.length > 0) {
      chunk.dynamicItems.remove(chunk.dynamicItems.children[0]);
    }
    chunk.obstacles = [];
    chunk.gifts = [];
    chunk.powerups = [];
    chunk.reindeerAnim = [];
  }

  populateHazards(chunk) {
    this.clearHazards(chunk);
    const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
    const count = Math.random() < 0.4 ? 2 : 1;
    const obsLanes = lanes.slice(0, count);
    const safeLane = lanes[2];

    for (const laneIdx of obsLanes) {
      const x = LANE_X[laneIdx];
      const zLocal = (Math.random() - 0.5) * 2.2;
      const roll = Math.random();

      if (roll < 0.28) {
        // Reindeer obstacle (jump over or dodge!)
        const deer = this.buildReindeer();
        deer.position.set(x, 0, zLocal);
        deer.scale.setScalar(0.82);
        chunk.dynamicItems.add(deer);
        chunk.reindeerAnim.push(deer);
        chunk.obstacles.push({
          type: 'reindeer',
          x,
          zLocal,
          halfW: 0.7,
          halfD: 0.75,
          height: 1.05,
          jumpable: true,
          passUnder: false,
          hit: false
        });
        this.spawnGiftArc(chunk, x, zLocal);
      } else if (roll < 0.56) {
        // Candy-cane barrier (jump over!)
        const bar = this.buildCandyBarrier();
        bar.position.set(x, 0, zLocal);
        chunk.dynamicItems.add(bar);
        chunk.obstacles.push({
          type: 'barrier',
          x,
          zLocal,
          halfW: 0.9,
          halfD: 0.32,
          height: 0.98,
          jumpable: true,
          passUnder: false,
          hit: false
        });
        this.spawnGiftArc(chunk, x, zLocal);
      } else if (roll < 0.80) {
        // Overhead garland arch (tap hand DOWN to slide underneath!)
        const arch = this.buildOverheadArch();
        arch.position.set(x, 0, zLocal);
        chunk.dynamicItems.add(arch);
        chunk.obstacles.push({
          type: 'arch',
          x,
          zLocal,
          halfW: 0.95,
          halfD: 0.35,
          height: 2.55,
          jumpable: false,
          passUnder: true,
          hit: false
        });
        this.spawnGift(chunk, x, 0.58, zLocal);
      } else {
        // Curved festive snow sleigh (switch lanes around!)
        const sleigh = this.buildSleigh();
        sleigh.position.set(x, 0, zLocal);
        chunk.dynamicItems.add(sleigh);
        chunk.obstacles.push({
          type: 'sleigh',
          x,
          zLocal,
          halfW: 0.92,
          halfD: 1.55,
          height: 1.85,
          jumpable: false,
          passUnder: false,
          hit: false
        });
      }
    }

    // Gift trail in the safe lane
    if (Math.random() < 0.88) {
      const x = LANE_X[safeLane];
      for (let i = -2; i <= 1; i++) {
        this.spawnGift(chunk, x, 0.72, i * 2.1);
      }
    }

    // Power-up orb: both Ice Spell and Slow-Mo Clock spawn sparingly with cooldowns
    if (!chunk.powerups) chunk.powerups = [];
    this._chunksSinceSlowMo = (this._chunksSinceSlowMo ?? 6) + 1;
    this._chunksSinceIce = (this._chunksSinceIce ?? 5) + 1;
    if (this.distance > 20 && Math.random() < 0.22) {
      const canSlowMo = this.currentScore >= 1500 && this._chunksSinceSlowMo >= 6;
      const canIce = this._chunksSinceIce >= 5;
      let pType = null;
      if (canSlowMo && Math.random() < 0.28) {
        pType = 'slowmo';
        this._chunksSinceSlowMo = 0;
      } else if (canIce) {
        pType = 'ice';
        this._chunksSinceIce = 0;
      }
      if (pType) {
        const px = LANE_X[safeLane];
        const pz = 2.8;
        const pMesh = this.buildPowerup(pType);
        pMesh.position.set(px, 1.15, pz);
        chunk.dynamicItems.add(pMesh);
        chunk.powerups.push({ mesh: pMesh, type: pType, x: px, y: 1.15, zLocal: pz, collected: false });
      }
    }
  }

  spawnGift(chunk, x, y, zLocal) {
    const mesh = this.buildGift();
    mesh.position.set(x, y, zLocal);
    chunk.dynamicItems.add(mesh);
    chunk.gifts.push({ mesh, x, y, zLocal, collected: false });
  }

  spawnGiftArc(chunk, x, centerZ) {
    const offsets = [-2.0, 0, 2.0];
    const heights = [1.05, 2.25, 1.05];
    for (let i = 0; i < offsets.length; i++) {
      this.spawnGift(chunk, x, heights[i], centerZ + offsets[i]);
    }
  }

  setTargetNormX(normX) {
    // Directly glue runner lateral position to hand position (-1 .. +1)
    this.runnerState.targetX = THREE.MathUtils.clamp(normX, -1, 1) * LANE_WIDTH;
    this.runnerState.lane =
      normX < -0.35 ? -1 : normX > 0.35 ? 1 : 0;
  }

  setRunnerLane(lane) {
    this.runnerState.lane = Math.max(-1, Math.min(1, lane));
    this.runnerState.targetX = this.runnerState.lane * LANE_WIDTH;
  }

  triggerJump() {
    if (!this.runnerState.grounded) return false;
    this.runnerState.sliding = false;
    this.runnerState.slideTimer = 0;
    this.runnerState.grounded = false;
    this.runnerState.vy = 13.8;
    this.runnerState.squash = 1.24;
    this.spawnBurst(this.runnerState.x, 0.2, 0, 0xffffff, 6);
    return true;
  }

  triggerSlide() {
    if (!this.runnerState.grounded) {
      // Fast-drop straight into a snow slide!
      this.runnerState.vy = Math.min(this.runnerState.vy, -20);
    }
    this.runnerState.sliding = true;
    this.runnerState.slideTimer = 0.85;
    this.spawnBurst(this.runnerState.x, 0.16, 0.25, 0xeef5fc, 8);
    return true;
  }

  /**
   * Cast an Ice Spell onto the road at an optional XR world position (from left hand).
   * If no worldPos is given (desktop / fallback), blasts upcoming obstacles right ahead of Santa.
   */
  castIceSpellAt(worldPos = null) {
    let targetX = this.runnerState.x;
    let targetZ = -10;
    if (worldPos) {
      const local = this.root.worldToLocal(worldPos.clone());
      targetX = THREE.MathUtils.clamp(local.x, -LANE_WIDTH * 1.4, LANE_WIDTH * 1.4);
      targetZ = THREE.MathUtils.clamp(local.z, BOARD_BACK_Z + 2, 1.5);
    }

    let shattered = 0;
    const blastRadius = 6.8;

    for (const chunk of this.chunks) {
      const cz = chunk.group.position.z;
      for (const obs of chunk.obstacles) {
        if (obs.hit) continue;
        const wz = cz + obs.zLocal;
        const dist = Math.hypot(obs.x - targetX, wz - targetZ);
        const hitTarget = worldPos
          ? dist < blastRadius
          : wz < 1.5 && wz > -26 && Math.abs(obs.x - targetX) < LANE_WIDTH * 1.35;

        if (hitTarget) {
          obs.hit = true;
          for (const child of chunk.dynamicItems.children) {
            if (
              Math.abs(child.position.x - obs.x) < 0.15 &&
              Math.abs(child.position.z - obs.zLocal) < 0.15 &&
              child.position.y < 0.4
            ) {
              child.visible = false;
            }
          }
          this.spawnBurst(obs.x, 1.0, wz, 0x38bdf8, 12);
          shattered++;
        }
      }
    }

    this.spawnLightningStrike(targetX, targetZ);
    this.spawnBurst(targetX, 0.9, targetZ, 0x7dd3fc, 14);
    return shattered;
  }

  update(dt, speed, playing, onGift, onCrash, onPowerup) {
    // Santa periodically tosses miniature wrapped gifts into passing cottage roofs!
    if (playing) {
      this.giftTossTimer -= dt;
      if (this.giftTossTimer <= 0) {
        this.giftTossTimer = 2.0 + Math.random() * 1.1;
        // Find a passing cottage on the alternating side slightly ahead of Santa
        let bestCottage = null;
        let bestDist = Infinity;
        for (const chunk of this.chunks) {
          if (!chunk.cottages) continue;
          const cz = chunk.group.position.z;
          for (const cot of chunk.cottages) {
            if (cot.userData.side !== this.tossSide) continue;
            const wz = cz + cot.position.z;
            if (wz < -4 && wz > -20 && Math.abs(wz + 11) < bestDist) {
              bestDist = Math.abs(wz + 11);
              bestCottage = cot;
            }
          }
        }
        if (bestCottage) {
          this.tossSide *= -1;
          const gMesh = this.buildGift();
          gMesh.scale.setScalar(0.85);
          const startPos = new THREE.Vector3(this.runnerState.x, this.runnerState.y + 1.35, 0.15);
          gMesh.position.copy(startPos);
          this.root.add(gMesh);
          this.flyingGifts.push({
            mesh: gMesh,
            cottage: bestCottage,
            start: startPos,
            t: 0,
            dur: 0.58
          });
        }
      }
    }

    // Update flying gifts arcing smoothly into cottage roofs
    for (let i = this.flyingGifts.length - 1; i >= 0; i--) {
      const fg = this.flyingGifts[i];
      fg.t += dt / fg.dur;
      const cWorld = new THREE.Vector3();
      fg.cottage.getWorldPosition(cWorld);
      const target = this.root.worldToLocal(cWorld);
      target.y = fg.cottage.userData.roofTopY - 0.15;

      if (fg.t >= 1) {
        // Gift landed inside roof! Gently hop the cottage & pop a cute little heart!
        this.root.remove(fg.mesh);
        this.flyingGifts.splice(i, 1);

        fg.cottage.userData.hopTimer = 0.36;

        const heartMat = this.mats.heart.clone();
        const heart = new THREE.Mesh(this.geos.heart, heartMat);
        heart.scale.setScalar(0.95);
        heart.position.set(target.x, target.y + 0.55, target.z);
        this.root.add(heart);
        this.floatingHearts.push({ mesh: heart, mat: heartMat, life: 1.05, maxLife: 1.05 });
        this.spawnBurst(target.x, target.y + 0.1, target.z, 0xffd166, 5);
        continue;
      }

      const u = fg.t;
      fg.mesh.position.lerpVectors(fg.start, target, u);
      fg.mesh.position.y += 4.2 * u * (1 - u) * 1.15;
      fg.mesh.rotation.x += dt * 7;
      fg.mesh.rotation.y += dt * 6;
    }

    // Animate gentle joyful cottage hops
    for (const chunk of this.chunks) {
      if (!chunk.cottages) continue;
      for (const cot of chunk.cottages) {
        if (cot.userData.hopTimer > 0) {
          cot.userData.hopTimer = Math.max(0, cot.userData.hopTimer - dt);
          const p = cot.userData.hopTimer / 0.36;
          cot.position.y = cot.userData.baseY + Math.sin(p * Math.PI) * 0.42;
        } else {
          cot.position.y = cot.userData.baseY;
        }
      }
    }

    // Float & fade little hearts above happy cottages
    for (let i = this.floatingHearts.length - 1; i >= 0; i--) {
      const fh = this.floatingHearts[i];
      fh.life -= dt;
      if (fh.life <= 0) {
        this.root.remove(fh.mesh);
        fh.mat.dispose();
        this.floatingHearts.splice(i, 1);
        continue;
      }
      const p = fh.life / fh.maxLife;
      fh.mesh.position.y += dt * 1.65;
      fh.mesh.rotation.y += dt * 2.4;
      fh.mat.opacity = p;
      const sc = 0.8 + (1 - p) * 0.35;
      fh.mesh.scale.setScalar(sc);
    }

    // Fade active sky lightning bolts & expand frost shockwaves
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      const b = this.lightningBolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.root.remove(b.group);
        this.lightningBolts.splice(i, 1);
        continue;
      }
      const p = b.life / b.maxLife;
      b.boltMat.opacity = p;
      b.glowMat.opacity = p * 0.65;
      b.ringMat.opacity = p * 0.9;
      const s = 1 + (1 - p) * 5.2;
      b.ring.scale.set(s, s, 1);
    }

    // Gently drift falling snowflakes
    const pos = this.snowSystem.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - this.snowSpeeds[i] * dt;
      let x = pos.getX(i) + Math.sin(performance.now() * 0.001 + i) * dt * 0.45;
      if (y < 0.1) {
        y = 10.5;
        x = (Math.random() - 0.5) * BOARD_WIDTH;
      }
      pos.setXY(i, x, y);
    }
    pos.needsUpdate = true;

    // Scroll tabletop world chunks
    if (playing && speed > 0) {
      const dz = speed * dt;
      this.distance += dz;
      for (const chunk of this.chunks) {
        chunk.group.position.z += dz;
        chunk.group.visible =
          chunk.group.position.z > BOARD_BACK_Z - CHUNK_LENGTH * 0.6 &&
          chunk.group.position.z < BOARD_FRONT_Z + CHUNK_LENGTH * 0.35;
        if (chunk.group.position.z > BOARD_FRONT_Z + CHUNK_LENGTH * 0.65) {
          let minZ = Infinity;
          for (const other of this.chunks) {
            if (other.group.position.z < minZ) minZ = other.group.position.z;
          }
          chunk.group.position.z = minZ - CHUNK_LENGTH;
          chunk.group.visible = true;
          this.populateHazards(chunk);
        }
      }
    }

    // Smoothly glue Santa runner to hand targetX
    const dx = this.runnerState.targetX - this.runnerState.x;
    this.runnerState.x += dx * Math.min(1, dt * 18);
    this.runner.position.x = this.runnerState.x;
    this.runner.rotation.z = THREE.MathUtils.clamp(-dx * 0.16, -0.26, 0.26);

    // Jump physics
    const gravity = -34;
    if (!this.runnerState.grounded) {
      this.runnerState.vy += gravity * dt;
      this.runnerState.y += this.runnerState.vy * dt;
      if (this.runnerState.y <= 0) {
        this.runnerState.y = 0;
        this.runnerState.vy = 0;
        this.runnerState.grounded = true;
        this.runnerState.squash = 0.78;
        this.spawnBurst(this.runnerState.x, 0.14, 0, 0xeef5fc, 5);
      }
    }

    // Slide timer countdown
    if (this.runnerState.sliding) {
      this.runnerState.slideTimer -= dt;
      if (this.runnerState.slideTimer <= 0) {
        this.runnerState.sliding = false;
        this.runnerState.slideTimer = 0;
      }
    }

    this.runner.position.y = this.runnerState.sliding
      ? Math.max(0, this.runnerState.y - 0.12)
      : this.runnerState.y;
    this.runnerState.squash += (1 - this.runnerState.squash) * Math.min(1, dt * 14);
    const inv = 1 / Math.sqrt(Math.max(0.5, this.runnerState.squash));
    if (this.runnerState.sliding) {
      this.runner.scale.set(1.12, 0.45, 1.12);
      this.runner.rotation.x = 1.1;
    } else {
      this.runner.scale.set(inv, this.runnerState.squash, inv);
      this.runner.rotation.x *= 0.78;
    }

    const shadowScale = Math.max(0.38, 1 - this.runnerState.y * 0.22);
    this.runnerShadow.position.x = this.runnerState.x;
    this.runnerShadow.scale.setScalar(this.runnerState.sliding ? shadowScale * 1.4 : shadowScale);

    // Stride / slide animation
    const { leftArm, rightArm, leftLeg, rightLeg } = this.runner.userData;
    if (this.runnerState.sliding) {
      leftLeg.rotation.x = -1.35;
      rightLeg.rotation.x = -1.2;
      leftArm.rotation.x = -1.1;
      rightArm.rotation.x = -1.1;
    } else if (playing && this.runnerState.grounded) {
      this.runnerState.stridePhase += dt * (7 + speed * 0.65);
      const s = Math.sin(this.runnerState.stridePhase) * 0.85;
      leftLeg.rotation.x = s;
      rightLeg.rotation.x = -s;
      leftArm.rotation.x = -s * 0.8;
      rightArm.rotation.x = s * 0.8;
      this.runner.position.y += Math.abs(Math.cos(this.runnerState.stridePhase)) * 0.08;
    } else if (!this.runnerState.grounded) {
      leftLeg.rotation.x = 0.52;
      rightLeg.rotation.x = -0.35;
      leftArm.rotation.x = -0.8;
      rightArm.rotation.x = -0.8;
    } else {
      leftLeg.rotation.x *= 0.82;
      rightLeg.rotation.x *= 0.82;
      leftArm.rotation.x *= 0.82;
      rightArm.rotation.x *= 0.82;
    }

    // Companion pet running / hopping / flapping right beside our hero!
    if (this.pet) {
      const targetPetX = this.runnerState.x > 1.2 ? this.runnerState.x - 1.15 : this.runnerState.x + 1.15;
      this.pet.position.x += (targetPetX - this.pet.position.x) * Math.min(1, dt * 8);
      this.pet.position.z = 0.42;
      const petT = performance.now() * 0.009;
      const hop = playing ? Math.abs(Math.sin(petT)) * 0.24 : Math.abs(Math.sin(petT * 0.45)) * 0.08;
      const isFlyer = this.petId === 'bird';
      this.pet.position.y = this.runnerState.y * 0.85 + hop + (isFlyer ? 0.45 : 0);
      if (this.pet.userData.wings && this.pet.userData.wings.length) {
        const flap = Math.sin(petT * 1.9) * (isFlyer ? 0.72 : 0.35);
        for (const w of this.pet.userData.wings) {
          w.mesh.rotation.z = w.side * flap;
        }
      }
      if (this.pet.userData.legs && this.pet.userData.legs.length) {
        this.pet.userData.legs.forEach((leg, idx) => {
          leg.rotation.x = Math.sin(petT * 1.8 + idx * Math.PI) * 0.55;
        });
      }
    }

    // Animate gifts, power-ups, reindeer bobbing & collisions
    const rX = this.runnerState.x;
    const rY = this.runnerState.y;
    const t = performance.now() * 0.005;

    for (const chunk of this.chunks) {
      const cz = chunk.group.position.z;

      for (const deer of chunk.reindeerAnim) {
        deer.position.y = Math.abs(Math.sin(t * 1.4 + deer.position.x)) * 0.14;
      }

      for (const gift of chunk.gifts) {
        if (gift.collected) continue;
        gift.mesh.rotation.y += dt * 2.8;
        if (!playing) continue;
        const wz = cz + gift.zLocal;
        if (Math.abs(wz) < 0.92 && Math.abs(gift.x - rX) < 0.95 && Math.abs(gift.y - (rY + 0.85)) < 1.25) {
          gift.collected = true;
          gift.mesh.visible = false;
          this.spawnBurst(gift.x, gift.y, wz, 0xffd166, 7);
          if (onGift) onGift();
        }
      }

      if (chunk.powerups) {
        for (const p of chunk.powerups) {
          if (p.collected) continue;
          p.mesh.rotation.y += dt * 3.5;
          p.mesh.position.y = p.y + Math.sin(t * 1.8 + p.x) * 0.18;
          if (!playing) continue;
          const wz = cz + p.zLocal;
          if (Math.abs(wz) < 1.0 && Math.abs(p.x - rX) < 1.05) {
            p.collected = true;
            p.mesh.visible = false;
            this.spawnBurst(p.x, p.y, wz, p.type === 'ice' ? 0x38bdf8 : 0xfacc15, 10);
            if (onPowerup) onPowerup(p.type);
          }
        }
      }

      if (!playing) continue;
      for (const obs of chunk.obstacles) {
        if (obs.hit) continue;
        const wz = cz + obs.zLocal;
        const hitZ = Math.abs(wz) < obs.halfD + 0.34;
        const hitX = Math.abs(obs.x - rX) < obs.halfW * 0.78 + 0.22;
        if (hitZ && hitX) {
          if (obs.jumpable && rY > obs.height * 0.72) continue;
          if (obs.passUnder && this.runnerState.sliding) continue;
          obs.hit = true;
          this.spawnBurst(rX, rY + 0.9, 0, 0xef4444, 12);
          if (onCrash) onCrash(obs.type);
        }
      }
    }

    // Update particles
    for (const p of this.particlePool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 11 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 6;
      p.mesh.scale.setScalar(p.life / p.maxLife);
    }
  }
}
