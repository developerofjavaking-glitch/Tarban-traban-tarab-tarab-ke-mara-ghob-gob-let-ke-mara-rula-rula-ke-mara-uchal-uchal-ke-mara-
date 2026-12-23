import * as THREE from 'three';

export interface BicycleRig {
  root: THREE.Group;
  frameGroup: THREE.Group;
  frontFork: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  crankGroup: THREE.Group;
  leftPedal: THREE.Group;
  rightPedal: THREE.Group;
  kickstand: THREE.Group;
  bellLever: THREE.Mesh;
  headlampMat: THREE.MeshStandardMaterial;
  wheelRadius: number;
  setRideState: (
    wheelSpin: number,
    steerAngle: number,
    pedalAngle: number,
    leanAngle: number,
    isMounted: boolean,
    bellPulse: number,
    lampOn: boolean
  ) => void;
}

function tubeBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  radialSegs = 10
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegs);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildSpokedWheel(
  radius: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  spokeMat: THREE.Material,
  hubMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  // Tire (rubber torus)
  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.028, 0.028, 12, 32), tireMat);
  tire.castShadow = true;
  g.add(tire);

  // Brushed aluminum rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.056, 0.012, 8, 32), rimMat);
  g.add(rim);

  // Hub
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.085, 12), hubMat);
  hub.rotation.x = Math.PI * 0.5;
  g.add(hub);

  // 16 thin radial spokes
  const spokeCount = 16;
  const spokeLen = (radius - 0.062) * 2;
  for (let i = 0; i < spokeCount; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, spokeLen, 4), spokeMat);
    spoke.rotation.z = (i / spokeCount) * Math.PI;
    g.add(spoke);
  }

  return g;
}

