// Holiday Shop Catalog: 10 playable low-poly characters & 6 miniature companion pets

export const CHARACTERS = [
  { id: 'classic_santa', name: 'Classic Santa', price: 0, icon: '🎅', desc: 'Red coat, gold glasses & toy sack' },
  { id: 'frost_santa', name: 'Frost Santa', price: 40, icon: '❄️', desc: 'Icy royal-blue winter coat' },
  { id: 'emerald_santa', name: 'Emerald Santa', price: 80, icon: '🎄', desc: 'Forest-green suit with gold trim' },
  { id: 'holiday_elf', name: 'Holiday Elf', price: 90, icon: '🧝', desc: 'Pointy hat & jingle-bell speed' },
  { id: 'snowman', name: 'Snowman Buddy', price: 100, icon: '⛄', desc: 'Top hat, carrot nose & cozy scarf' },
  { id: 'rudolph', name: 'Rudolph Runner', price: 120, icon: '🦌', desc: 'Bipedal reindeer with glowing nose' },
  { id: 'gingerbread', name: 'Gingerbread Hero', price: 140, icon: '🍪', desc: 'Spiced cookie with icing trim' },
  { id: 'golden_santa', name: 'Golden Santa', price: 150, icon: '👑', desc: 'Royal burgundy & gilded coat' },
  { id: 'xmas_tree', name: 'Walking Xmas Tree', price: 180, icon: '🌟', desc: 'Pine tree with boots & star topper' },
  { id: 'nutcracker', name: 'Nutcracker Guard', price: 220, icon: '💂', desc: 'Tall shako hat & gold epaulets' }
];

export const PETS = [
  { id: 'chick', name: 'Baby Chick', price: 40, icon: '🐥', desc: 'Fluffy hopping yellow chick' },
  { id: 'bird', name: 'Snow Bird', price: 50, icon: '🐦', desc: 'Tiny icy-blue winter bird' },
  { id: 'duck', name: 'Little Duck', price: 60, icon: '🦆', desc: 'Cute waddling white duck' },
  { id: 'reindeer', name: 'Mini Reindeer', price: 70, icon: '🦌', desc: 'Tiny Rudolph prancing beside you' },
  { id: 'chicken', name: 'Farm Chicken', price: 85, icon: '🐔', desc: 'Plucky hen with red comb' },
  { id: 'pup', name: 'Gingerbread Pup', price: 110, icon: '🐶', desc: 'Sweet cookie puppy with bow' }
];

