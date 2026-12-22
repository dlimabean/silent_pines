import * as THREE from 'three';

function createAntler(side, mat) {
  const group = new THREE.Group();

  // Main sweeping beam
  const beam1 = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.34, 6), mat);
  beam1.position.set(side * 0.08, 0.14, -0.04);
  beam1.rotation.set(-0.35, 0, -side * 0.45);
  group.add(beam1);

  const beam2 = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.015, 0.28, 6), mat);
  beam2.position.set(side * 0.21, 0.34, -0.09);
  beam2.rotation.set(0.18, 0, -side * 0.28);
  group.add(beam2);

  // Forward brow tine
  const tine1 = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, 0.16, 5), mat);
  tine1.position.set(side * 0.12, 0.23, 0.04);
  tine1.rotation.set(0.65, 0, -side * 0.18);
  group.add(tine1);

  // Upper fork tine
  const tine2 = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.01, 0.18, 5), mat);
  tine2.position.set(side * 0.26, 0.42, 0.01);
  tine2.rotation.set(0.5, 0, -side * 0.05);
  group.add(tine2);

  return group;
}

function createLeg(coatMat, hoofMat) {
  const hip = new THREE.Group();

  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.046, 0.46, 8), coatMat);
  upper.position.y = -0.22;
  upper.castShadow = true;
  hip.add(upper);

  const knee = new THREE.Group();
  knee.position.y = -0.44;
  hip.add(knee);

  const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.028, 0.46, 7), coatMat);
  lower.position.y = -0.22;
  lower.castShadow = true;
  knee.add(lower);

  const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.08, 7), hoofMat);
  hoof.position.y = -0.46;
  knee.add(hoof);

  return { hip, knee };
}

function buildDeerMesh({ hasAntlers = false, scale = 1.0, coatHex = 0x6f5542 }) {
  const root = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({
    color: coatHex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xc8bba8,
    roughness: 0.9,
    metalness: 0.0,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1b1614,
    roughness: 0.55,
    metalness: 0.08,
  });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: 0xc8bca6,
    roughness: 0.72,
    metalness: 0.05,
  });

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.96;
  root.add(bodyGroup);

  // Torso (rounded capsule-like silhouette)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.72, 8, 12), coatMat);
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(0.92, 1.0, 1.04);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Subtle pale winter underbelly
  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.58, 6, 10), bellyMat);
  belly.rotation.x = Math.PI / 2;
  belly.position.set(0, -0.1, 0.0);
  bodyGroup.add(belly);

  // White-tailed rump / tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.08, -0.52);
  bodyGroup.add(tailPivot);

  const tailTop = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 6), coatMat);
  tailTop.rotation.x = -2.35;
  tailTop.position.set(0, -0.05, -0.06);
  tailPivot.add(tailTop);

  const tailWhite = new THREE.Mesh(new THREE.SphereGeometry(0.055, 7, 6), bellyMat);
  tailWhite.scale.set(0.9, 1.3, 0.6);
  tailWhite.position.set(0, -0.04, -0.04);
  tailPivot.add(tailWhite);

  // Articulated neck & head
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.12, 0.42);
  bodyGroup.add(neckPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.155, 0.54, 9), coatMat);
  neck.position.set(0, 0.24, 0.1);
  neck.rotation.x = 0.36;
  neck.castShadow = true;
  neckPivot.add(neck);

  const throat = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 0.44, 7), bellyMat);
  throat.position.set(0, 0.2, 0.16);
  throat.rotation.x = 0.36;
  neckPivot.add(throat);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.48, 0.2);
  neckPivot.add(headPivot);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), coatMat);
  cranium.scale.set(0.88, 0.95, 1.15);
  cranium.castShadow = true;
  headPivot.add(cranium);

  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.095, 0.24, 8), coatMat);
  snout.rotation.x = Math.PI / 2 + 0.14;
  snout.position.set(0, -0.035, 0.18);
  snout.castShadow = true;
  headPivot.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.038, 7, 6), darkMat);
  nose.position.set(0, -0.04, 0.295);
  headPivot.add(nose);

  // Eyes
  const eyeGeo = new THREE.SphereGeometry(0.022, 6, 6);
  const eyeL = new THREE.Mesh(eyeGeo, darkMat);
  eyeL.position.set(0.095, 0.025, 0.085);
  const eyeR = new THREE.Mesh(eyeGeo, darkMat);
  eyeR.position.set(-0.095, 0.025, 0.085);
  headPivot.add(eyeL, eyeR);

  // Ears
  const earGeo = new THREE.ConeGeometry(0.048, 0.19, 6);
  const earL = new THREE.Mesh(earGeo, coatMat);
  earL.position.set(0.11, 0.12, -0.04);
  earL.rotation.set(-0.22, 0.2, -0.68);
  const earR = new THREE.Mesh(earGeo, coatMat);
  earR.position.set(-0.11, 0.12, -0.04);
  earR.rotation.set(-0.22, -0.2, 0.68);
  headPivot.add(earL, earR);

  if (hasAntlers) {
    const antlerL = createAntler(1, antlerMat);
    antlerL.position.set(0.03, 0.09, -0.01);
    const antlerR = createAntler(-1, antlerMat);
    antlerR.position.set(-0.03, 0.09, -0.01);
    headPivot.add(antlerL, antlerR);
  }

  // Four legs
  const legFL = createLeg(coatMat, darkMat);
  legFL.hip.position.set(0.14, -0.06, 0.36);
  const legFR = createLeg(coatMat, darkMat);
  legFR.hip.position.set(-0.14, -0.06, 0.36);
  const legBL = createLeg(coatMat, darkMat);
  legBL.hip.position.set(0.15, -0.04, -0.36);
  const legBR = createLeg(coatMat, darkMat);
  legBR.hip.position.set(-0.15, -0.04, -0.36);

  bodyGroup.add(legFL.hip, legFR.hip, legBL.hip, legBR.hip);

  root.scale.setScalar(scale);

  return {
    root,
    bodyGroup,
    neckPivot,
    headPivot,
    tailPivot,
    legs: { fl: legFL, fr: legFR, bl: legBL, br: legBR },
  };
}

