import * as THREE from 'three';
import { terrainHeight, walkableSurfaceY } from './terrain';
import type { FloorZone } from './houses';

export type NpcStyle = 'man_lungi' | 'man_panjabi' | 'woman_saree' | 'farmer' | 'child';
export type NpcBehavior = 'patrol' | 'farm' | 'idle';

export interface NpcSpec {
  id: string;
  nameBn: string;
  roleBn: string;
  greetingBn: string;
  style: NpcStyle;
  behavior: NpcBehavior;
  x: number;
  z: number;
  toX?: number;
  toZ?: number;
  yaw?: number;
  speed?: number;
  primaryColor: number;
  secondaryColor: number;
  hasTupi?: boolean;
  hasGamcha?: boolean;
}

export interface ActiveNpc {
  spec: NpcSpec;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  goingToEnd: boolean;
  pauseTimer: number;
  phase: number;
  waving: boolean;
}

export interface NpcGreetingInfo {
  id: string;
  nameBn: string;
  roleBn: string;
  greetingBn: string;
}

export interface BuiltNpcsResult {
  group: THREE.Group;
  npcs: ActiveNpc[];
  update: (time: number, dt: number, playerX: number, playerZ: number, floorZones?: FloorZone[]) => void;
  dispose: () => void;
}

export const NPC_SPECS: NpcSpec[] = [
  // Core homestead family
  {
    id: 'homestead_dada',
    nameBn: 'আব্দুল চাচা',
    roleBn: 'বাড়ির কর্তা',
    greetingBn: 'আসসালামু আলাইকুম বাবা, কেমন আছো?',
    style: 'man_panjabi',
    behavior: 'idle',
    x: -8.2,
    z: -5.4,
    yaw: 0.35,
    primaryColor: 0xeee8d5,
    secondaryColor: 0xd9d2c0,
    hasTupi: true,
  },
  {
    id: 'homestead_ma',
    nameBn: 'আমেনা খালা',
    roleBn: 'গৃহিণী',
    greetingBn: 'এসো বাবা, একটু বসে যাও, ভাত খাবে?',
    style: 'woman_saree',
    behavior: 'patrol',
    x: -10.8,
    z: -2.6,
    toX: -6.8,
    toZ: -3.2,
    speed: 1.05,
    primaryColor: 0xc93b44,
    secondaryColor: 0xe6a83a,
  },
  {
    id: 'homestead_kid',
    nameBn: 'রাফি',
    roleBn: 'গ্রামের ছেলে',
    greetingBn: 'ভাইয়া, তোমার সাইকেলটা দারুণ!',
    style: 'child',
    behavior: 'patrol',
    x: -5.5,
    z: 3.4,
    toX: -1.5,
    toZ: 5.2,
    speed: 1.7,
    primaryColor: 0x2f7dc4,
    secondaryColor: 0x2b3a4a,
  },
  // East Para house residents
  {
    id: 'east_para_woman',
    nameBn: 'ফাতেমা ভাবি',
    roleBn: 'পূর্ব পাড়া',
    greetingBn: 'ভিতরে এসো ভাই, দরজা খুলে দেখো!',
    style: 'woman_saree',
    behavior: 'idle',
    x: 47.0,
    z: -11.4,
    yaw: 0,
    primaryColor: 0x2a7a5c,
    secondaryColor: 0xe8d05a,
  },
  {
    id: 'east_para_man',
    nameBn: 'কামাল ভাই',
    roleBn: 'পূর্ব পাড়া',
    greetingBn: 'আজকে বাতাসটা খুব ভালো, না?',
    style: 'man_lungi',
    behavior: 'patrol',
    x: 52.0,
    z: -10.2,
    toX: 43.2,
    toZ: -12.5,
    speed: 1.15,
    primaryColor: 0xdbeafe,
    secondaryColor: 0x1e5c6b,
    hasGamcha: true,
  },
  // Pond Ghat resident
  {
    id: 'pond_woman',
    nameBn: 'সালমা আপা',
    roleBn: 'পুকুর ঘাট',
    greetingBn: 'পুকুরে নামলে সাবধানে সাঁতার কেটো।',
    style: 'woman_saree',
    behavior: 'idle',
    x: 40.4,
    z: 14.5,
    yaw: 1.1,
    primaryColor: 0x9c3d7a,
    secondaryColor: 0xf4c430,
  },
  // West Bazaar shopkeepers & visitors
  {
    id: 'bazaar_rahim',
    nameBn: 'রহিম মিয়া',
    roleBn: 'চায়ের দোকানদার',
    greetingBn: 'এক কাপ গরম চা খাবেন নাকি?',
    style: 'man_lungi',
    behavior: 'idle',
    x: -48.5,
    z: -3.2,
    yaw: 0,
    primaryColor: 0xf3f4f6,
    secondaryColor: 0x285a82,
    hasGamcha: true,
  },
  {
    id: 'bazaar_karim',
    nameBn: 'করিম ভাই',
    roleBn: 'মুদি দোকানদার',
    greetingBn: 'সব টাটকা জিনিস পাবেন এখানে!',
    style: 'man_panjabi',
    behavior: 'idle',
    x: -54.8,
    z: -3.0,
    yaw: 0.1,
    primaryColor: 0xe6f0dc,
    secondaryColor: 0x5c4a38,
    hasTupi: true,
  },
  {
    id: 'bazaar_walker',
    nameBn: 'জসিম চাচা',
    roleBn: 'বাজারের পথচারী',
    greetingBn: 'বাজার করে বাড়ি ফিরছি বাবা।',
    style: 'man_lungi',
    behavior: 'patrol',
    x: -45.5,
    z: 1.8,
    toX: -57.5,
    toZ: 1.5,
    speed: 1.25,
    primaryColor: 0xfde68a,
    secondaryColor: 0x7c2d12,
  },
  // Beel Bridge stroller
  {
    id: 'bridge_walker',
    nameBn: 'মাসুদ ভাই',
    roleBn: 'গ্রামের পথচারী',
    greetingBn: 'বিলে আজ অনেক শাপলা ফুটেছে!',
    style: 'man_panjabi',
    behavior: 'patrol',
    x: 4.0,
    z: 0.5,
    toX: 14.8,
    toZ: 0.5,
    speed: 1.3,
    primaryColor: 0xbfdbfe,
    secondaryColor: 0xf5f5f4,
  },
  // Outer houses residents
  {
    id: 'nw_tin_resident',
    nameBn: 'হাসিনা খালা',
    roleBn: 'উত্তর-পশ্চিম পাড়া',
    greetingBn: 'কেমন আছো বাবা? বাড়িঘর ঘুরে দেখো।',
    style: 'woman_saree',
    behavior: 'idle',
    x: -27.5,
    z: -16.5,
    yaw: 0.2,
    primaryColor: 0xd97706,
    secondaryColor: 0x7f1d1d,
  },
  {
    id: 'sw_mud_resident',
    nameBn: 'নুরুল চাচা',
    roleBn: 'দক্ষিণ-পশ্চিম পাড়া',
    greetingBn: 'এইবার ধানের ফলন খুব ভালো হয়েছে।',
    style: 'man_lungi',
    behavior: 'idle',
    x: -23.0,
    z: 16.5,
    yaw: 1.57,
    primaryColor: 0xe2e8f0,
    secondaryColor: 0x166534,
    hasTupi: true,
  },
  {
    id: 'se_river_resident',
    nameBn: 'রুবিনা আপা',
    roleBn: 'বিলের পাড়',
    greetingBn: 'সন্ধ্যার সময় এখান থেকে বিলটা দারুণ লাগে।',
    style: 'woman_saree',
    behavior: 'idle',
    x: 24.0,
    z: 24.0,
    yaw: -1.57,
    primaryColor: 0x3b82f6,
    secondaryColor: 0xfde047,
  },
  {
    id: 'north_para_man',
    nameBn: 'হানিফ ভাই',
    roleBn: 'উত্তর পাড়া',
    greetingBn: 'উত্তর পাড়ায় স্বাগতম!',
    style: 'man_panjabi',
    behavior: 'patrol',
    x: -18.0,
    z: -51.0,
    toX: -12.0,
    toZ: -51.0,
    speed: 1.15,
    primaryColor: 0xd1fae5,
    secondaryColor: 0x334155,
  },
  {
    id: 'south_para_woman',
    nameBn: 'মর্জিনা খালা',
    roleBn: 'দক্ষিণ পাড়া',
    greetingBn: 'ঘরে ঢুকে একটু জিরিয়ে নাও।',
    style: 'woman_saree',
    behavior: 'idle',
    x: -18.0,
    z: 55.2,
    yaw: Math.PI,
    primaryColor: 0xb91c1c,
    secondaryColor: 0xfef08a,
  },
  {
    id: 'west_farm_owner',
    nameBn: 'আলমগীর ভাই',
    roleBn: 'খামারবাড়ি',
    greetingBn: 'সামনের সরিষা ক্ষেতটা দেখেছো?',
    style: 'man_lungi',
    behavior: 'idle',
    x: -70.8,
    z: 20.0,
    yaw: 1.57,
    primaryColor: 0xfef3c7,
    secondaryColor: 0x0f766e,
    hasGamcha: true,
  },
  {
    id: 'east_ext_kid',
    nameBn: 'মিম',
    roleBn: 'পূর্ব নতুন পাড়া',
    greetingBn: 'আমি নতুন পাড়ায় থাকি!',
    style: 'child',
    behavior: 'patrol',
    x: 69.5,
    z: 14.0,
    toX: 69.5,
    toZ: 20.0,
    speed: 1.6,
    primaryColor: 0xec4899,
    secondaryColor: 0xfbbf24,
  },
  // Farmers working in the Crop Fields (ক্ষেত)
  {
    id: 'farmer_sw_paddy',
    nameBn: 'মজিদ কৃষক',
    roleBn: 'ধান ক্ষেত',
    greetingBn: 'সোনালি ধান কাটার সময় হয়ে গেছে!',
    style: 'farmer',
    behavior: 'farm',
    x: -56.0,
    z: 30.0,
    yaw: 0.5,
    primaryColor: 0xd6cfc2,
    secondaryColor: 0x1e40af,
    hasGamcha: true,
  },
  {
    id: 'farmer_nw_mustard',
    nameBn: 'রফিক কৃষক',
    roleBn: 'সরিষা ক্ষেত',
    greetingBn: 'হলুদ সরিষা ফুলে ভরে গেছে মাঠ!',
    style: 'farmer',
    behavior: 'farm',
    x: -92.0,
    z: -68.0,
    yaw: 2.1,
    primaryColor: 0xf3e8d2,
    secondaryColor: 0x7f1d1d,
    hasGamcha: true,
  },
  {
    id: 'farmer_se_veg',
    nameBn: 'সাত্তার চাচা',
    roleBn: 'সবজি ক্ষেত',
    greetingBn: 'লাউ আর বেগুন সবই টাটকা হচ্ছে!',
    style: 'farmer',
    behavior: 'farm',
    x: 56.0,
    z: 44.0,
    yaw: -0.9,
    primaryColor: 0xe5e7eb,
    secondaryColor: 0x166534,
    hasGamcha: true,
  },
  {
    id: 'farmer_ne_paddy',
    nameBn: 'বশির কৃষক',
    roleBn: 'উত্তর-পূর্ব ক্ষেত',
    greetingBn: 'সকাল থেকে ক্ষেতে কাজ করছি ভাই।',
    style: 'farmer',
    behavior: 'farm',
    x: 92.0,
    z: -56.0,
    yaw: 1.4,
    primaryColor: 0xf5ebe0,
    secondaryColor: 0x4338ca,
    hasGamcha: true,
  },
  {
    id: 'farmer_south_mustard',
    nameBn: 'জলিল ভাই',
    roleBn: 'দক্ষিণ মাঠ',
    greetingBn: 'দক্ষিণের মাঠটা অনেক বড়, ঘুরে দেখো।',
    style: 'farmer',
    behavior: 'farm',
    x: -18.0,
    z: 88.0,
    yaw: 0.2,
    primaryColor: 0xe7e5e4,
    secondaryColor: 0x115e59,
    hasGamcha: true,
  },
];

