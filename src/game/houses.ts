import * as THREE from 'three';
import { terrainHeight, type Collider } from './terrain';

export interface FloorZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
}

export interface InteractiveDoor {
  id: string;
  labelEn: string;
  labelBn: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  hinge: THREE.Group;
  isOpen: boolean;
  progress: number; // 0 = closed, 1 = open
  openAngle: number; // target angle in radians
  collider: Collider; // active only when progress < 0.55
  handleMat: THREE.MeshStandardMaterial;
}

export interface EnterableHouseSpec {
  id: string;
  labelEn: string;
  labelBn: string;
  x: number;
  z: number;
  // Use exact multiples of PI/2 so doorways & wall colliders align perfectly
  dir: 'S' | 'N' | 'E' | 'W';
  style: 'tin_blue' | 'tin_green' | 'tin_mint' | 'mud_thatch' | 'mud_tin';
  width: number;
  depth: number;
  wallH?: number;
  plinthH?: number;
  variant: 'family' | 'guest' | 'elder' | 'river';
}

export interface HouseSharedMaterials {
  mud: THREE.Material;
  thatch: THREE.Material;
  tinSilver: THREE.Material;
  tinRust: THREE.Material;
  tinBlue: THREE.Material;
  tinGreen: THREE.Material;
  tinMint: THREE.Material;
  concrete: THREE.Material;
  wood: THREE.Material;
  darkWood: THREE.Material;
  bamboo: THREE.Material;
  steel: THREE.Material;
  brick: THREE.Material;
  blanketRed: THREE.Material;
  blanketBlue: THREE.Material;
  blanketGold: THREE.Material;
  pillowWhite: THREE.Material;
  mattressMat: THREE.Material;
  almirahTeal: THREE.Material;
  almirahBrown: THREE.Material;
  patiMat: THREE.Material;
  brassMat: THREE.Material;
  ceramicMat: THREE.Material;
  bulbMat: THREE.MeshStandardMaterial;
  towelOrange: THREE.Material;
  towelGreen: THREE.Material;
  screenDark: THREE.Material;
}

function dirToRotY(dir: EnterableHouseSpec['dir']): number {
  switch (dir) {
    case 'S': return 0; // local +Z faces world +Z (South)
    case 'E': return Math.PI * 0.5; // local +Z faces world +X (East)
    case 'N': return Math.PI; // local +Z faces world -Z (North)
    case 'W': return -Math.PI * 0.5; // local +Z faces world -X (West)
  }
}

export interface BuiltHousesResult {
  group: THREE.Group;
  doors: InteractiveDoor[];
  colliders: Collider[];
  floorZones: FloorZone[];
  fans: THREE.Group[];
  interiorLights: THREE.PointLight[];
  markers: { id: string; label: string; bn: string; x: number; z: number }[];
}