export function createDeerHerd(scene, getTerrainHeight, treeColliders, rand) {
  const specs = [
    // Two graceful stags + three does/younger deer near the clearing & approach
    { x: -6.2, z: 11.5, hasAntlers: true, scale: 1.08, coatHex: 0x674e3d, speed: 1.05 },
    { x: 7.4, z: 7.2, hasAntlers: false, scale: 0.96, coatHex: 0x7a5e49, speed: 0.95 },
    { x: 9.2, z: 15.8, hasAntlers: false, scale: 0.82, coatHex: 0x866850, speed: 1.12 },
    { x: -9.5, z: -4.8, hasAntlers: true, scale: 1.14, coatHex: 0x5d4637, speed: 0.92 },
    { x: 5.5, z: -10.4, hasAntlers: false, scale: 0.94, coatHex: 0x735743, speed: 1.0 },
  ];

  const herd = [];

  function pickWaypoint(deer) {
    for (let tries = 0; tries < 24; tries++) {
      const angle = rand() * Math.PI * 2;
      const dist = 6.5 + rand() * 24.0;
      const wx = Math.cos(angle) * dist;
      const wz = Math.sin(angle) * dist + 4.0;

      // Ensure waypoint isn't inside a tree trunk
      let blocked = false;
      for (let i = 0; i < treeColliders.length; i++) {
        const c = treeColliders[i];
        if (Math.hypot(wx - c.x, wz - c.z) < c.r + 1.2) {
          blocked = true;
          break;
        }
      }
      if (!blocked && Math.hypot(wx - deer.x, wz - deer.z) > 6.0) {
        deer.targetX = wx;
        deer.targetZ = wz;
        return;
      }
    }
    deer.targetX = deer.x + (rand() - 0.5) * 10;
    deer.targetZ = deer.z + (rand() - 0.5) * 10;
  }

  for (const s of specs) {
    const rig = buildDeerMesh(s);
    const y = getTerrainHeight(s.x, s.z);
    rig.root.position.set(s.x, y, s.z);
    scene.add(rig.root);

    const deer = {
      rig,
      x: s.x,
      z: s.z,
      yaw: rand() * Math.PI * 2,
      speed: 0,
      maxSpeed: s.speed,
      walkPhase: rand() * Math.PI * 2,
      state: rand() > 0.35 ? 'walk' : 'pause',
      stateTimer: 2.5 + rand() * 4.5,
      grazeAmount: 0,
      lookYaw: 0,
      targetX: s.x,
      targetZ: s.z,
    };
    pickWaypoint(deer);
    herd.push(deer);
  }

  function update(dt, elapsed, player) {
    for (let idx = 0; idx < herd.length; idx++) {
      const d = herd[idx];
      const distPlayer = Math.hypot(player.x - d.x, player.z - d.z);

      // Shy pause or gentle walk away if player gets very close
      if (distPlayer < 4.5 && d.state !== 'walk') {
        d.state = 'walk';
        d.stateTimer = 4.0;
        const awayA = Math.atan2(d.x - player.x, d.z - player.z);
        d.targetX = d.x + Math.sin(awayA) * 10;
        d.targetZ = d.z + Math.cos(awayA) * 10;
      }

      d.stateTimer -= dt;
      if (d.state === 'walk') {
        const dx = d.targetX - d.x;
        const dz = d.targetZ - d.z;
        const distTarget = Math.hypot(dx, dz);

        if (distTarget < 1.3 || d.stateTimer <= 0) {
          d.state = 'pause';
          d.stateTimer = 3.2 + rand() * 5.2;
          d.shouldGraze = rand() > 0.42;
        } else {
          // Steer smoothly toward target + gentle avoidance of trunks
          let desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - d.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          d.yaw += diff * Math.min(1, dt * 1.9);

          const targetSpeed = d.maxSpeed * (distPlayer < 5.5 ? 1.25 : 1.0);
          d.speed += (targetSpeed - d.speed) * Math.min(1, dt * 2.8);
        }
      } else {
        d.speed += (0 - d.speed) * Math.min(1, dt * 3.5);
        if (d.stateTimer <= 0) {
          d.state = 'walk';
          d.stateTimer = 7.0 + rand() * 8.0;
          pickWaypoint(d);
        }
      }

      // Advance position
      let nextX = d.x + Math.sin(d.yaw) * d.speed * dt;
      let nextZ = d.z + Math.cos(d.yaw) * d.speed * dt;

      // Soft collision with trees & hero tree
      const deerR = 0.55;
      for (let i = 0; i < treeColliders.length; i++) {
        const c = treeColliders[i];
        const cx = nextX - c.x;
        const cz = nextZ - c.z;
        const minD = c.r + deerR;
        const dSq = cx * cx + cz * cz;
        if (dSq < minD * minD && dSq > 0.0001) {
          const dist = Math.sqrt(dSq);
          const push = minD - dist;
          nextX += (cx / dist) * push;
          nextZ += (cz / dist) * push;
          // Nudge heading gently around trunk
          d.yaw += (cx * Math.cos(d.yaw) - cz * Math.sin(d.yaw) > 0 ? 1 : -1) * dt * 1.4;
        }
      }

      // Keep within snowy woods
      const rCenter = Math.hypot(nextX, nextZ);
      if (rCenter > 42) {
        const pull = 42 / rCenter;
        nextX *= pull;
        nextZ *= pull;
        pickWaypoint(d);
      }

      d.x = nextX;
      d.z = nextZ;

      // Ground height & subtle terrain slope pitch
      const groundY = getTerrainHeight(d.x, d.z);
      const aheadY = getTerrainHeight(d.x + Math.sin(d.yaw) * 0.8, d.z + Math.cos(d.yaw) * 0.8);
      const slopePitch = Math.atan2(groundY - aheadY, 0.8);

      d.rig.root.position.set(d.x, groundY, d.z);
      d.rig.root.rotation.y = d.yaw;
      d.rig.root.rotation.x = THREE.MathUtils.clamp(slopePitch, -0.25, 0.25);

      // Animate 4-beat walking gait
      const speedNorm = Math.min(1, d.speed / Math.max(0.01, d.maxSpeed));
      if (speedNorm > 0.04) {
        d.walkPhase += dt * (4.4 + speedNorm * 2.2);
      }

      const swing = 0.42 * speedNorm;
      const pFL = d.walkPhase;
      const pFR = d.walkPhase + Math.PI;
      const pBL = d.walkPhase + Math.PI * 0.72;
      const pBR = d.walkPhase + Math.PI * 1.72;

      const { fl, fr, bl, br } = d.rig.legs;
      fl.hip.rotation.x = Math.sin(pFL) * swing;
      fl.knee.rotation.x = Math.max(0, -Math.cos(pFL)) * 0.48 * speedNorm;

      fr.hip.rotation.x = Math.sin(pFR) * swing;
      fr.knee.rotation.x = Math.max(0, -Math.cos(pFR)) * 0.48 * speedNorm;

      bl.hip.rotation.x = Math.sin(pBL) * swing;
      bl.knee.rotation.x = -Math.max(0, Math.cos(pBL)) * 0.4 * speedNorm;

      br.hip.rotation.x = Math.sin(pBR) * swing;
      br.knee.rotation.x = -Math.max(0, Math.cos(pBR)) * 0.4 * speedNorm;

      // Gentle body bob & tail flick
      d.rig.bodyGroup.position.y = 0.96 + Math.abs(Math.sin(d.walkPhase * 2)) * 0.025 * speedNorm;
      d.rig.tailPivot.rotation.z = Math.sin(elapsed * 2.2 + idx * 1.7) * 0.14;

      // Neck/head grazing when paused, or curious glance toward player/tree
      const targetGraze = d.state === 'pause' && d.shouldGraze && distPlayer > 7.5 ? 1.0 : 0.0;
      d.grazeAmount += (targetGraze - d.grazeAmount) * Math.min(1, dt * 2.0);
      d.rig.neckPivot.rotation.x =
        d.grazeAmount * 0.92 + Math.sin(d.walkPhase) * 0.05 * speedNorm;

      let targetLookYaw = Math.sin(elapsed * 0.45 + idx * 2.1) * 0.25;
      if (d.state === 'pause' && distPlayer < 13 && !d.shouldGraze) {
        const toPlayer = Math.atan2(player.x - d.x, player.z - d.z) - d.yaw;
        let rel = toPlayer;
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        targetLookYaw = THREE.MathUtils.clamp(rel, -0.75, 0.75);
      }
      d.lookYaw += (targetLookYaw - d.lookYaw) * Math.min(1, dt * 2.5);
      d.rig.headPivot.rotation.y = d.lookYaw;
      d.rig.headPivot.rotation.x = -d.grazeAmount * 0.35;
    }
  }

  return { update };
}