export function buildVillageNpcs(): BuiltNpcsResult {
  const group = new THREE.Group();
  group.name = 'VillageNPCs';
  const npcs: ActiveNpc[] = [];
  const disposables: (THREE.Material | THREE.BufferGeometry)[] = [];

  // Shared lightweight geometries & skin/hair materials for super high FPS
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb9825a, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1f1a17, roughness: 0.85 });
  const tupiMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.9 });
  const mathalMat = new THREE.MeshStandardMaterial({ color: 0xc29e5a, roughness: 0.92 });
  const gamchaMat = new THREE.MeshStandardMaterial({ color: 0xd94830, roughness: 0.88 });
  disposables.push(skinMat, hairMat, tupiMat, mathalMat, gamchaMat);

  const headGeo = new THREE.SphereGeometry(0.145, 9, 8);
  const hairGeo = new THREE.SphereGeometry(0.15, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const bunGeo = new THREE.SphereGeometry(0.068, 7, 6);
  const tupiGeo = new THREE.CylinderGeometry(0.125, 0.14, 0.085, 9);
  const mathalGeo = new THREE.ConeGeometry(0.32, 0.18, 10);
  const torsoGeo = new THREE.CylinderGeometry(0.17, 0.2, 0.56, 8);
  const panjabiSkirtGeo = new THREE.CylinderGeometry(0.2, 0.25, 0.36, 8);
  const lungiGeo = new THREE.CylinderGeometry(0.185, 0.22, 0.76, 8);
  const legGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.72, 6);
  const armGeo = new THREE.CylinderGeometry(0.05, 0.044, 0.52, 6);
  const handGeo = new THREE.SphereGeometry(0.048, 6, 5);
  const footGeo = new THREE.BoxGeometry(0.09, 0.05, 0.17);
  const aanchalGeo = new THREE.BoxGeometry(0.24, 0.44, 0.05);
  const gamchaGeo = new THREE.BoxGeometry(0.09, 0.38, 0.14);
  disposables.push(
    headGeo,
    hairGeo,
    bunGeo,
    tupiGeo,
    mathalGeo,
    torsoGeo,
    panjabiSkirtGeo,
    lungiGeo,
    legGeo,
    armGeo,
    handGeo,
    footGeo,
    aanchalGeo,
    gamchaGeo
  );

  for (let i = 0; i < NPC_SPECS.length; i++) {
    const spec = NPC_SPECS[i];
    const scale = spec.style === 'child' ? 0.68 : 1.0;

    const primaryMat = new THREE.MeshStandardMaterial({ color: spec.primaryColor, roughness: 0.85 });
    const secondaryMat = new THREE.MeshStandardMaterial({ color: spec.secondaryColor, roughness: 0.88 });
    disposables.push(primaryMat, secondaryMat);

    const root = new THREE.Group();
    root.scale.setScalar(scale);

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // Legs / lower garment
    const legL = new THREE.Group();
    legL.position.set(-0.095, 0.74, 0);
    const legR = new THREE.Group();
    legR.position.set(0.095, 0.74, 0);

    if (spec.style === 'woman_saree' || spec.style === 'man_lungi' || spec.style === 'farmer') {
      // Flowing lungi or saree drape with subtle walking feet underneath
      const skirt = new THREE.Mesh(lungiGeo, secondaryMat);
      skirt.position.set(0, 0.42, 0);
      skirt.castShadow = true;
      root.add(skirt);

      const footL = new THREE.Mesh(footGeo, skinMat);
      footL.position.set(0, -0.7, 0.04);
      legL.add(footL);
      const footR = new THREE.Mesh(footGeo, skinMat);
      footR.position.set(0, -0.7, 0.04);
      legR.add(footR);
    } else {
      const lMesh = new THREE.Mesh(legGeo, secondaryMat);
      lMesh.position.y = -0.36;
      lMesh.castShadow = true;
      const rMesh = new THREE.Mesh(legGeo, secondaryMat);
      rMesh.position.y = -0.36;
      rMesh.castShadow = true;
      legL.add(lMesh);
      legR.add(rMesh);

      const footL = new THREE.Mesh(footGeo, skinMat);
      footL.position.set(0, -0.71, 0.04);
      const footR = new THREE.Mesh(footGeo, skinMat);
      footR.position.set(0, -0.71, 0.04);
      legL.add(footL);
      legR.add(footR);
    }
    root.add(legL, legR);

    // Upper torso
    const torso = new THREE.Mesh(torsoGeo, primaryMat);
    torso.position.y = 1.06;
    torso.castShadow = true;
    bodyPivot.add(torso);

    if (spec.style === 'man_panjabi') {
      const pSkirt = new THREE.Mesh(panjabiSkirtGeo, primaryMat);
      pSkirt.position.y = 0.72;
      bodyPivot.add(pSkirt);
    }

    if (spec.style === 'woman_saree') {
      const aanchal = new THREE.Mesh(aanchalGeo, secondaryMat);
      aanchal.position.set(0.06, 1.08, 0.175);
      aanchal.rotation.z = -0.38;
      bodyPivot.add(aanchal);
    }

    if (spec.hasGamcha) {
      const gamcha = new THREE.Mesh(gamchaGeo, gamchaMat);
      gamcha.position.set(-0.18, 1.24, 0.04);
      gamcha.rotation.z = 0.2;
      bodyPivot.add(gamcha);
    }

    // Head + hair / tupi / mathal
    const head = new THREE.Group();
    head.position.set(0, 1.5, 0);
    const hBall = new THREE.Mesh(headGeo, skinMat);
    hBall.castShadow = true;
    head.add(hBall);

    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.y = 0.025;
    hair.rotation.x = -0.18;
    head.add(hair);

    if (spec.style === 'woman_saree') {
      const bun = new THREE.Mesh(bunGeo, hairMat);
      bun.position.set(0, -0.02, -0.145);
      head.add(bun);
    }
    if (spec.hasTupi) {
      const tupi = new THREE.Mesh(tupiGeo, tupiMat);
      tupi.position.y = 0.115;
      head.add(tupi);
    }
    if (spec.style === 'farmer') {
      const mathal = new THREE.Mesh(mathalGeo, mathalMat);
      mathal.position.y = 0.16;
      mathal.castShadow = true;
      head.add(mathal);
    }
    bodyPivot.add(head);

    // Arms
    const armL = new THREE.Group();
    armL.position.set(-0.22, 1.28, 0);
    const aLMesh = new THREE.Mesh(armGeo, spec.style === 'farmer' ? skinMat : primaryMat);
    aLMesh.position.y = -0.24;
    aLMesh.castShadow = true;
    const hL = new THREE.Mesh(handGeo, skinMat);
    hL.position.y = -0.5;
    armL.add(aLMesh, hL);

    const armR = new THREE.Group();
    armR.position.set(0.22, 1.28, 0);
    const aRMesh = new THREE.Mesh(armGeo, spec.style === 'farmer' ? skinMat : primaryMat);
    aRMesh.position.y = -0.24;
    aRMesh.castShadow = true;
    const hR = new THREE.Mesh(handGeo, skinMat);
    hR.position.y = -0.5;
    armR.add(aRMesh, hR);

    bodyPivot.add(armL, armR);

    const startY = terrainHeight(spec.x, spec.z);
    const initYaw =
      spec.yaw !== undefined
        ? spec.yaw
        : spec.toX !== undefined && spec.toZ !== undefined
          ? Math.atan2(spec.toX - spec.x, spec.toZ - spec.z)
          : 0;

    root.position.set(spec.x, startY, spec.z);
    root.rotation.y = initYaw;
    group.add(root);

    npcs.push({
      spec,
      root,
      bodyPivot,
      head,
      armL,
      armR,
      legL,
      legR,
      x: spec.x,
      z: spec.z,
      yaw: initYaw,
      goingToEnd: true,
      pauseTimer: (i % 4) * 0.4,
      phase: i * 1.13,
      waving: false,
    });
  }

  const update = (time: number, dt: number, playerX: number, playerZ: number, floorZones?: FloorZone[]) => {
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i];
      const dxP = playerX - n.x;
      const dzP = playerZ - n.z;
      const distP = Math.hypot(dxP, dzP);

      // Skip detailed limb animation for far-away villagers (> 85m) to save CPU
      if (distP > 85) continue;

      const isClose = distP < 5.0;
      n.waving = isClose;

      if (n.spec.behavior === 'patrol' && n.spec.toX !== undefined && n.spec.toZ !== undefined && !isClose) {
        if (n.pauseTimer > 0) {
          n.pauseTimer -= dt;
          n.legL.rotation.x = THREE.MathUtils.damp(n.legL.rotation.x, 0, 8, dt);
          n.legR.rotation.x = THREE.MathUtils.damp(n.legR.rotation.x, 0, 8, dt);
          n.armL.rotation.x = THREE.MathUtils.damp(n.armL.rotation.x, 0, 8, dt);
          n.armR.rotation.x = THREE.MathUtils.damp(n.armR.rotation.x, 0, 8, dt);
        } else {
          const tx = n.goingToEnd ? n.spec.toX : n.spec.x;
          const tz = n.goingToEnd ? n.spec.toZ : n.spec.z;
          const dtx = tx - n.x;
          const dtz = tz - n.z;
          const d = Math.hypot(dtx, dtz);
          if (d < 0.35) {
            n.goingToEnd = !n.goingToEnd;
            n.pauseTimer = 1.6 + (i % 3) * 0.7;
          } else {
            const sp = n.spec.speed ?? 1.2;
            const step = Math.min(d, sp * dt);
            n.x += (dtx / d) * step;
            n.z += (dtz / d) * step;
            const targetYaw = Math.atan2(dtx, dtz);
            n.yaw = lerpAngle(n.yaw, targetYaw, Math.min(1, dt * 5));
            n.phase += dt * sp * 4.6;
            const swing = Math.sin(n.phase) * 0.42;
            n.legL.rotation.x = swing;
            n.legR.rotation.x = -swing;
            n.armL.rotation.x = -swing * 0.85;
            n.armR.rotation.x = swing * 0.85;
          }
        }
        n.bodyPivot.rotation.x = THREE.MathUtils.damp(n.bodyPivot.rotation.x, 0, 6, dt);
      } else if (n.spec.behavior === 'farm' && !isClose) {
        // Gentle bending motion tending crops
        n.phase += dt * 1.9;
        n.bodyPivot.rotation.x = 0.34 + Math.sin(n.phase) * 0.22;
        n.armL.rotation.x = -0.55 + Math.sin(n.phase * 1.5) * 0.25;
        n.armR.rotation.x = -0.55 - Math.sin(n.phase * 1.5) * 0.25;
        n.legL.rotation.x = 0;
        n.legR.rotation.x = 0;
      } else {
        // Idle breathing & subtle face-towards-player greeting wave when close
        n.phase += dt * 2.2;
        n.bodyPivot.rotation.x = THREE.MathUtils.damp(n.bodyPivot.rotation.x, 0, 6, dt);
        n.legL.rotation.x = THREE.MathUtils.damp(n.legL.rotation.x, 0, 8, dt);
        n.legR.rotation.x = THREE.MathUtils.damp(n.legR.rotation.x, 0, 8, dt);
        n.armL.rotation.x = THREE.MathUtils.damp(n.armL.rotation.x, Math.sin(n.phase) * 0.04, 6, dt);
        if (isClose) {
          const targetYaw = Math.atan2(dxP, dzP);
          n.yaw = lerpAngle(n.yaw, targetYaw, Math.min(1, dt * 4.5));
          // Friendly wave with right hand
          n.armR.rotation.z = -2.45 + Math.sin(time * 7.5 + i) * 0.22;
          n.armR.rotation.x = -0.25;
        } else {
          n.armR.rotation.z = THREE.MathUtils.damp(n.armR.rotation.z, 0, 6, dt);
          n.armR.rotation.x = THREE.MathUtils.damp(n.armR.rotation.x, -Math.sin(n.phase) * 0.04, 6, dt);
        }
      }

      if (!isClose) {
        n.armR.rotation.z = THREE.MathUtils.damp(n.armR.rotation.z, 0, 6, dt);
      }

      const groundY = walkableSurfaceY(n.x, n.z, floorZones);
      n.root.position.set(n.x, groundY, n.z);
      n.root.rotation.y = n.yaw;
      n.head.rotation.y = isClose ? 0 : Math.sin(time * 0.7 + i * 2) * 0.12;
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return { group, npcs, update, dispose };
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