export const HOUSE_SPECS: EnterableHouseSpec[] = [
  // Upgraded East Para houses (previously solid boxes)
  {
    id: 'east_mud',
    labelEn: 'East Para Mud House',
    labelBn: 'পূর্ব পাড়া মাটির বাড়ি',
    x: 47.5,
    z: -16.5,
    dir: 'S',
    style: 'mud_thatch',
    width: 6.8,
    depth: 4.8,
    plinthH: 0.36,
    variant: 'elder',
  },
  {
    id: 'east_tin',
    labelEn: 'East Para Tin House',
    labelBn: 'পূর্ব পাড়া টিনের ঘর',
    x: 56.2,
    z: -10.5,
    dir: 'W',
    style: 'tin_blue',
    width: 6.0,
    depth: 4.4,
    plinthH: 0.36,
    variant: 'family',
  },
  // Brand-new village homes so the expanded map feels truly alive!
  {
    id: 'nw_tin',
    labelEn: 'North-West Tin Home',
    labelBn: 'উত্তর-পশ্চিম টিনের ঘর',
    x: -28.0,
    z: -21.0,
    dir: 'S',
    style: 'tin_green',
    width: 6.4,
    depth: 4.6,
    plinthH: 0.38,
    variant: 'family',
  },
  {
    id: 'sw_mud',
    labelEn: 'South-West Clay Home',
    labelBn: 'দক্ষিণ-পশ্চিম মাটির ঘর',
    x: -27.5,
    z: 16.5,
    dir: 'E',
    style: 'mud_thatch',
    width: 6.2,
    depth: 4.5,
    plinthH: 0.34,
    variant: 'elder',
  },
  {
    id: 'se_river',
    labelEn: 'Beel-Side Cottage',
    labelBn: 'বিলের পাড়ের ঘর',
    x: 28.5,
    z: 24.0,
    dir: 'W',
    style: 'tin_mint',
    width: 6.0,
    depth: 4.4,
    plinthH: 0.38,
    variant: 'river',
  },
  {
    id: 'ne_home',
    labelEn: 'North Bridge House',
    labelBn: 'উত্তর পাড়ের বাড়ি',
    x: 34.0,
    z: -29.0,
    dir: 'S',
    style: 'mud_tin',
    width: 6.2,
    depth: 4.5,
    plinthH: 0.36,
    variant: 'guest',
  },
  {
    id: 'bazaar_home',
    labelEn: 'Bazaar Keeper Home',
    labelBn: 'বাজারের পাশের বাড়ি',
    x: -56.0,
    z: -18.5,
    dir: 'S',
    style: 'tin_blue',
    width: 6.2,
    depth: 4.5,
    plinthH: 0.36,
    variant: 'guest',
  },
  // Expanded Outer Neighborhood Homes (North Para, South Para, West Farmstead, East New Para)
  {
    id: 'north_para_1',
    labelEn: 'North Para Tin House',
    labelBn: 'উত্তর পাড়া টিনের বাড়ি',
    x: -18.0,
    z: -56.0,
    dir: 'S',
    style: 'tin_green',
    width: 6.6,
    depth: 4.8,
    plinthH: 0.38,
    variant: 'family',
  },
  {
    id: 'north_para_2',
    labelEn: 'North Para Mud Home',
    labelBn: 'উত্তর পাড়া মাটির ঘর',
    x: 32.0,
    z: -60.0,
    dir: 'W',
    style: 'mud_thatch',
    width: 6.4,
    depth: 4.6,
    plinthH: 0.34,
    variant: 'elder',
  },
  {
    id: 'south_para_1',
    labelEn: 'South Para Mud House',
    labelBn: 'দক্ষিণ পাড়া মাটির বাড়ি',
    x: -18.0,
    z: 60.0,
    dir: 'N',
    style: 'mud_tin',
    width: 6.5,
    depth: 4.6,
    plinthH: 0.36,
    variant: 'elder',
  },
  {
    id: 'south_para_2',
    labelEn: 'South Para Cottage',
    labelBn: 'দক্ষিণ পাড়া টিনের ঘর',
    x: 30.0,
    z: 58.0,
    dir: 'W',
    style: 'tin_mint',
    width: 6.2,
    depth: 4.5,
    plinthH: 0.38,
    variant: 'river',
  },
  {
    id: 'west_farm',
    labelEn: 'West Farmstead',
    labelBn: 'পশ্চিম খামারবাড়ি',
    x: -76.0,
    z: 20.0,
    dir: 'E',
    style: 'mud_thatch',
    width: 6.8,
    depth: 4.8,
    plinthH: 0.36,
    variant: 'family',
  },
  {
    id: 'east_ext_1',
    labelEn: 'East New Para Home',
    labelBn: 'পূর্ব নতুন পাড়া বাড়ি',
    x: 74.0,
    z: 16.0,
    dir: 'W',
    style: 'tin_blue',
    width: 6.4,
    depth: 4.6,
    plinthH: 0.38,
    variant: 'family',
  },
  {
    id: 'east_ext_2',
    labelEn: 'Meadow Side Home',
    labelBn: 'মাঠপাড়ের ঘর',
    x: 74.0,
    z: -24.0,
    dir: 'S',
    style: 'tin_green',
    width: 6.2,
    depth: 4.4,
    plinthH: 0.36,
    variant: 'guest',
  },
];