function buildSantaVariant(THREE, shared, opts) {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshLambertMaterial({ color: opts.coat, flatShading: true });
  const trimMat = new THREE.MeshLambertMaterial({ color: opts.trim });
  const accentMat = new THREE.MeshLambertMaterial({ color: opts.accent });
  const beltMat = new THREE.MeshLambertMaterial({ color: opts.belt || 0x1e293b });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const cheekMat = new THREE.MeshBasicMaterial({ color: 0xf28482 });
  const sackMat = new THREE.MeshLambertMaterial({ color: opts.sack || 0x8d5524, flatShading: true });

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.78, 8), coatMat);
  torso.position.y = 1.02;
  g.add(torso);

  const furHem = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.46, 0.16, 8), trimMat);
  furHem.position.y = 0.68;
  const furStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.74, 0.1), trimMat);
  furStrip.position.set(0, 1.02, -0.36);
  const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.085, 6, 10), trimMat);
  furCollar.rotation.x = Math.PI / 2;
  furCollar.position.y = 1.42;
  g.add(furHem, furStrip, furCollar);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.415, 0.425, 0.13, 8), beltMat);
  belt.position.y = 0.94;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.17, 0.09), accentMat);
  buckle.position.set(0, 0.94, -0.4);
  const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.1), beltMat);
  buckleInner.position.set(0, 0.94, -0.41);
  g.add(belt, buckle, buckleInner);

  // Bulging toy sack with peeking gifts
  const sackGroup = new THREE.Group();
  sackGroup.position.set(0, 1.12, 0.36);
  sackGroup.rotation.x = 0.14;
  const sackBody = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), sackMat);
  sackBody.scale.set(1.05, 1.15, 0.85);
  const sackTie = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.12, 7), accentMat);
  sackTie.position.y = 0.34;
  const g1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshLambertMaterial({ color: 0x22c58b }));
  g1.position.set(-0.14, 0.45, 0.04);
  g1.rotation.set(0.2, 0.5, 0.15);
  const g2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshLambertMaterial({ color: 0x38bdf8 }));
  g2.position.set(0.16, 0.42, -0.02);
  g2.rotation.set(-0.15, 0.3, -0.2);
  const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 6), shared.candyRed);
  cane.position.set(0.04, 0.56, 0.1);
  cane.rotation.z = 0.32;
  sackGroup.add(sackBody, sackTie, g1, g2, cane);
  g.add(sackGroup);

  // Sculpted stylized head with golden spectacles
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.68, 0);
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.44), shared.santaSkin);
  const facePlane = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.36, 0.1), shared.santaSkin);
  facePlane.position.set(0, -0.01, -0.2);
  headGroup.add(cranium, facePlane);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.1), shared.santaSkin);
    ear.position.set(sx * 0.25, 0, 0);
    const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.16), shared.santaWhite);
    sideburn.position.set(sx * 0.22, -0.05, -0.14);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.042, 0.05), shared.santaWhite);
    brow.position.set(sx * 0.1, 0.1, -0.255);
    brow.rotation.z = sx * 0.18;
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.04), eyeMat);
    eye.position.set(sx * 0.095, 0.035, -0.255);
    const glint = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.045), shared.santaWhite);
    glint.position.set(sx * 0.082, 0.048, -0.258);
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.065, 0.05), cheekMat);
    cheek.position.set(sx * 0.14, -0.04, -0.245);
    const lensRim = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 6, 12), accentMat);
    lensRim.position.set(sx * 0.095, 0.03, -0.268);
    headGroup.add(ear, sideburn, brow, eye, glint, cheek, lensRim);
  }

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.018, 0.02), accentMat);
  bridge.position.set(0, 0.035, -0.27);
  const nose = new THREE.Mesh(new THREE.DodecahedronGeometry(0.058, 0), cheekMat);
  nose.scale.set(1.15, 0.9, 1.0);
  nose.position.set(0, -0.02, -0.285);
  headGroup.add(bridge, nose);

  for (const sx of [-1, 1]) {
    const si = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.09), shared.santaWhite);
    si.position.set(sx * 0.075, -0.08, -0.26);
    si.rotation.z = -sx * 0.22;
    const sc = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.08), shared.santaWhite);
    sc.position.set(sx * 0.16, -0.065, -0.245);
    sc.rotation.z = sx * 0.35;
    headGroup.add(si, sc);
  }

  const beardBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.3), shared.santaWhite);
  beardBack.position.set(0, -0.17, -0.08);
  const beardMid = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.22), shared.santaWhite);
  beardMid.position.set(0, -0.24, -0.16);
  const beardTip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.24, 6), shared.santaWhite);
  beardTip.rotation.x = Math.PI;
  beardTip.position.set(0, -0.4, -0.2);
  const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.12), shared.santaWhite);
  backHair.position.set(0, -0.06, 0.21);
  headGroup.add(beardBack, beardMid, beardTip, backHair);

  const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 6, 12), trimMat);
  hatBrim.rotation.x = Math.PI / 2;
  hatBrim.position.y = 0.2;
  const hatBase = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.44, 8), coatMat);
  hatBase.position.set(0, 0.38, 0.04);
  hatBase.rotation.x = 0.28;
  const hatTail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 6), coatMat);
  hatTail.position.set(0.11, 0.5, 0.23);
  hatTail.rotation.set(1.18, 0, -0.48);
  const pom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), trimMat);
  pom.position.set(0.18, 0.41, 0.41);
  headGroup.add(hatBrim, hatBase, hatTail, pom);
  g.add(headGroup);

  // Articulated two-segment arms
  const buildArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.45, 1.34, 0);
    const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.145, 0), coatMat);
    shoulder.scale.set(1.05, 0.95, 1.0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.28, 7), coatMat);
    upper.position.set(side * 0.04, -0.16, 0.01);
    upper.rotation.z = side * 0.18;
    const forearmGroup = new THREE.Group();
    forearmGroup.position.set(side * 0.07, -0.29, 0.0);
    forearmGroup.rotation.x = -0.58;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.088, 0.26, 7), coatMat);
    forearm.position.y = -0.11;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.036, 6, 10), trimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.23;
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.12), beltMat);
    palm.position.y = -0.32;
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.06), beltMat);
    thumb.position.set(-side * 0.085, -0.29, -0.02);
    thumb.rotation.z = -side * 0.45;
    forearmGroup.add(forearm, cuff, palm, thumb);
    pivot.add(shoulder, upper, forearmGroup);
    return pivot;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  g.add(leftArm, rightArm);

  // Legs with fur-cuffed boots
  const buildLeg = (sx) => {
    const legGeo = new THREE.CylinderGeometry(0.11, 0.105, 0.48, 6);
    legGeo.translate(0, -0.24, 0);
    const leg = new THREE.Mesh(legGeo, coatMat);
    leg.position.set(sx * 0.18, 0.66, 0);
    const bc = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 6), trimMat);
    bc.position.y = -0.46;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.36), beltMat);
    boot.position.set(0, -0.56, -0.05);
    leg.add(bc, boot);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  g.add(leftLeg, rightLeg);

  g.userData = { leftArm, rightArm, leftLeg, rightLeg };
  return g;
}