// Local frame convention:
// - Bicycle faces -Z (front wheel at z = -0.56, rear wheel at z = +0.56)
// - Ground contact is at y = 0 (wheel center at y = wheelRadius = 0.35)
// - That way it matches standard Three.js camera forward (-Z)!
export function createBicycle(): BicycleRig {
  const root = new THREE.Group();
  root.name = 'DeshiBicycle';

  const frameGroup = new THREE.Group();
  root.add(frameGroup);

  const wheelRadius = 0.35;

  // Classic Bangladeshi roadster palette: deep emerald enamel, chrome, aged tan leather, brass bell
  const frameMat = new THREE.MeshPhysicalMaterial({
    color: 0x165b46,
    metalness: 0.55,
    roughness: 0.28,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8dde2,
    metalness: 0.92,
    roughness: 0.18,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1f2226,
    metalness: 0.02,
    roughness: 0.92,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x6b3f22,
    metalness: 0.0,
    roughness: 0.65,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x262626,
    roughness: 0.88,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a644,
    metalness: 0.88,
    roughness: 0.24,
  });
  const wickerMat = new THREE.MeshStandardMaterial({
    color: 0x9e7745,
    roughness: 0.88,
  });
  const mudguardMat = new THREE.MeshPhysicalMaterial({
    color: 0x134a39,
    metalness: 0.48,
    roughness: 0.32,
    clearcoat: 0.7,
  });
  const headlampMat = new THREE.MeshStandardMaterial({
    color: 0xfff6dd,
    emissive: 0xffd27a,
    emissiveIntensity: 0.15,
    roughness: 0.18,
  });

  // Wheel orientation helper: buildSpokedWheel sits in XY plane; rotate Y by Math.PI/2 so it rolls along Z
  const rearWheel = buildSpokedWheel(wheelRadius, tireMat, chromeMat, chromeMat, chromeMat);
  rearWheel.rotation.y = Math.PI * 0.5;
  rearWheel.position.set(0, wheelRadius, 0.54);
  frameGroup.add(rearWheel);

  // Rear curved mudguard
  const rearMud = new THREE.Mesh(
    new THREE.TorusGeometry(wheelRadius + 0.022, 0.026, 8, 20, Math.PI * 1.15),
    mudguardMat
  );
  rearMud.rotation.y = Math.PI * 0.5;
  rearMud.rotation.z = Math.PI * 0.08;
  rearMud.scale.set(1, 1, 1.35);
  rearMud.position.set(0, wheelRadius, 0.54);
  rearMud.castShadow = true;
  frameGroup.add(rearMud);

  // Key diamond frame junctions (aligned with -Z forward)
  const bb = new THREE.Vector3(0, 0.31, 0.12); // bottom bracket
  const seatTop = new THREE.Vector3(0, 0.80, 0.24); // seat tube cluster
  const headTop = new THREE.Vector3(0, 0.84, -0.34); // head tube top
  const headBot = new THREE.Vector3(0, 0.68, -0.39); // head tube bottom
  const rearL = new THREE.Vector3(-0.06, wheelRadius, 0.54);
  const rearR = new THREE.Vector3(0.06, wheelRadius, 0.54);

  // Classic tubular diamond frame
  frameGroup.add(tubeBetween(bb, seatTop, 0.019, frameMat)); // seat tube
  frameGroup.add(tubeBetween(bb, headBot, 0.021, frameMat)); // down tube
  frameGroup.add(tubeBetween(seatTop, headTop, 0.018, frameMat)); // top tube
  frameGroup.add(tubeBetween(headBot, headTop, 0.024, frameMat)); // head tube
  frameGroup.add(tubeBetween(new THREE.Vector3(-0.04, 0.31, 0.12), rearL, 0.012, frameMat)); // left chainstay
  frameGroup.add(tubeBetween(new THREE.Vector3(0.04, 0.31, 0.12), rearR, 0.012, frameMat)); // right chainstay
  frameGroup.add(tubeBetween(new THREE.Vector3(-0.03, 0.78, 0.24), rearL, 0.011, frameMat)); // left seatstay
  frameGroup.add(tubeBetween(new THREE.Vector3(0.03, 0.78, 0.24), rearR, 0.011, frameMat)); // right seatstay

  // Partial chain guard on right side (+X)
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.12, 0.44), mudguardMat);
  guard.position.set(0.058, 0.34, 0.32);
  guard.rotation.x = -0.09;
  frameGroup.add(guard);

  // Seat post & sprung brown leather saddle
  const seatPost = tubeBetween(seatTop, new THREE.Vector3(0, 0.96, 0.28), 0.014, chromeMat);
  frameGroup.add(seatPost);

  const saddleGroup = new THREE.Group();
  saddleGroup.position.set(0, 0.97, 0.28);
  const saddleBody = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.052, 0.26), leatherMat);
  saddleBody.scale.set(1, 1, 1);
  saddleBody.castShadow = true;
  saddleGroup.add(saddleBody);
  const saddleNose = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 10), leatherMat);
  saddleNose.rotation.x = -Math.PI * 0.5;
  saddleNose.scale.set(1, 1, 0.46);
  saddleNose.position.set(0, 0.005, -0.14);
  saddleGroup.add(saddleNose);
  for (const sx of [-0.048, 0.048]) {
    const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.055, 8), chromeMat);
    spring.position.set(sx, -0.038, 0.08);
    saddleGroup.add(spring);
  }
  frameGroup.add(saddleGroup);

  // Rear steel carrier rack (iconic Bangladeshi bicycle carrier!)
  const rackY = 0.74;
  for (const sx of [-0.075, 0.075]) {
    frameGroup.add(
      tubeBetween(new THREE.Vector3(sx, rackY, 0.34), new THREE.Vector3(sx, rackY, 0.78), 0.009, chromeMat)
    );
    frameGroup.add(
      tubeBetween(new THREE.Vector3(sx, wheelRadius, 0.54), new THREE.Vector3(sx, rackY, 0.72), 0.008, chromeMat)
    );
  }
  for (const rz of [0.38, 0.51, 0.64, 0.76]) {
    frameGroup.add(
      tubeBetween(new THREE.Vector3(-0.075, rackY, rz), new THREE.Vector3(0.075, rackY, rz), 0.008, chromeMat)
    );
  }

  // Chainring, Crank Arms & Level-Staying Pedals
  const crankGroup = new THREE.Group();
  crankGroup.position.copy(bb);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.009, 6, 20), chromeMat);
  ring.rotation.y = Math.PI * 0.5;
  ring.position.x = 0.055;
  crankGroup.add(ring);

  const armLen = 0.165;
  const rArm = tubeBetween(new THREE.Vector3(0.06, 0, 0), new THREE.Vector3(0.065, -armLen, 0), 0.011, chromeMat);
  const lArm = tubeBetween(new THREE.Vector3(-0.06, 0, 0), new THREE.Vector3(-0.065, armLen, 0), 0.011, chromeMat);
  crankGroup.add(rArm, lArm);

  const rightPedal = new THREE.Group();
  rightPedal.position.set(0.115, -armLen, 0);
  const rPad = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.024, 0.072), gripMat);
  rightPedal.add(rPad);
  crankGroup.add(rightPedal);

  const leftPedal = new THREE.Group();
  leftPedal.position.set(-0.115, armLen, 0);
  const lPad = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.024, 0.072), gripMat);
  leftPedal.add(lPad);
  crankGroup.add(leftPedal);

  frameGroup.add(crankGroup);

  // Kickstand (folds up smoothly when riding!)
  const kickstand = new THREE.Group();
  kickstand.position.set(-0.06, 0.28, 0.34);
  const standLeg = tubeBetween(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.12, -0.28, 0.06),
    0.008,
    chromeMat
  );
  kickstand.add(standLeg);
  frameGroup.add(kickstand);

  // STEERABLE FRONT FORK, FRONT WHEEL, HANDLEBARS, BELL, HEADLAMP & BASKET
  const frontFork = new THREE.Group();
  frontFork.position.set(0, 0.76, -0.365);
  frameGroup.add(frontFork);

  // Fork legs down to front axle (offset slightly forward for realistic trail/rake)
  const axlePos = new THREE.Vector3(0, wheelRadius - 0.76, -0.215);
  for (const sx of [-0.055, 0.055]) {
    const forkPts = [
      new THREE.Vector3(sx * 0.65, -0.06, -0.01),
      new THREE.Vector3(sx, -0.24, -0.08),
      new THREE.Vector3(sx, axlePos.y, axlePos.z),
    ];
    const forkCurve = new THREE.CatmullRomCurve3(forkPts);
    const forkMesh = new THREE.Mesh(new THREE.TubeGeometry(forkCurve, 10, 0.014, 8, false), frameMat);
    forkMesh.castShadow = true;
    frontFork.add(forkMesh);
  }

  // Front wheel
  const frontWheel = buildSpokedWheel(wheelRadius, tireMat, chromeMat, chromeMat, chromeMat);
  frontWheel.rotation.y = Math.PI * 0.5;
  frontWheel.position.copy(axlePos);
  frontFork.add(frontWheel);

  // Front mudguard
  const frontMud = new THREE.Mesh(
    new THREE.TorusGeometry(wheelRadius + 0.022, 0.025, 8, 18, Math.PI * 0.9),
    mudguardMat
  );
  frontMud.rotation.y = Math.PI * 0.5;
  frontMud.rotation.z = Math.PI * 0.14;
  frontMud.scale.set(1, 1, 1.35);
  frontMud.position.copy(axlePos);
  frontFork.add(frontMud);

  // Handlebar stem rising up and slightly back toward rider
  const stemBase = new THREE.Vector3(0, 0.07, 0.01);
  const stemTop = new THREE.Vector3(0, 0.30, 0.06);
  frontFork.add(tubeBetween(stemBase, stemTop, 0.015, chromeMat));

  // Classic swept chrome handlebar
  const barPts = [
    new THREE.Vector3(-0.30, 0.30, 0.16),
    new THREE.Vector3(-0.18, 0.32, 0.07),
    new THREE.Vector3(0, 0.30, 0.055),
    new THREE.Vector3(0.18, 0.32, 0.07),
    new THREE.Vector3(0.30, 0.30, 0.16),
  ];
  const barCurve = new THREE.CatmullRomCurve3(barPts);
  const barMesh = new THREE.Mesh(new THREE.TubeGeometry(barCurve, 20, 0.013, 10, false), chromeMat);
  barMesh.castShadow = true;
  frontFork.add(barMesh);

  // Rubber grips & brake levers (prominently visible in 1st-person ride view!)
  for (const s of [-1, 1]) {
    const grip = tubeBetween(
      new THREE.Vector3(s * 0.22, 0.31, 0.10),
      new THREE.Vector3(s * 0.31, 0.295, 0.17),
      0.019,
      gripMat,
      10
    );
    frontFork.add(grip);

    // Chrome brake lever
    const lever = tubeBetween(
      new THREE.Vector3(s * 0.20, 0.295, 0.065),
      new THREE.Vector3(s * 0.27, 0.275, 0.03),
      0.006,
      chromeMat,
      6
    );
    frontFork.add(lever);
  }

  // Ringable Brass Bell on left handlebar!
  const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.026, 16), brassMat);
  bellBase.position.set(-0.15, 0.34, 0.068);
  frontFork.add(bellBase);
  const bellDome = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), brassMat);
  bellDome.position.set(-0.15, 0.345, 0.068);
  frontFork.add(bellDome);
  const bellLever = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.009, 0.014), chromeMat);
  bellLever.position.set(-0.125, 0.342, 0.088);
  frontFork.add(bellLever);

  // Classic front headlamp
  const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.08, 12), chromeMat);
  lampBody.rotation.x = Math.PI * 0.5;
  lampBody.position.set(0, 0.11, -0.09);
  frontFork.add(lampBody);
  const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.036, 12), headlampMat);
  lampLens.position.set(0, 0.11, -0.132);
  lampLens.rotation.y = Math.PI;
  frontFork.add(lampLens);

  // Classic front woven/wire basket
  const basketGroup = new THREE.Group();
  basketGroup.position.set(0, 0.17, -0.19);
  const basketBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.20), wickerMat);
  basketBase.position.y = -0.08;
  basketGroup.add(basketBase);
  const basketRim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.018, 0.23), wickerMat);
  basketRim.position.y = 0.09;
  basketGroup.add(basketRim);
  for (const sx of [-0.145, -0.07, 0, 0.07, 0.145]) {
    for (const sz of [-0.095, 0.095]) {
      const slat = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6), wickerMat);
      slat.position.set(sx, 0.005, sz);
      basketGroup.add(slat);
    }
  }
  for (const sz of [-0.095, 0, 0.095]) {
    for (const sx of [-0.145, 0.145]) {
      const slat = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6), wickerMat);
      slat.position.set(sx, 0.005, sz);
      basketGroup.add(slat);
    }
  }
  frontFork.add(basketGroup);

  const setRideState = (
    wheelSpin: number,
    steerAngle: number,
    pedalAngle: number,
    leanAngle: number,
    isMounted: boolean,
    bellPulse: number,
    lampOn: boolean
  ) => {
    frontWheel.rotation.z = wheelSpin;
    rearWheel.rotation.z = wheelSpin;
    frontFork.rotation.y = steerAngle;
    crankGroup.rotation.x = pedalAngle;
    // Keep pedals upright/horizontal as cranks rotate
    leftPedal.rotation.x = -pedalAngle;
    rightPedal.rotation.x = -pedalAngle;

    // Lean into turns while riding, or slight parked lean on kickstand
    const targetLean = isMounted ? leanAngle : 0.11;
    frameGroup.rotation.z = targetLean;

    // Fold kickstand up when riding, down when parked
    kickstand.rotation.x = isMounted ? 1.45 : 0.0;

    // Flick bell lever when rung
    bellLever.rotation.y = bellPulse * 0.55;

    headlampMat.emissiveIntensity = lampOn ? 2.1 : 0.12;
  };

  return {
    root,
    frameGroup,
    frontFork,
    frontWheel,
    rearWheel,
    crankGroup,
    leftPedal,
    rightPedal,
    kickstand,
    bellLever,
    headlampMat,
    wheelRadius,
    setRideState,
  };
}