function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

function addBed(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  mats: HouseSharedMaterials,
  blanketMat: THREE.Material
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const bw = 1.62;
  const bl = 2.02;
  const frameH = 0.44;

  // 4 corner posts with finials
  for (const sx of [-bw * 0.46, bw * 0.46]) {
    for (const sz of [-bl * 0.46, bl * 0.46]) {
      const postH = sz < 0 ? 1.02 : 0.72;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, postH, 8), mats.darkWood);
      post.position.set(sx, postH * 0.5, sz);
      post.castShadow = true;
      g.add(post);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 6), mats.darkWood);
      finial.position.set(sx, postH + 0.04, sz);
      g.add(finial);
    }
  }

  // Headboard & footboard panels
  g.add(box(bw, 0.48, 0.07, mats.wood, 0, 0.72, -bl * 0.46));
  g.add(box(bw, 0.24, 0.06, mats.wood, 0, 0.56, bl * 0.46));

  // Platform deck & mattress
  g.add(box(bw, 0.11, bl, mats.darkWood, 0, frameH, 0));
  g.add(box(bw - 0.1, 0.17, bl - 0.12, mats.mattressMat, 0, frameH + 0.14, 0));

  // Draped blanket/katha on foot half
  g.add(box(bw - 0.04, 0.065, bl * 0.56, blanketMat, 0, frameH + 0.24, bl * 0.19));

  // 2 Plump Pillows (বালিশ)
  for (const px of [-0.36, 0.36]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.34), mats.pillowWhite);
    pillow.position.set(px, frameH + 0.28, -bl * 0.30);
    pillow.rotation.x = 0.08;
    g.add(pillow);
  }

  parent.add(g);
}

function addAlmirah(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HouseSharedMaterials,
  bodyMat: THREE.Material
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  // Base plinth
  g.add(box(1.06, 0.1, 0.52, mats.darkWood, 0, 0.05, 0));
  // Cabinet body
  g.add(box(1.04, 1.72, 0.50, bodyMat, 0, 0.96, 0));
  // Door seam divider
  g.add(box(0.015, 1.62, 0.02, mats.darkWood, 0, 0.96, 0.252));
  // Handles
  for (const hx of [-0.08, 0.08]) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), mats.brassMat);
    handle.position.set(hx, 1.02, 0.28);
    g.add(handle);
  }
  // Crown molding
  g.add(box(1.12, 0.08, 0.56, bodyMat, 0, 1.86, 0));
  parent.add(g);
}