function buildLimbs(THREE, bodyMat, shoeMat, yHip = 0.62, ySh = 1.32, xSh = 0.42) {
  const mkArm = (side) => {
    const p = new THREE.Group();
    p.position.set(side * xSh, ySh, 0);
    const sh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), bodyMat);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.42, 6), bodyMat);
    seg.position.y = -0.22;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.12), shoeMat);
    hand.position.y = -0.44;
    p.add(sh, seg, hand);
    return p;
  };
  const mkLeg = (side) => {
    const legGeo = new THREE.CylinderGeometry(0.105, 0.095, yHip - 0.14, 6);
    legGeo.translate(0, -(yHip - 0.14) * 0.5, 0);
    const leg = new THREE.Mesh(legGeo, bodyMat);
    leg.position.set(side * 0.18, yHip, 0);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.34), shoeMat);
    foot.position.set(0, -(yHip - 0.09), -0.05);
    leg.add(foot);
    return leg;
  };
  return {
    leftArm: mkArm(-1),
    rightArm: mkArm(1),
    leftLeg: mkLeg(-1),
    rightLeg: mkLeg(1)
  };
}

export function buildCharacterMesh(THREE, shared, id = 'classic_santa') {
  if (id === 'classic_santa') {
    return buildSantaVariant(THREE, shared, { coat: 0xd62828, trim: 0xf8fafc, accent: 0xf5b82e, belt: 0x1e293b, sack: 0x8d5524 });
  }
  if (id === 'frost_santa') {
    return buildSantaVariant(THREE, shared, { coat: 0x1d4ed8, trim: 0xe0f2fe, accent: 0x38bdf8, belt: 0x0f172a, sack: 0x0284c7 });
  }
  if (id === 'emerald_santa') {
    return buildSantaVariant(THREE, shared, { coat: 0x15803d, trim: 0xfef3c7, accent: 0xf5b82e, belt: 0x7f1d1d, sack: 0xb91c1c });
  }
  if (id === 'golden_santa') {
    return buildSantaVariant(THREE, shared, { coat: 0x7f1d1d, trim: 0xfde68a, accent: 0xfbbf24, belt: 0x451a03, sack: 0xd97706 });
  }

  if (id === 'xmas_tree') {
    const g = new THREE.Group();
    const trunkMat = shared.trunk;
    const pineMat = new THREE.MeshLambertMaterial({ color: 0x166534, flatShading: true });
    const bootMat = shared.santaBelt;
    const goldMat = shared.santaGold;

    // Stacked festive pine body
    const t1 = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.92, 7), pineMat);
    t1.position.y = 1.02;
    const t2 = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.85, 7), pineMat);
    t2.position.y = 1.56;
    const t3 = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.7, 7), pineMat);
    t3.position.y = 2.02;
    const snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.3, 6), shared.santaWhite);
    snowCap.position.y = 2.26;

    // Bright glowing star topper!
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    star.position.y = 2.52;

    // Colorful baubles wrapped around the tree
    const baubleColors = [0xef4444, 0xfacc15, 0x38bdf8, 0xf472b6];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const tierY = i % 2 === 0 ? 0.92 : 1.48;
      const r = i % 2 === 0 ? 0.56 : 0.42;
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 6, 5),
        new THREE.MeshBasicMaterial({ color: baubleColors[i % baubleColors.length] })
      );
      b.position.set(Math.cos(ang) * r, tierY, Math.sin(ang) * r);
      g.add(b);
    }

    g.add(t1, t2, t3, snowCap, star);
    const limbs = buildLimbs(THREE, trunkMat, bootMat, 0.64, 1.24, 0.52);
    g.add(limbs.leftArm, limbs.rightArm, limbs.leftLeg, limbs.rightLeg);
    g.userData = limbs;
    return g;
  }

  if (id === 'rudolph') {
    const g = new THREE.Group();
    const fur = shared.reindeerBody;
    const belly = shared.reindeerLight;
    const hoof = shared.antler;
    const scarf = new THREE.MeshLambertMaterial({ color: 0xdc2626 });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.8, 7), fur);
    torso.position.y = 1.02;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.16), belly);
    chest.position.set(0, 1.02, -0.28);
    const neckScarf = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.08, 6, 10), scarf);
    neckScarf.rotation.x = Math.PI / 2;
    neckScarf.position.y = 1.44;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.56), fur);
    head.position.set(0, 1.68, -0.06);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), shared.rudolphNose);
    nose.position.set(0, 1.66, -0.38);

    // Branched antlers
    for (const s of [-1, 1]) {
      const a1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.08), hoof);
      a1.position.set(s * 0.22, 2.08, 0.02);
      a1.rotation.z = -s * 0.36;
      const a2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.07), hoof);
      a2.position.set(s * 0.36, 2.18, -0.04);
      a2.rotation.z = -s * 0.9;
      g.add(a1, a2);
    }

    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), shared.santaWhite);
    tail.position.set(0, 0.78, 0.38);
    g.add(torso, chest, neckScarf, head, nose, tail);
    const limbs = buildLimbs(THREE, fur, hoof, 0.66, 1.32, 0.4);
    g.add(limbs.leftArm, limbs.rightArm, limbs.leftLeg, limbs.rightLeg);
    g.userData = limbs;
    return g;
  }

  if (id === 'snowman') {
    const g = new THREE.Group();
    const snowMat = shared.santaWhite;
    const coalMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const scarfMat = shared.santaRed;
    const carrotMat = new THREE.MeshLambertMaterial({ color: 0xf97316 });

    const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), snowMat);
    base.position.y = 0.88;
    const mid = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), snowMat);
    mid.position.y = 1.32;
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), snowMat);
    head.position.y = 1.72;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 6, 10), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.5;
    const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 6), carrotMat);
    carrot.rotation.x = -Math.PI / 2;
    carrot.position.set(0, 1.72, -0.34);

    // Top hat
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 10), coalMat);
    brim.position.y = 1.94;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.34, 10), coalMat);
    top.position.y = 2.12;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.07, 10), scarfMat);
    band.position.y = 1.99;

    g.add(base, mid, head, scarf, carrot, brim, top, band);
    const limbs = buildLimbs(THREE, shared.trunk, scarfMat, 0.56, 1.34, 0.4);
    g.add(limbs.leftArm, limbs.rightArm, limbs.leftLeg, limbs.rightLeg);
    g.userData = limbs;
    return g;
  }

  if (id === 'holiday_elf') {
    const g = new THREE.Group();
    const green = new THREE.MeshLambertMaterial({ color: 0x16a34a, flatShading: true });
    const red = shared.santaRed;
    const gold = shared.santaGold;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.68, 7), green);
    torso.position.y = 0.98;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 6), red);
    collar.position.y = 1.34;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.4), shared.santaSkin);
    head.position.y = 1.62;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 6), green);
    hat.position.set(0, 2.04, 0.08);
    hat.rotation.x = 0.34;
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), gold);
    bell.position.set(0, 2.24, 0.28);
    g.add(torso, collar, head, hat, bell);

    const limbs = buildLimbs(THREE, red, gold, 0.64, 1.26, 0.36);
    g.add(limbs.leftArm, limbs.rightArm, limbs.leftLeg, limbs.rightLeg);
    g.userData = limbs;
    return g;
  }

  if (id === 'gingerbread') {
    const g = new THREE.Group();
    const cookie = new THREE.MeshLambertMaterial({ color: 0xb45309, flatShading: true });
    const icing = shared.santaWhite;
    const gumRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const gumGreen = new THREE.MeshBasicMaterial({ color: 0x22c55e });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.28), cookie);
    body.position.y = 1.04;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.26, 12), cookie);
    head.rotation.x = Math.PI / 2;
    head.position.y = 1.68;
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), gumRed);
    b1.position.set(0, 1.16, -0.16);
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), gumGreen);
    b2.position.set(0, 0.92, -0.16);
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.1), gumRed);
    bow.position.set(0, 1.38, -0.16);
    const icingBelt = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.32), icing);
    icingBelt.position.y = 0.7;

    g.add(body, head, b1, b2, bow, icingBelt);
    const limbs = buildLimbs(THREE, cookie, icing, 0.64, 1.3, 0.42);
    g.add(limbs.leftArm, limbs.rightArm, limbs.leftLeg, limbs.rightLeg);
    g.userData = limbs;
    return g;
  }

  // Nutcracker Guard
  const g = new THREE.Group();
  const royalRed = new THREE.MeshLambertMaterial({ color: 0xb91c1c, flatShading: true });
  const navy = new THREE.MeshLambertMaterial({ color: 0x1e3a8a, flatShading: true });
  const gold = shared.santaGold;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.76, 0.42), royalRed);
  torso.position.y = 1.02;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.45), gold);
  trim.position.y = 1.02;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.46), shared.santaBelt);
  belt.position.y = 0.76;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), shared.santaSkin);
  head.position.y = 1.62;
  const beard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.16), shared.santaWhite);
  beard.position.set(0, 1.44, -0.18);
  const shako = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.62, 10), shared.santaBelt);
  shako.position.y = 2.12;
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.08), gold);
  badge.position.set(0, 2.08, -0.26);
  const epL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), gold);
  epL.position.set(-0.42, 1.38, 0);
  const epR = epL.clone();
  epR.position.x = 0.42;

  g.add(torso, trim, belt, head, beard, shako, badge, epL, epR);
  const limbs = buildLimbs(THREE, navy, shared.santaBelt, 0.64, 1.3, 0.42);
  g.add(limbs.leftArm, limbs.rightArm, limbs.leftLeg, limbs.rightLeg);
  g.userData = limbs;
  return g;
}

