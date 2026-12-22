import * as THREE from '../vendor/three.module.js';

export const LANE_WIDTH = 2.4;
export const LANE_X = [-LANE_WIDTH, 0, LANE_WIDTH];
export const CHUNK_LENGTH = 16;
export const NUM_CHUNKS = 7;

// Warm sunlit low-poly palette (high contrast in MR passthrough & desktop preview)
const BUILDING_COLORS = [
  0xe76f51, // terracotta
  0xf4a261, // warm apricot
  0xe9c46a, // sunlit ochre
  0x2a9d8f, // coastal teal
  0x457b9d, // slate sky
  0xf1ede4, // limestone cream
  0x6b9080, // muted sage
  0xd98a6c  // dusty coral
];

const ROOF_COLORS = [0x2f3e46, 0x3d405b, 0x5c4742, 0x4a5759];
const AWNING_COLORS = [0xe63946, 0x2a9d8f, 0xf4a261, 0x1d3557];

export class LowPolyRunnerWorld {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    // Shared materials (minimizes shader/material switches for Quest 3 performance)
    this.mats = {
      asphalt: new THREE.MeshLambertMaterial({ color: 0x343a46 }),
      sidewalk: new THREE.MeshLambertMaterial({ color: 0xd5cfc4 }),
      curb: new THREE.MeshLambertMaterial({ color: 0x9aa0a6 }),
      stripe: new THREE.MeshLambertMaterial({ color: 0xf8f9fa }),
      yellowLine: new THREE.MeshLambertMaterial({ color: 0xf5b82e }),
      grass: new THREE.MeshLambertMaterial({ color: 0x5c946e }),
      trunk: new THREE.MeshLambertMaterial({ color: 0x6f4e37 }),
      foliage: new THREE.MeshLambertMaterial({ color: 0x3d8b5f, flatShading: true }),
      foliageLight: new THREE.MeshLambertMaterial({ color: 0x58a572, flatShading: true }),
      windowLit: new THREE.MeshLambertMaterial({ color: 0xffe8a3 }),
      windowDark: new THREE.MeshLambertMaterial({ color: 0x253240 }),
      lampPole: new THREE.MeshLambertMaterial({ color: 0x394452 }),
      lampBulb: new THREE.MeshBasicMaterial({ color: 0xfff3c4 }),
      coin: new THREE.MeshStandardMaterial({
        color: 0xffc82c,
        roughness: 0.25,
        metalness: 0.72,
        flatShading: true,
        emissive: 0x6b4300,
        emissiveIntensity: 0.25
      }),
      barrierRed: new THREE.MeshLambertMaterial({ color: 0xe85d4a }),
      barrierWhite: new THREE.MeshLambertMaterial({ color: 0xfafafa }),
      metalLeg: new THREE.MeshLambertMaterial({ color: 0x4b5563 }),
      coneOrange: new THREE.MeshLambertMaterial({ color: 0xf97316 }),
      tramBody: new THREE.MeshLambertMaterial({ color: 0x2b6cb0 }),
      tramStripe: new THREE.MeshLambertMaterial({ color: 0xf5b82e }),
      tramGlass: new THREE.MeshLambertMaterial({ color: 0x90cdf4 }),
      runnerSkin: new THREE.MeshLambertMaterial({ color: 0xf4c7a1 }),
      runnerJacket: new THREE.MeshLambertMaterial({ color: 0x0ea5e9 }),
      runnerPants: new THREE.MeshLambertMaterial({ color: 0x1e293b }),
      runnerShoes: new THREE.MeshLambertMaterial({ color: 0xf5b82e }),
      runnerCap: new THREE.MeshLambertMaterial({ color: 0xe85d4a }),
      runnerPack: new THREE.MeshLambertMaterial({ color: 0x22c58b })
    };