function addTableAndChairs(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  mats: HouseSharedMaterials,
  withTv: boolean
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const tw = 1.24;
  const td = 0.72;
  const th = 0.74;

  // Tabletop
  g.add(box(tw, 0.06, td, mats.wood, 0, th, 0));
  // 4 legs
  for (const sx of [-tw * 0.44, tw * 0.44]) {
    for (const sz of [-td * 0.42, td * 0.42]) {
      g.add(box(0.06, th, 0.06, mats.darkWood, sx, th * 0.5, sz));
    }
  }

  if (withTv) {
    // Classic box CRT TV with V-antenna
    g.add(box(0.56, 0.42, 0.44, mats.darkWood, 0, th + 0.24, -0.02));
    g.add(box(0.42, 0.30, 0.03, mats.screenDark, -0.04, th + 0.25, 0.205));
    const antL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 5), mats.steel);
    antL.position.set(-0.08, th + 0.58, -0.06);
    antL.rotation.z = 0.45;
    const antR = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 5), mats.steel);
    antR.position.set(0.08, th + 0.58, -0.06);
    antR.rotation.z = -0.45;
    g.add(antL, antR);
  } else {
    // Ceramic plates, water jug & glasses
    const plate1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.025, 12), mats.ceramicMat);
    plate1.position.set(-0.28, th + 0.04, 0.08);
    const plate2 = plate1.clone();
    plate2.position.set(0.28, th + 0.04, -0.05);
    const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.22, 10), mats.ceramicMat);
    jug.position.set(0, th + 0.14, -0.08);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.09, 8), mats.brassMat);
    cup.position.set(0.14, th + 0.075, 0.16);
    g.add(plate1, plate2, jug, cup);
  }

  // One wooden chair beside the table
  const ch = new THREE.Group();
  ch.position.set(0.0, 0, 0.62);
  ch.rotation.y = Math.PI;
  ch.add(box(0.44, 0.04, 0.42, mats.wood, 0, 0.44, 0));
  ch.add(box(0.44, 0.46, 0.04, mats.wood, 0, 0.68, -0.19));
  for (const cx of [-0.18, 0.18]) {
    for (const cz of [-0.17, 0.17]) {
      ch.add(box(0.045, cz < 0 ? 0.88 : 0.44, 0.045, mats.darkWood, cx, cz < 0 ? 0.44 : 0.22, cz));
    }
  }
  g.add(ch);
  parent.add(g);
}

function addAlnaRack(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: HouseSharedMaterials,
  towelMat: THREE.Material
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  for (const sx of [-0.46, 0.46]) {
    g.add(box(0.05, 1.18, 0.32, mats.darkWood, sx, 0.59, 0));
  }
  for (const by of [0.32, 0.68, 1.06]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.96, 8), mats.wood);
    bar.rotation.z = Math.PI * 0.5;
    bar.position.set(0, by, 0);
    g.add(bar);
  }
  // Draped gamcha / cloth over top bar
  g.add(box(0.48, 0.36, 0.08, towelMat, -0.12, 0.92, 0));
  parent.add(g);
}

function addCeilingFan(parent: THREE.Group, y: number, mats: HouseSharedMaterials): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(0, y, 0);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 8), mats.steel);
  rod.position.y = 0.18;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.08, 14), mats.ceramicMat);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 12), mats.brassMat);
  cap.position.y = -0.02;
  pivot.add(rod, hub, cap);
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3;
    const bladeWrap = new THREE.Group();
    bladeWrap.rotation.y = ang;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, 0.68), mats.ceramicMat);
    blade.position.set(0, 0, 0.44);
    blade.rotation.z = 0.12;
    bladeWrap.add(blade);
    pivot.add(bladeWrap);
  }
  parent.add(pivot);
  return pivot;
}

function addWallClock(parent: THREE.Group, x: number, y: number, z: number, mats: HouseSharedMaterials): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 16), mats.darkWood);
  rim.rotation.x = Math.PI * 0.5;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.18, 16), mats.ceramicMat);
  face.position.z = 0.028;
  const h1 = box(0.016, 0.11, 0.01, mats.darkWood, 0, 0.04, 0.032, false);
  const h2 = box(0.09, 0.014, 0.01, mats.darkWood, 0.035, 0, 0.032, false);
  g.add(rim, face, h1, h2);
  parent.add(g);
}