export function buildPetMesh(THREE, shared, id) {
  if (!id) return null;
  const g = new THREE.Group();
  let wings = [];
  let legs = [];

  if (id === 'chick') {
    const yellow = new THREE.MeshLambertMaterial({ color: 0xfde047, flatShading: true });
    const orange = new THREE.MeshLambertMaterial({ color: 0xf97316 });
    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), yellow);
    body.position.y = 0.34;
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), yellow);
    head.position.set(0, 0.6, -0.12);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), orange);
    beak.rotation.x = -Math.PI / 2;
    beak.position.set(0, 0.58, -0.34);
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.24), yellow);
      w.position.set(s * 0.28, 0.36, 0);
      g.add(w);
      wings.push({ mesh: w, side: s });
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.08), orange);
      leg.position.set(s * 0.1, 0.09, 0);
      g.add(leg);
      legs.push(leg);
    }
    g.add(body, head, beak);
  } else if (id === 'bird') {
    const sky = new THREE.MeshLambertMaterial({ color: 0x38bdf8, flatShading: true });
    const belly = shared.santaWhite;
    const orange = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.42), sky);
    body.position.y = 0.48;
    const breast = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.22), belly);
    breast.position.set(0, 0.44, -0.14);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), orange);
    beak.rotation.x = -Math.PI / 2;
    beak.position.set(0, 0.52, -0.28);
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.22), sky);
      w.position.set(s * 0.28, 0.52, 0.02);
      g.add(w);
      wings.push({ mesh: w, side: s });
    }
    g.add(body, breast, beak);
  } else if (id === 'duck') {
    const white = shared.santaWhite;
    const orange = new THREE.MeshLambertMaterial({ color: 0xf97316 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.3, 0.52), white);
    body.position.y = 0.32;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.28), white);
    head.position.set(0, 0.58, -0.18);
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.18), orange);
    bill.position.set(0, 0.54, -0.36);
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.3), white);
      w.position.set(s * 0.22, 0.34, 0.02);
      g.add(w);
      wings.push({ mesh: w, side: s });
      const ft = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.18), orange);
      ft.position.set(s * 0.12, 0.04, -0.02);
      g.add(ft);
      legs.push(ft);
    }
    g.add(body, head, bill);
  } else if (id === 'chicken') {
    const white = shared.santaWhite;
    const red = shared.santaRed;
    const orange = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), white);
    body.position.y = 0.36;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), white);
    head.position.set(0, 0.62, -0.18);
    const comb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.2), red);
    comb.position.set(0, 0.78, -0.18);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), orange);
    beak.rotation.x = -Math.PI / 2;
    beak.position.set(0, 0.6, -0.34);
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.26), white);
      w.position.set(s * 0.28, 0.38, 0);
      g.add(w);
      wings.push({ mesh: w, side: s });
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.08), orange);
      leg.position.set(s * 0.11, 0.1, 0);
      g.add(leg);
      legs.push(leg);
    }
    g.add(body, head, comb, beak);
  } else if (id === 'pup') {
    const brown = new THREE.MeshLambertMaterial({ color: 0xb45309, flatShading: true });
    const bow = shared.santaRed;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.48), brown);
    body.position.y = 0.32;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.3), brown);
    head.position.set(0, 0.52, -0.22);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.32), bow);
    collar.position.set(0, 0.4, -0.18);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.08), brown);
    tail.position.set(0, 0.46, 0.24);
    tail.rotation.x = 0.4;
    for (const [lx, lz] of [[-0.12, -0.16], [0.12, -0.16], [-0.12, 0.16], [0.12, 0.16]]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), brown);
      l.position.set(lx, 0.11, lz);
      g.add(l);
      legs.push(l);
    }
    g.add(body, head, collar, tail);
  } else {
    // Mini Reindeer pet!
    const fur = shared.reindeerBody;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.52), fur);
    body.position.y = 0.36;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.32), fur);
    head.position.set(0, 0.62, -0.22);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), shared.rudolphNose);
    nose.position.set(0, 0.62, -0.4);
    for (const s of [-1, 1]) {
      const ant = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.04), shared.antler);
      ant.position.set(s * 0.1, 0.82, -0.18);
      ant.rotation.z = -s * 0.35;
      g.add(ant);
    }
    for (const [lx, lz] of [[-0.11, -0.18], [0.11, -0.18], [-0.11, 0.18], [0.11, 0.18]]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.07), fur);
      l.position.set(lx, 0.12, lz);
      g.add(l);
      legs.push(l);
    }
    g.add(body, head, nose);
  }

  g.userData = { wings, legs };
  return g;
}