    this.buildingMats = BUILDING_COLORS.map(
      (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true })
    );
    this.roofMats = ROOF_COLORS.map(
      (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true })
    );
    this.awningMats = AWNING_COLORS.map(
      (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true })
    );

    // Shared geometries
    this.geos = {
      box: new THREE.BoxGeometry(1, 1, 1),
      coin: new THREE.CylinderGeometry(0.42, 0.42, 0.12, 8),
      cone: new THREE.ConeGeometry(0.32, 0.78, 6),
      treeTop: new THREE.DodecahedronGeometry(0.85, 0),
      lampHead: new THREE.BoxGeometry(0.42, 0.14, 0.22),
      particle: new THREE.OctahedronGeometry(0.11, 0)
    };
    this.geos.coin.rotateZ(Math.PI / 2);

    this.chunks = [];
    this.obstacles = [];
    this.coins = [];
    this.particles = [];
    this.particlePool = [];

    // Runner physics & visual state
    this.runner = this.buildRunner();
    this.runner.position.set(0, 0, 0);
    this.root.add(this.runner);

    // Subtle ground shadow blob (zero shadow map cost!)
    const shadowGeo = new THREE.CircleGeometry(0.58, 12);
    shadowGeo.rotateX(-Math.PI / 2);
    this.runnerShadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.28,
        depthWrite: false
      })
    );
    this.runnerShadow.position.y = 0.03;
    this.root.add(this.runnerShadow);

    this.runnerState = {
      lane: 0,
      x: 0,
      y: 0,
      vy: 0,
      grounded: true,
      stridePhase: 0,
      squash: 1
    };

    // Scale mode: 'diorama' (tabletop MR) or 'immersive' (full scale street)
    this.mode = 'preview';
    this.distance = 0;

    // Build initial chunks
    this.initChunks();
    this.initParticlePool();
  }

  buildRunner() {
    const g = new THREE.Group();

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.36), this.mats.runnerJacket);
    torso.position.y = 1.05;
    g.add(torso);

    // Backpack
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.22), this.mats.runnerPack);
    pack.position.set(0, 1.08, 0.27);
    g.add(pack);

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), this.mats.runnerSkin);
    head.position.y = 1.66;
    g.add(head);

    // Cap & visor
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.52), this.mats.runnerCap);
    cap.position.y = 1.88;
    g.add(cap);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.28), this.mats.runnerCap);
    visor.position.set(0, 1.79, -0.32);
    g.add(visor);

    // Limbs (pivoted at shoulder/hip)
    const armGeo = new THREE.BoxGeometry(0.19, 0.58, 0.19);
    armGeo.translate(0, -0.25, 0);
    const leftArm = new THREE.Mesh(armGeo, this.mats.runnerJacket);
    leftArm.position.set(-0.42, 1.35, 0);
    const rightArm = new THREE.Mesh(armGeo, this.mats.runnerJacket);
    rightArm.position.set(0.42, 1.35, 0);
    g.add(leftArm, rightArm);

    const legGeo = new THREE.BoxGeometry(0.22, 0.62, 0.24);
    legGeo.translate(0, -0.31, 0);
    const leftLeg = new THREE.Mesh(legGeo, this.mats.runnerPants);
    leftLeg.position.set(-0.18, 0.7, 0);
    const rightLeg = new THREE.Mesh(legGeo, this.mats.runnerPants);
    rightLeg.position.set(0.18, 0.7, 0);

    const shoeGeo = new THREE.BoxGeometry(0.25, 0.16, 0.36);
    const lShoe = new THREE.Mesh(shoeGeo, this.mats.runnerShoes);
    lShoe.position.set(0, -0.62, -0.05);
    const rShoe = new THREE.Mesh(shoeGeo, this.mats.runnerShoes);
    rShoe.position.set(0, -0.62, -0.05);
    leftLeg.add(lShoe);
    rightLeg.add(rShoe);

    g.add(leftLeg, rightLeg);

    g.userData = { leftArm, rightArm, leftLeg, rightLeg };
    return g;
  }

  initParticlePool() {
    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(
        this.geos.particle,
        new THREE.MeshBasicMaterial({ color: 0xffd166 })
      );
      mesh.visible = false;
      this.root.add(mesh);
      this.particlePool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.45
      });
    }
  }

  spawnBurst(x, y, z, color = 0xffd166, count = 7) {
    let spawned = 0;
    for (const p of this.particlePool) {
      if (p.life > 0) continue;
      p.life = 0.42;
      p.maxLife = 0.42;
      p.mesh.visible = true;
      p.mesh.material.color.setHex(color);
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(1);
      const angle = (spawned / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.0 + Math.random() * 2.8;
      p.vel.set(Math.cos(angle) * spd, 2.2 + Math.random() * 3.2, Math.sin(angle) * spd);
      spawned++;
      if (spawned >= count) break;
    }
  }

  initChunks() {
    for (const c of this.chunks) this.root.remove(c.group);
    this.chunks = [];
    this.obstacles = [];
    this.coins = [];

    for (let i = 0; i < NUM_CHUNKS; i++) {
      const zCenter = -i * CHUNK_LENGTH;
      const chunk = this.createChunk(i >= 2);
      chunk.group.position.z = zCenter;
      this.root.add(chunk.group);
      this.chunks.push(chunk);
    }
  }

  reset() {
    this.distance = 0;
    this.runnerState.lane = 0;
    this.runnerState.x = 0;
    this.runnerState.y = 0;
    this.runnerState.vy = 0;
    this.runnerState.grounded = true;
    this.runnerState.stridePhase = 0;
    this.runnerState.squash = 1;
    this.runner.position.set(0, 0, 0);
    this.runner.rotation.set(0, 0, 0);
    this.runner.scale.set(1, 1, 1);

    for (const p of this.particlePool) {
      p.life = 0;
      p.mesh.visible = false;
    }

    this.initChunks();
  }

  applyPlacement(mode, tableY = 0.72, centerZ = -0.35) {
    this.mode = mode;
    if (mode === 'diorama') {
      // Tabletop miniature street floating cleanly over the user's real desk
      this.root.scale.setScalar(0.19);
      this.root.position.set(0, tableY + 0.01, centerZ - 0.85);
    } else if (mode === 'immersive') {
      // Full-scale low-poly street around the user while hand stays visible in MR passthrough
      this.root.scale.setScalar(1.0);
      this.root.position.set(0, 0, 1.8);
    } else {
      // Desktop / non-XR preview
      this.root.scale.setScalar(1.0);
      this.root.position.set(0, 0, 0);
    }
  }

  createChunk(withHazards = true) {
    const group = new THREE.Group();
    const dynamicItems = new THREE.Group();
    group.add(dynamicItems);

    const roadWidth = LANE_WIDTH * 3 + 0.8;

    // Main asphalt roadbed (3 lanes)
    const road = new THREE.Mesh(this.geos.box, this.mats.asphalt);
    road.scale.set(roadWidth, 0.25, CHUNK_LENGTH);
    road.position.set(0, -0.125, 0);
    group.add(road);

    // Subtle yellow outer shoulder lines
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(this.geos.box, this.mats.yellowLine);
      edge.scale.set(0.12, 0.03, CHUNK_LENGTH);
      edge.position.set(side * (roadWidth * 0.5 - 0.28), 0.01, 0);
      group.add(edge);
    }

    // Dashed white lane dividers separating the 3 lanes
    for (const divX of [-LANE_WIDTH * 0.5, LANE_WIDTH * 0.5]) {
      for (let d = -CHUNK_LENGTH * 0.375; d <= CHUNK_LENGTH * 0.375; d += 4) {
        const dash = new THREE.Mesh(this.geos.box, this.mats.stripe);
        dash.scale.set(0.14, 0.025, 1.9);
        dash.position.set(divX, 0.012, d);
        group.add(dash);
      }
    }

    // Sidewalks & curbs left and right
    const swWidth = 2.6;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(this.geos.box, this.mats.curb);
      curb.scale.set(0.28, 0.22, CHUNK_LENGTH);
      curb.position.set(side * (roadWidth * 0.5 + 0.14), 0.09, 0);
      group.add(curb);

      const sw = new THREE.Mesh(this.geos.box, this.mats.sidewalk);
      sw.scale.set(swWidth, 0.2, CHUNK_LENGTH);
      sw.position.set(side * (roadWidth * 0.5 + 0.28 + swWidth * 0.5), 0.08, 0);
      group.add(sw);

      // Street lamp (1 per side per chunk)
      const lampZ = side === -1 ? -3.5 : 3.5;
      const lampX = side * (roadWidth * 0.5 + 0.65);
      const pole = new THREE.Mesh(this.geos.box, this.mats.lampPole);
      pole.scale.set(0.14, 4.4, 0.14);
      pole.position.set(lampX, 2.3, lampZ);
      group.add(pole);

      const arm = new THREE.Mesh(this.geos.box, this.mats.lampPole);
      arm.scale.set(0.9, 0.12, 0.12);
      arm.position.set(lampX - side * 0.4, 4.45, lampZ);
      group.add(arm);

      const bulb = new THREE.Mesh(this.geos.lampHead, this.mats.lampBulb);
      bulb.position.set(lampX - side * 0.72, 4.35, lampZ);
      group.add(bulb);

      // Low-poly street tree alternating
      if (Math.random() > 0.32) {
        const treeZ = side === -1 ? 4.2 : -4.2;
        const treeX = side * (roadWidth * 0.5 + 1.35);
        const trunk = new THREE.Mesh(this.geos.box, this.mats.trunk);
        trunk.scale.set(0.28, 1.35, 0.28);
        trunk.position.set(treeX, 0.85, treeZ);
        group.add(trunk);

        const crown = new THREE.Mesh(
          this.geos.treeTop,
          Math.random() > 0.5 ? this.mats.foliage : this.mats.foliageLight
        );
        crown.position.set(treeX, 2.05, treeZ);
        crown.scale.setScalar(0.85 + Math.random() * 0.32);
        crown.rotation.y = Math.random() * Math.PI;
        group.add(crown);
      }

      // Low-poly buildings lining left & right sides
      this.populateBuildings(group, side, roadWidth * 0.5 + swWidth + 0.5);
    }

    const chunk = { group, dynamicItems, obstacles: [], coins: [] };
    if (withHazards) {
      this.populateChunkHazards(chunk);
    }
    return chunk;
  }

  populateBuildings(group, side, startX) {
    let zCursor = -CHUNK_LENGTH * 0.5;
    while (zCursor < CHUNK_LENGTH * 0.5 - 1.5) {
      const depth = 4.2 + Math.random() * 3.4;
      if (zCursor + depth > CHUNK_LENGTH * 0.5) break;

      const width = 3.8 + Math.random() * 2.2;
      const height = 5.2 + Math.random() * 9.5;
      const bMat = this.buildingMats[Math.floor(Math.random() * this.buildingMats.length)];
      const rMat = this.roofMats[Math.floor(Math.random() * this.roofMats.length)];

      const bx = side * (startX + width * 0.5);
      const bz = zCursor + depth * 0.5;

      const body = new THREE.Mesh(this.geos.box, bMat);
      body.scale.set(width, height, depth - 0.35);
      body.position.set(bx, height * 0.5 - 0.1, bz);
      group.add(body);

      // Roof cap / parapet
      const roof = new THREE.Mesh(this.geos.box, rMat);
      roof.scale.set(width + 0.2, 0.35, depth - 0.15);
      roof.position.set(bx, height + 0.05, bz);
      group.add(roof);

      // Simple sunlit awning on ground floor facing the street
      if (Math.random() > 0.35) {
        const awMat = this.awningMats[Math.floor(Math.random() * this.awningMats.length)];
        const awning = new THREE.Mesh(this.geos.box, awMat);
        awning.scale.set(0.9, 0.18, depth * 0.6);
        awning.position.set(bx - side * (width * 0.5 + 0.35), 2.35, bz);
        awning.rotation.z = side * 0.25;
        group.add(awning);
      }

      // Low-poly window strips facing the street (very cheap draw geometry)
      const floors = Math.min(4, Math.floor((height - 2.6) / 2.2));
      for (let f = 0; f < floors; f++) {
        const wy = 3.4 + f * 2.15;
        const winMat = Math.random() > 0.4 ? this.mats.windowLit : this.mats.windowDark;
        const win = new THREE.Mesh(this.geos.box, winMat);
        win.scale.set(0.08, 0.82, depth * 0.62);
        win.position.set(bx - side * (width * 0.5 + 0.03), wy, bz);
        group.add(win);
      }

      zCursor += depth + 0.4;
    }
  }

  clearChunkHazards(chunk) {
    while (chunk.dynamicItems.children.length > 0) {
      chunk.dynamicItems.remove(chunk.dynamicItems.children[0]);
    }
    chunk.obstacles = [];
    chunk.coins = [];
  }

  populateChunkHazards(chunk) {
    this.clearChunkHazards(chunk);

    // Choose 1 or 2 lanes to place obstacles (never block all 3 lanes!)
    const lanes = [0, 1, 2];
    const shuffle = lanes.sort(() => Math.random() - 0.5);
    const numObstacles = Math.random() < 0.42 ? 2 : 1;
    const chosenObstacleLanes = shuffle.slice(0, numObstacles);
    const safeLane = shuffle[2];

    for (const laneIdx of chosenObstacleLanes) {
      const x = LANE_X[laneIdx];
      const zLocal = (Math.random() - 0.5) * 3.0;
      const roll = Math.random();

      if (roll < 0.46) {
        // Low red/white barrier (JUMP OVER!)
        const barrier = this.buildBarrier();
        barrier.position.set(x, 0, zLocal);
        chunk.dynamicItems.add(barrier);
        chunk.obstacles.push({
          mesh: barrier,
          type: 'barrier',
          lane: laneIdx - 1,
          x,
          zLocal,
          halfW: 0.92,
          halfD: 0.34,
          height: 1.05,
          jumpable: true,
          hit: false
        });

        // Coin arc inviting the player to jump over it!
        this.spawnCoinArc(chunk, x, zLocal);
      } else if (roll < 0.76) {
        // Cluster of low orange cones (JUMP OVER!)
        const cones = this.buildCones();
        cones.position.set(x, 0, zLocal);
        chunk.dynamicItems.add(cones);
        chunk.obstacles.push({
          mesh: cones,
          type: 'cones',
          lane: laneIdx - 1,
          x,
          zLocal,
          halfW: 0.8,
          halfD: 0.36,
          height: 0.82,
          jumpable: true,
          hit: false
        });
        this.spawnCoinArc(chunk, x, zLocal);
      } else {
        // Tall city tram blocking the lane (must dodge to another lane)
        const tram = this.buildTram();
        tram.position.set(x, 0, zLocal);
        chunk.dynamicItems.add(tram);
        chunk.obstacles.push({
          mesh: tram,
          type: 'tram',
          lane: laneIdx - 1,
          x,
          zLocal,
          halfW: 0.98,
          halfD: 2.35,
          height: 2.95,
          jumpable: false,
          hit: false
        });
      }
    }

    // Coin line along the safe lane
    if (Math.random() < 0.82) {
      const x = LANE_X[safeLane];
      for (let i = -2; i <= 2; i++) {
        this.spawnCoin(chunk, x, 0.88, i * 1.65);
      }
    }
  }

  buildBarrier() {
    const g = new THREE.Group();
    const railTop = new THREE.Mesh(this.geos.box, this.mats.barrierRed);
    railTop.scale.set(1.9, 0.36, 0.16);
    railTop.position.y = 0.88;
    const stripeCenter = new THREE.Mesh(this.geos.box, this.mats.barrierWhite);
    stripeCenter.scale.set(0.75, 0.38, 0.18);
    stripeCenter.position.y = 0.88;

    const legGeo = this.geos.box;
    const legL = new THREE.Mesh(legGeo, this.mats.metalLeg);
    legL.scale.set(0.14, 0.95, 0.14);
    legL.position.set(-0.78, 0.45, 0);
    const legR = new THREE.Mesh(legGeo, this.mats.metalLeg);
    legR.scale.set(0.14, 0.95, 0.14);
    legR.position.set(0.78, 0.45, 0);

    g.add(railTop, stripeCenter, legL, legR);
    return g;
  }

  buildCones() {
    const g = new THREE.Group();
    for (const cx of [-0.55, 0, 0.55]) {
      const base = new THREE.Mesh(this.geos.box, this.mats.metalLeg);
      base.scale.set(0.46, 0.08, 0.46);
      base.position.set(cx, 0.04, 0);
      const cone = new THREE.Mesh(this.geos.cone, this.mats.coneOrange);
      cone.position.set(cx, 0.43, 0);
      g.add(base, cone);
    }
    return g;
  }

  buildTram() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(this.geos.box, this.mats.tramBody);
    body.scale.set(1.98, 2.75, 4.7);
    body.position.y = 1.48;

    const stripe = new THREE.Mesh(this.geos.box, this.mats.tramStripe);
    stripe.scale.set(2.02, 0.28, 4.74);
    stripe.position.y = 1.05;

    const windshield = new THREE.Mesh(this.geos.box, this.mats.tramGlass);
    windshield.scale.set(1.64, 0.9, 4.76);
    windshield.position.y = 2.02;

    const headlightL = new THREE.Mesh(this.geos.box, this.mats.lampBulb);
    headlightL.scale.set(0.32, 0.24, 0.12);
    headlightL.position.set(-0.62, 0.65, 2.36);
    const headlightR = new THREE.Mesh(this.geos.box, this.mats.lampBulb);
    headlightR.scale.set(0.32, 0.24, 0.12);
    headlightR.position.set(0.62, 0.65, 2.36);

    g.add(body, stripe, windshield, headlightL, headlightR);
    return g;
  }

  spawnCoin(chunk, x, y, zLocal) {
    const mesh = new THREE.Mesh(this.geos.coin, this.mats.coin);
    mesh.position.set(x, y, zLocal);
    chunk.dynamicItems.add(mesh);
    chunk.coins.push({ mesh, x, y, zLocal, collected: false });
  }

  spawnCoinArc(chunk, x, centerZ) {
    const offsets = [-2.2, -1.1, 0, 1.1, 2.2];
    const heights = [0.95, 1.72, 2.15, 1.72, 0.95];
    for (let i = 0; i < offsets.length; i++) {
      this.spawnCoin(chunk, x, heights[i], centerZ + offsets[i]);
    }
  }

  setRunnerLane(lane) {
    this.runnerState.lane = Math.max(-1, Math.min(1, lane));
  }

  triggerJump() {
    if (!this.runnerState.grounded) return false;
    this.runnerState.grounded = false;
    this.runnerState.vy = 13.8;
    this.runnerState.squash = 1.24;
    this.spawnBurst(this.runnerState.x, 0.2, 0, 0xf1ede4, 5);
    return true;
  }

  update(dt, speed, playing, onCoin, onCrash) {
    // Advance chunks toward the player (+Z)
    if (playing && speed > 0) {
      const dz = speed * dt;
      this.distance += dz;

      for (const chunk of this.chunks) {
        chunk.group.position.z += dz;
        if (chunk.group.position.z > CHUNK_LENGTH * 1.15) {
          // Find furthest chunk back and recycle behind it
          let minZ = Infinity;
          for (const other of this.chunks) {
            if (other.group.position.z < minZ) minZ = other.group.position.z;
          }
          chunk.group.position.z = minZ - CHUNK_LENGTH;
          this.populateChunkHazards(chunk);
        }
      }
    }

    // Smooth runner lane steering with slight lean
    const targetX = LANE_X[this.runnerState.lane + 1];
    const dx = targetX - this.runnerState.x;
    this.runnerState.x += dx * Math.min(1, dt * 15);
    this.runner.position.x = this.runnerState.x;
    this.runner.rotation.z = THREE.MathUtils.clamp(-dx * 0.14, -0.24, 0.24);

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
        this.spawnBurst(this.runnerState.x, 0.12, 0, 0xd5cfc4, 4);
      }
    }

    this.runner.position.y = this.runnerState.y;
    this.runnerState.squash += (1 - this.runnerState.squash) * Math.min(1, dt * 14);
    const inv = 1 / Math.sqrt(Math.max(0.5, this.runnerState.squash));
    this.runner.scale.set(inv, this.runnerState.squash, inv);

    // Ground contact shadow shrinks with jump height
    const shadowScale = Math.max(0.38, 1 - this.runnerState.y * 0.22);
    this.runnerShadow.position.x = this.runnerState.x;
    this.runnerShadow.scale.setScalar(shadowScale);

    // Articulated stride animation tied to running speed
    const { leftArm, rightArm, leftLeg, rightLeg } = this.runner.userData;
    if (playing && speed > 0.25 && this.runnerState.grounded) {
      this.runnerState.stridePhase += dt * (4.5 + speed * 0.85);
      const swing = Math.sin(this.runnerState.stridePhase) * Math.min(1.05, 0.35 + speed * 0.05);
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.85;
      rightArm.rotation.x = swing * 0.85;
      this.runner.position.y += Math.abs(Math.cos(this.runnerState.stridePhase)) * 0.08;
    } else if (!this.runnerState.grounded) {
      // Dynamic mid-air jump tuck
      leftLeg.rotation.x = 0.55;
      rightLeg.rotation.x = -0.35;
      leftArm.rotation.x = -0.85;
      rightArm.rotation.x = -0.85;
    } else {
      // Relaxed idle pose
      leftLeg.rotation.x *= 0.85;
      rightLeg.rotation.x *= 0.85;
      leftArm.rotation.x *= 0.85;
      rightArm.rotation.x *= 0.85;
    }

    // Spin coins & check collisions
    const rX = this.runnerState.x;
    const rY = this.runnerState.y;
    const spin = dt * 3.8;

    for (const chunk of this.chunks) {
      const cz = chunk.group.position.z;

      for (const coin of chunk.coins) {
        if (coin.collected) continue;
        coin.mesh.rotation.y += spin;

        if (!playing) continue;
        const wz = cz + coin.zLocal;
        if (Math.abs(wz) < 0.88 && Math.abs(coin.x - rX) < 0.92 && Math.abs(coin.y - (rY + 0.95)) < 1.2) {
          coin.collected = true;
          coin.mesh.visible = false;
          this.spawnBurst(coin.x, coin.y, wz, 0xffd166, 7);
          if (onCoin) onCoin();
        }
      }

      if (!playing) continue;
      for (const obs of chunk.obstacles) {
        if (obs.hit) continue;
        const wz = cz + obs.zLocal;
        const hitZ = Math.abs(wz) < obs.halfD + 0.35;
        const hitX = Math.abs(obs.x - rX) < obs.halfW * 0.78 + 0.25;
        if (hitZ && hitX) {
          if (obs.jumpable && rY > obs.height * 0.74) {
            continue; // Cleanly jumped over!
          }
          obs.hit = true;
          this.spawnBurst(rX, rY + 0.9, 0, 0xe85d4a, 12);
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