export function buildEnterableHouses(mats: HouseSharedMaterials): BuiltHousesResult {
  const group = new THREE.Group();
  group.name = 'EnterableVillageHouses';
  const doors: InteractiveDoor[] = [];
  const colliders: Collider[] = [];
  const floorZones: FloorZone[] = [];
  const fans: THREE.Group[] = [];
  const interiorLights: THREE.PointLight[] = [];
  const markers: BuiltHousesResult['markers'] = [];

  for (let i = 0; i < HOUSE_SPECS.length; i++) {
    const spec = HOUSE_SPECS[i];
    const baseY = terrainHeight(spec.x, spec.z);
    const rotY = dirToRotY(spec.dir);
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);

    // Local-to-world transform helpers (Three.js rotation.y: wx = x + lx*cos + lz*sin, wz = z - lx*sin + lz*cos)
    const toWorld = (lx: number, ly: number, lz: number) => ({
      x: spec.x + lx * cosY + lz * sinY,
      y: baseY + ly,
      z: spec.z - lx * sinY + lz * cosY,
    });
    const addLocalBoxCollider = (lx: number, lz: number, hx: number, hz: number): Collider => {
      const wPos = toWorld(lx, 0, lz);
      const swapped = spec.dir === 'E' || spec.dir === 'W';
      const col: Collider = {
        type: 'box',
        cx: wPos.x,
        cz: wPos.z,
        hx: swapped ? hz : hx,
        hz: swapped ? hx : hz,
      };
      colliders.push(col);
      return col;
    };

    const g = new THREE.Group();
    g.position.set(spec.x, baseY, spec.z);
    g.rotation.y = rotY;

    const w = spec.width;
    const d = spec.depth;
    const wh = spec.wallH ?? 2.68;
    const ph = spec.plinthH ?? 0.36;
    const wallT = spec.style.startsWith('mud') ? 0.28 : 0.14;
    const doorW = 1.24;
    const doorH = 2.04;

    const isMud = spec.style.startsWith('mud');
    const wallMat =
      spec.style === 'tin_blue'
        ? mats.tinBlue
        : spec.style === 'tin_green'
          ? mats.tinGreen
          : spec.style === 'tin_mint'
            ? mats.tinMint
            : mats.mud;
    const roofMat =
      spec.style === 'mud_thatch'
        ? mats.thatch
        : spec.style === 'tin_blue' || spec.style === 'tin_mint'
          ? mats.tinSilver
          : mats.tinRust;
    const plinthMat = isMud ? mats.mud : mats.concrete;

    // 1. Raised Plinth / Floor Slab (extends forward as front veranda + low entry step)
    const verD = 1.25;
    g.add(box(w + 0.6, ph + 0.4, d + verD + 0.3, plinthMat, 0, ph * 0.5 - 0.2, verD * 0.5));
    // Front entry step
    g.add(box(doorW + 0.55, ph * 0.52, 0.42, isMud ? mats.mud : mats.brick, 0, ph * 0.26, d * 0.5 + verD + 0.28));

    // Register walkable floor zone inside & veranda so player smoothly steps onto plinth!
    const c1 = toWorld(-(w * 0.5 + 0.2), 0, -(d * 0.5 + 0.1));
    const c2 = toWorld(w * 0.5 + 0.2, 0, d * 0.5 + verD + 0.15);
    floorZones.push({
      minX: Math.min(c1.x, c2.x),
      maxX: Math.max(c1.x, c2.x),
      minZ: Math.min(c1.z, c2.z),
      maxZ: Math.max(c1.z, c2.z),
      floorY: baseY + ph + 0.02,
    });

    // 2. Hollow Perimeter Walls (with wide open doorway centered at lx = 0, lz = +d/2)
    // Back wall
    g.add(box(w, wh, wallT, wallMat, 0, ph + wh * 0.5, -d * 0.5 + wallT * 0.5));
    addLocalBoxCollider(0, -d * 0.5 + wallT * 0.5, w * 0.5, wallT * 0.65);

    // Left & Right side walls (with decorative barred window recesses on exterior)
    for (const s of [-1, 1]) {
      const wx = s * (w * 0.5 - wallT * 0.5);
      g.add(box(wallT, wh, d, wallMat, wx, ph + wh * 0.5, 0));
      addLocalBoxCollider(wx, 0, wallT * 0.65, d * 0.5);

      // Exterior shuttered window + iron grill bars
      const winPanel = box(0.06, 0.88, 1.05, mats.darkWood, s * (w * 0.5 + 0.02), ph + 1.38, -0.25, false);
      g.add(winPanel);
      for (let bi = -2; bi <= 2; bi++) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.82, 5), mats.steel);
        bar.position.set(s * (w * 0.5 + 0.055), ph + 1.38, -0.25 + bi * 0.2);
        g.add(bar);
      }
    }

    // Front wall left & right segments leaving wide open doorway (doorW = 1.24m)
    const segW = (w - doorW) * 0.5;
    const fz = d * 0.5 - wallT * 0.5;
    for (const s of [-1, 1]) {
      const sx = s * (doorW * 0.5 + segW * 0.5);
      g.add(box(segW, wh, wallT, wallMat, sx, ph + wh * 0.5, fz));
      addLocalBoxCollider(sx, fz, segW * 0.5, wallT * 0.65);

      // Front window frame on each side of door
      g.add(box(0.86, 0.84, 0.07, mats.darkWood, sx, ph + 1.38, d * 0.5 + 0.025, false));
      for (let bi = -2; bi <= 2; bi++) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.78, 5), mats.steel);
        bar.position.set(sx + bi * 0.16, ph + 1.38, d * 0.5 + 0.065);
        g.add(bar);
      }
    }

    // Top lintel above doorway
    const lintelH = wh - doorH;
    g.add(box(doorW + 0.08, lintelH, wallT + 0.02, wallMat, 0, ph + doorH + lintelH * 0.5, fz));

    // Door jamb frame trim
    for (const s of [-1, 1]) {
      g.add(box(0.09, doorH + 0.04, wallT + 0.08, mats.darkWood, s * (doorW * 0.5 + 0.02), ph + doorH * 0.5, fz));
    }
    g.add(box(doorW + 0.18, 0.09, wallT + 0.08, mats.darkWood, 0, ph + doorH + 0.02, fz));

    // Veranda corner posts (thin wooden/bamboo posts)
    for (const sx of [-w * 0.48, -doorW * 0.75, doorW * 0.75, w * 0.48]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.07, wh - 0.15, 7), isMud ? mats.bamboo : mats.wood);
      post.position.set(sx, ph + (wh - 0.15) * 0.5, d * 0.5 + verD - 0.12);
      post.castShadow = true;
      g.add(post);
    }

    // 3. Pitched Overhanging Roof (চালা)
    const slopeHalf = d * 0.5 + verD * 0.65;
    const roofFront = box(w + 1.4, isMud ? 0.22 : 0.1, slopeHalf + 0.7, roofMat, 0, ph + wh + 0.48, 0.78);
    roofFront.rotation.x = 0.36;
    g.add(roofFront);
    const roofBack = box(w + 1.4, isMud ? 0.22 : 0.1, d * 0.5 + 1.1, roofMat, 0, ph + wh + 0.56, -1.28);
    roofBack.rotation.x = -0.38;
    g.add(roofBack);
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, w + 1.5, 8), roofMat);
    ridge.rotation.z = Math.PI * 0.5;
    ridge.position.set(0, ph + wh + 1.18, -0.22);
    ridge.castShadow = true;
    g.add(ridge);

    // Gable triangle fillers left/right
    const gableGeo = new THREE.ConeGeometry(d * 0.56, 1.12, 4);
    gableGeo.rotateY(Math.PI * 0.25);
    gableGeo.scale(0.16, 1, 1);
    for (const s of [-1, 1]) {
      const gab = new THREE.Mesh(gableGeo, wallMat);
      gab.position.set(s * (w * 0.5 - 0.08), ph + wh + 0.52, -0.05);
      g.add(gab);
    }

    // 4. INTERACTIVE HINGED DOOR (starts CLOSED so player can aim -> hand button -> animate open!)
    const hinge = new THREE.Group();
    hinge.position.set(-doorW * 0.5 + 0.04, ph, fz + 0.03);
    const leafW = doorW - 0.08;
    const leafH = doorH - 0.04;
    const doorPanel = box(leafW, leafH, 0.075, mats.wood, leafW * 0.5, leafH * 0.5, 0);
    hinge.add(doorPanel);
    // Horizontal rustic battens & recessed framing
    for (const by of [0.35, leafH * 0.5, leafH - 0.32]) {
      hinge.add(box(leafW - 0.08, 0.09, 0.095, mats.darkWood, leafW * 0.5, by, 0));
    }
    // Bright brass handle (front & back so you can see it from inside too to close the door!)
    const handleMat = mats.brassMat.clone() as THREE.MeshStandardMaterial;
    for (const hz of [-0.075, 0.075]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), handleMat);
      knob.position.set(leafW - 0.16, 1.02, hz);
      hinge.add(knob);
    }
    const lockPlate = box(0.09, 0.2, 0.11, mats.steel, leafW - 0.16, 1.02, 0);
    hinge.add(lockPlate);
    g.add(hinge);

    // Door collider blocks doorway while closed
    const doorCol = addLocalBoxCollider(0, fz + 0.02, doorW * 0.5, 0.18);
    const doorWorld = toWorld(0, ph + doorH * 0.5, fz + 0.04);
    doors.push({
      id: spec.id,
      labelEn: spec.labelEn,
      labelBn: spec.labelBn,
      worldX: doorWorld.x,
      worldY: doorWorld.y,
      worldZ: doorWorld.z,
      hinge,
      isOpen: false,
      progress: 0,
      openAngle: -1.48, // swings smoothly inward (~85°)
      collider: doorCol,
      handleMat,
    });

    // 5. FULL BANGLADESHI HOUSEHOLD INTERIOR (খাট, বালিশ, কাঁথা, আলমারি, টেবিল-চেয়ার, টিভি, আলনা, পাটি, ফ্যান, ঘড়ি)
    const fy = ph + 0.02;
    const blanket =
      i % 3 === 0 ? mats.blanketRed : i % 3 === 1 ? mats.blanketBlue : mats.blanketGold;
    const almMat = i % 2 === 0 ? mats.almirahTeal : mats.almirahBrown;
    const towel = i % 2 === 0 ? mats.towelOrange : mats.towelGreen;

    // Woven Pati floor mat centered nicely inside doorway
    g.add(box(2.0, 0.015, 1.45, mats.patiMat, 0, fy + 0.008, 0.45, false));

    // Bed (খাট/বিছানা) placed cleanly along left-back wall
    addBed(g, -w * 0.5 + 1.15, fy, -d * 0.5 + 1.38, mats, blanket);

    // Almirah (আলমারি) along right-back wall
    addAlmirah(g, w * 0.5 - 0.85, fy, -d * 0.5 + 0.58, 0, mats, almMat);

    // Table & Chair (+ CRT TV in family/river houses, tableware in elder/guest houses)
    addTableAndChairs(
      g,
      w * 0.5 - 1.15,
      fy,
      0.55,
      mats,
      spec.variant === 'family' || spec.variant === 'river'
    );

    // Clothes Rack / Alna (আলনা) along left-front wall corner
    addAlnaRack(g, -w * 0.5 + 0.55, fy, 1.05, Math.PI * 0.5, mats, towel);

    // Wall Clock on back wall facing doorway
    addWallClock(g, 0.15, fy + 1.92, -d * 0.5 + wallT + 0.04, mats);

    // Gently spinning Ceiling Fan overhead
    const fan = addCeilingFan(g, fy + wh - 0.34, mats);
    fans.push(fan);

    // Warm interior ceiling bulb (engine positions a single fast pooled PointLight in the active house for high FPS!)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), mats.bulbMat);
    bulb.position.set(0, fy + wh - 0.16, 0.5);
    g.add(bulb);

    group.add(g);
    markers.push({ id: spec.id, label: spec.labelEn, bn: spec.labelBn, x: spec.x, z: spec.z });
  }

  return { group, doors, colliders, floorZones, fans, interiorLights, markers };
}
