import * as THREE from 'three';
import {
  CORE_HALF_W,
  CORE_HALF_D,
  WORLD_HALF,
  WATER_Y,
  NORTH_BRIDGE,
  SOUTH_BRIDGE,
  EAST_POND,
  beelChannelCenterX,
  beelHalfWidth,
  terrainHeight,
  isOnAnyRoad,
  isInsidePaddyField,
  type Collider,
} from './terrain';
import {
  createExpandedGroundTexture,
  createCorrugatedTinTexture,
  createWaterTexture,
  createThatchTexture,
  createAwningTexture,
  createShopSignTexture,
  createMudWallTexture,
  createBrickTexture,
} from './textures';
import {
  buildEnterableHouses,
  HOUSE_SPECS,
  type FloorZone,
  type InteractiveDoor,
} from './houses';
import { buildVillageNpcs, type ActiveNpc } from './npcs';

export interface ExpansionHandle {
  group: THREE.Group;
  waterTexture: THREE.CanvasTexture;
  waterMesh: THREE.Mesh;
  boats: { mesh: THREE.Group; baseY: number; phase: number; baseRotZ: number }[];
  clouds: { mesh: THREE.Group; speed: number; baseX: number }[];
  lampLights: THREE.PointLight[];
  lampBulbs: THREE.MeshStandardMaterial[];
  doors: InteractiveDoor[];
  floorZones: FloorZone[];
  houseMarkers: { id: string; label: string; bn: string; x: number; z: number }[];
  npcs: ActiveNpc[];
  colliders: Collider[];
  update: (time: number, dt: number, isNightish: boolean, playerX?: number, playerZ?: number) => void;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeTube(
  points: THREE.Vector3[],
  radius: number,
  mat: THREE.Material,
  tubularSegs = 12,
  radialSegs = 7
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildExpandedTerrainMesh(groundTex: THREE.CanvasTexture): THREE.Mesh {
  const segs = 148;
  const size = WORLD_HALF * 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= segs; iz++) {
    const v = iz / segs;
    const z = (v - 0.5) * size;
    for (let ix = 0; ix <= segs; ix++) {
      const u = ix / segs;
      const x = (u - 0.5) * size;
      let y = terrainHeight(x, z);
      // Tuck slightly beneath the GLB seam edge to prevent Z-fighting while guaranteeing zero gaps
      const nearSeam = Math.abs(x) < CORE_HALF_W + 0.5 && Math.abs(z) < CORE_HALF_D + 0.5;
      if (nearSeam) {
        y -= 0.035;
      }
      positions.push(x, y, z);
      uvs.push(u, 1 - v);
    }
  }

  const row = segs + 1;
  const holeX = CORE_HALF_W - 0.8;
  const holeZ = CORE_HALF_D - 0.8;
  for (let iz = 0; iz < segs; iz++) {
    for (let ix = 0; ix < segs; ix++) {
      const x0 = ((ix / segs) - 0.5) * size;
      const x1 = (((ix + 1) / segs) - 0.5) * size;
      const z0 = ((iz / segs) - 0.5) * size;
      const z1 = (((iz + 1) / segs) - 0.5) * size;
      // Leave interior completely open for bangladeshi_village_map.glb
      if (Math.abs(x0) < holeX && Math.abs(x1) < holeX && Math.abs(z0) < holeZ && Math.abs(z1) < holeZ) {
        continue;
      }
      const a = iz * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.94,
    metalness: 0.0,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'ExpandedTerrain';
  return mesh;
}

function buildArchedBridge(
  x0: number,
  x1: number,
  cz: number,
  halfW: number,
  style: 'wood' | 'brick',
  mats: {
    wood: THREE.Material;
    bamboo: THREE.Material;
    brick: THREE.Material;
    concrete: THREE.Material;
    steel: THREE.Material;
  }
): THREE.Group {
  const g = new THREE.Group();
  const cx = (x0 + x1) * 0.5;
  const len = x1 - x0;
  const w = halfW * 2;
  const segs = 14;
  const deckH = style === 'wood' ? 0.92 : 0.88;
  const drop = style === 'wood' ? 0.78 : 0.76;

  // Abutments
  const abutMat = style === 'wood' ? mats.wood : mats.brick;
  for (const ax of [x0 + 0.35, x1 - 0.35]) {
    const ab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, w + 0.25), abutMat);
    ab.position.set(ax, -0.45, cz);
    ab.castShadow = true;
    ab.receiveShadow = true;
    g.add(ab);
  }

  // Piers
  const pierMat = style === 'wood' ? mats.wood : mats.concrete;
  const pierCount = style === 'wood' ? 3 : 2;
  for (let i = 1; i <= pierCount; i++) {
    const px = x0 + (len * i) / (pierCount + 1);
    for (const s of [-1, 1]) {
      const pier = new THREE.Mesh(
        new THREE.CylinderGeometry(style === 'wood' ? 0.14 : 0.24, style === 'wood' ? 0.16 : 0.26, 2.5, 10),
        pierMat
      );
      pier.position.set(px, -0.65, cz + s * (halfW - 0.32));
      pier.castShadow = true;
      pier.receiveShadow = true;
      g.add(pier);
    }
  }

  // Deck segments
  const deckMat = style === 'wood' ? mats.wood : mats.concrete;
  const curbMat = style === 'wood' ? mats.bamboo : mats.brick;
  const topLeft: THREE.Vector3[] = [];
  const topRight: THREE.Vector3[] = [];
  const midLeft: THREE.Vector3[] = [];
  const midRight: THREE.Vector3[] = [];

  for (let i = 0; i < segs; i++) {
    const xa = x0 + (len * i) / segs;
    const xb = x0 + (len * (i + 1)) / segs;
    const xm = (xa + xb) * 0.5;
    const t = (xm - cx) / (len * 0.5);
    const ym = deckH - drop * t * t;
    const slope = Math.atan((-2 * drop * t) / (len * 0.5));
    const segLen = (xb - xa) / Math.cos(slope) + 0.08;

    const plank = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.2, w), deckMat);
    plank.position.set(xm, ym - 0.1, cz);
    plank.rotation.z = slope;
    plank.castShadow = true;
    plank.receiveShadow = true;
    g.add(plank);

    for (const s of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.16, 0.22), curbMat);
      curb.position.set(xm, ym + 0.08, cz + s * (halfW - 0.12));
      curb.rotation.z = slope;
      curb.castShadow = true;
      g.add(curb);
    }

    if (i % 2 === 0 || i === segs - 1) {
      const px = i === segs - 1 ? xb : xa;
      const tp = (px - cx) / (len * 0.5);
      const yp = deckH - drop * tp * tp;
      for (const s of [-1, 1]) {
        const rz = cz + s * (halfW - 0.12);
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.96, 0.11),
          style === 'wood' ? mats.bamboo : mats.concrete
        );
        post.position.set(px, yp + 0.48, rz);
        post.castShadow = true;
        g.add(post);
        if (s < 0) {
          topLeft.push(new THREE.Vector3(px, yp + 0.92, rz));
          midLeft.push(new THREE.Vector3(px, yp + 0.5, rz));
        } else {
          topRight.push(new THREE.Vector3(px, yp + 0.92, rz));
          midRight.push(new THREE.Vector3(px, yp + 0.5, rz));
        }
      }
    }
  }

  const railMat = style === 'wood' ? mats.bamboo : mats.steel;
  g.add(makeTube(topLeft, 0.04, railMat, 14, 7));
  g.add(makeTube(topRight, 0.04, railMat, 14, 7));
  g.add(makeTube(midLeft, 0.028, railMat, 14, 6));
  g.add(makeTube(midRight, 0.028, railMat, 14, 6));
  return g;
}

function buildMudHouse(
  x: number,
  z: number,
  rotY: number,
  mudMat: THREE.Material,
  thatchMat: THREE.Material,
  woodMat: THREE.Material,
  darkMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const y0 = terrainHeight(x, z);
  g.position.set(x, y0, z);
  g.rotation.y = rotY;

  const w = 6.6;
  const d = 4.2;
  const wallH = 2.45;
  const plinthH = 0.42;

  // Plinth (ভিটা)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, plinthH + 0.35, d + 1.8), mudMat);
  plinth.position.set(0, plinthH * 0.5 - 0.17, 0.5);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  // Thick earthen walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), mudMat);
  walls.position.set(0, plinthH + wallH * 0.5, -0.1);
  walls.castShadow = true;
  walls.receiveShadow = true;
  g.add(walls);

  // Recessed wooden door frame & leaf
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.98, 0.18), darkMat);
  doorFrame.position.set(0, plinthH + 0.99, d * 0.5 - 0.05);
  g.add(doorFrame);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.84, 0.08), woodMat);
  doorLeaf.position.set(-0.22, plinthH + 0.92, d * 0.5 + 0.06);
  doorLeaf.rotation.y = 0.42;
  doorLeaf.castShadow = true;
  g.add(doorLeaf);

  // Two wooden shuttered windows with iron bars
  for (const sx of [-1.95, 1.95]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 0.12), darkMat);
    win.position.set(sx, plinthH + 1.38, d * 0.5 - 0.05);
    g.add(win);
    for (let bi = -2; bi <= 2; bi++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.84, 6), woodMat);
      bar.position.set(sx + bi * 0.17, plinthH + 1.38, d * 0.5 + 0.03);
      g.add(bar);
    }
  }

  // Front veranda posts
  for (const sx of [-3.0, -1.0, 1.0, 3.0]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 2.2, 8), woodMat);
    post.position.set(sx, plinthH + 1.1, d * 0.5 + 1.15);
    post.castShadow = true;
    g.add(post);
  }

  // Pitched overhanging thatched straw roof (খড়ের চাল)
  const slopeLen = 3.55;
  const frontRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, 0.24, slopeLen + 0.5), thatchMat);
  frontRoof.position.set(0, plinthH + wallH + 0.48, 1.2);
  frontRoof.rotation.x = 0.44;
  frontRoof.castShadow = true;
  frontRoof.receiveShadow = true;
  g.add(frontRoof);

  const backRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, 0.24, slopeLen), thatchMat);
  backRoof.position.set(0, plinthH + wallH + 0.58, -1.45);
  backRoof.rotation.x = -0.46;
  backRoof.castShadow = true;
  backRoof.receiveShadow = true;
  g.add(backRoof);

  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, w + 1.6, 8), thatchMat);
  ridge.rotation.z = Math.PI * 0.5;
  ridge.position.set(0, plinthH + wallH + 1.28, -0.15);
  ridge.castShadow = true;
  g.add(ridge);

  return g;
}

function buildTinHouse(
  x: number,
  z: number,
  rotY: number,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  plinthMat: THREE.Material,
  woodMat: THREE.Material,
  darkMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const y0 = terrainHeight(x, z);
  g.position.set(x, y0, z);
  g.rotation.y = rotY;

  const w = 5.6;
  const d = 3.8;
  const wh = 2.4;
  const ph = 0.4;

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, ph + 0.3, d + 1.4), plinthMat);
  plinth.position.set(0, ph * 0.5 - 0.15, 0.35);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, wh, d), wallMat);
  body.position.set(0, ph + wh * 0.5, -0.15);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.9, 0.1), woodMat);
  door.position.set(0, ph + 0.95, d * 0.5 - 0.12);
  g.add(door);

  for (const sx of [-1.65, 1.65]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.8, 0.1), darkMat);
    win.position.set(sx, ph + 1.32, d * 0.5 - 0.12);
    g.add(win);
  }

  for (const sx of [-2.6, 2.6]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.35, 0.1), woodMat);
    post.position.set(sx, ph + 1.17, d * 0.5 + 0.82);
    post.castShadow = true;
    g.add(post);
  }

  const rFront = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.1, 3.0), roofMat);
  rFront.position.set(0, ph + wh + 0.42, 0.95);
  rFront.rotation.x = 0.42;
  rFront.castShadow = true;
  g.add(rFront);

  const rBack = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.1, 2.75), roofMat);
  rBack.position.set(0, ph + wh + 0.48, -1.3);
  rBack.rotation.x = -0.44;
  rBack.castShadow = true;
  g.add(rBack);

  return g;
}

function buildBazaarShop(
  x: number,
  z: number,
  rotY: number,
  signTex: THREE.CanvasTexture,
  awningTex: THREE.CanvasTexture,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  woodMat: THREE.Material,
  concreteMat: THREE.Material,
  sacksMat: THREE.Material,
  jarColors: number[]
): THREE.Group {
  const g = new THREE.Group();
  const y0 = terrainHeight(x, z);
  g.position.set(x, y0, z);
  g.rotation.y = rotY;

  const w = 4.6;
  const d = 3.6;
  const h = 2.7;

  // Floor slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.36, d + 1.0), concreteMat);
  slab.position.set(0, 0.08, 0.2);
  slab.receiveShadow = true;
  slab.castShadow = true;
  g.add(slab);

  // Back & side walls
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), wallMat);
  back.position.set(0, 0.24 + h * 0.5, -d * 0.5);
  back.castShadow = true;
  back.receiveShadow = true;
  g.add(back);

  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, d), wallMat);
    side.position.set(s * w * 0.5, 0.24 + h * 0.5, 0);
    side.castShadow = true;
    side.receiveShadow = true;
    g.add(side);
  }

  // Corrugated roof overhang
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.1, d + 1.1), roofMat);
  roof.position.set(0, 0.24 + h + 0.12, 0.25);
  roof.rotation.x = 0.12;
  roof.castShadow = true;
  g.add(roof);

  // Painted signboard
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.1, 0.92, 0.12),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 })
  );
  sign.position.set(0, 0.24 + h + 0.56, d * 0.5 + 0.12);
  sign.castShadow = true;
  g.add(sign);

  // Striped fabric awning
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.4, 0.06, 1.5),
    new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.88 })
  );
  awning.position.set(0, 2.38, d * 0.5 + 0.65);
  awning.rotation.x = 0.36;
  awning.castShadow = true;
  g.add(awning);

  // Wooden sales counter
  const counter = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 0.92, 0.66), woodMat);
  counter.position.set(0, 0.24 + 0.46, d * 0.5 - 0.52);
  counter.castShadow = true;
  counter.receiveShadow = true;
  g.add(counter);

  // Rear shelves stocked with colorful jars/bottles
  for (let row = 0; row < 3; row++) {
    const sy = 0.95 + row * 0.56;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 0.06, 0.36), woodMat);
    shelf.position.set(0, sy, -d * 0.5 + 0.28);
    g.add(shelf);
    for (let j = -4; j <= 4; j++) {
      const col = jarColors[(row * 5 + j + 10) % jarColors.length];
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.095, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.28, metalness: 0.1 })
      );
      jar.position.set(j * 0.42, sy + 0.15, -d * 0.5 + 0.28);
      g.add(jar);
    }
  }

  // Burlap rice sacks (চালের বস্তা) resting near front-left corner
  for (let si = 0; si < 3; si++) {
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), sacksMat);
    sack.scale.set(1.0, 1.35, 0.85);
    sack.position.set(-w * 0.5 + 0.65 + (si % 2) * 0.48, 0.24 + (si === 2 ? 0.55 : 0.32), d * 0.5 + 0.28);
    sack.castShadow = true;
    g.add(sack);
  }

  // Wooden bench in front for tea-stall patrons
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.42), woodMat);
  bench.position.set(0.7, 0.48, d * 0.5 + 1.08);
  bench.castShadow = true;
  g.add(bench);
  for (const lx of [-0.15, 1.55]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.34), woodMat);
    leg.position.set(lx, 0.24, d * 0.5 + 1.08);
    g.add(leg);
  }

  return g;
}

function buildElectricPole(
  x: number,
  z: number,
  concreteMat: THREE.Material,
  steelMat: THREE.Material,
  bulbMat: THREE.MeshStandardMaterial,
  withLamp: boolean
): { group: THREE.Group; wirePoints: THREE.Vector3[]; light?: THREE.PointLight } {
  const g = new THREE.Group();
  const y0 = terrainHeight(x, z);
  g.position.set(x, y0, z);

  const h = 7.4;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, h, 8), concreteMat);
  pole.position.y = h * 0.5 - 0.1;
  pole.castShadow = true;
  g.add(pole);

  // Cross-arm
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.09, 0.09), steelMat);
  arm.position.set(0, h - 0.65, 0);
  g.add(arm);

  // Ribbed ceramic insulators
  const insMat = new THREE.MeshStandardMaterial({ color: 0xe6e8eb, roughness: 0.25 });
  const wirePoints: THREE.Vector3[] = [];
  for (const ox of [-0.72, 0, 0.72]) {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.18, 8), insMat);
    ins.position.set(ox, h - 0.52, 0);
    g.add(ins);
    wirePoints.push(new THREE.Vector3(x + ox, y0 + h - 0.44, z));
  }

  let light: THREE.PointLight | undefined;
  if (withLamp) {
    const neckPts = [
      new THREE.Vector3(0, h - 1.5, 0),
      new THREE.Vector3(0, h - 1.0, 0.55),
      new THREE.Vector3(0, h - 0.85, 1.15),
    ];
    g.add(makeTube(neckPts, 0.032, steelMat, 8, 6));
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.48), steelMat);
    hood.position.set(0, h - 0.82, 1.2);
    g.add(hood);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.34), bulbMat);
    lens.position.set(0, h - 0.9, 1.2);
    g.add(lens);

    light = undefined;
  }

  return { group: g, wirePoints, light };
}

function buildDingiBoat(woodMat: THREE.Material, darkWoodMat: THREE.Material, bambooMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const hullGeo = new THREE.BoxGeometry(1.15, 0.38, 4.4, 4, 2, 10);
  const pos = hullGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const endT = Math.abs(vz) / 2.2;
    const pinch = Math.max(0.08, 1 - Math.pow(endT, 1.85));
    const curveUp = Math.pow(endT, 2.2) * 0.42;
    const sideFlare = vy > 0 ? 1.12 : 0.72;
    pos.setXYZ(i, vx * pinch * sideFlare, vy + curveUp, vz);
  }
  hullGeo.computeVertexNormals();
  const hull = new THREE.Mesh(hullGeo, darkWoodMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  g.add(hull);

  // Thwart seats
  for (const sz of [-0.95, 0, 0.95]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.06, 0.24), woodMat);
    seat.position.set(0, 0.22, sz);
    g.add(seat);
  }
  // Bamboo oar/pole resting diagonally
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 4.2, 6), bambooMat);
  pole.rotation.x = Math.PI * 0.5 + 0.08;
  pole.rotation.z = 0.14;
  pole.position.set(0.22, 0.34, 0.15);
  g.add(pole);

  return g;
}

function buildPondGhat(x: number, z: number, brickMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const y0 = terrainHeight(x, z);
  g.position.set(x, y0, z);
  for (let i = 0; i < 6; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 3.2), brickMat);
    step.position.set(i * 0.56, 0.06 - i * 0.2, 0);
    step.receiveShadow = true;
    step.castShadow = true;
    g.add(step);
  }
  // Low side cheek walls
  for (const s of [-1.62, 1.62]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.42, 0.24), brickMat);
    wall.position.set(1.4, -0.35, s);
    wall.rotation.z = -0.34;
    wall.castShadow = true;
    g.add(wall);
  }
  return g;
}

function buildMangoTreeProto(
  x: number,
  z: number,
  scale: number,
  trunkMat: THREE.Material,
  leafMat: THREE.Material,
  rand: () => number
): THREE.Group {
  const g = new THREE.Group();
  const y = terrainHeight(x, z);
  g.position.set(x, y, z);

  const th = 2.7 * scale;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * scale, 0.34 * scale, th, 7), trunkMat);
  trunk.position.y = th * 0.5 - 0.1;
  trunk.castShadow = true;
  g.add(trunk);

  for (let i = 0; i < 3; i++) {
    const yaw = i * 2.09 + (rand() - 0.5) * 0.4;
    const ox = Math.cos(yaw) * 0.9 * scale;
    const oz = Math.sin(yaw) * 0.9 * scale;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55 * scale, 1), leafMat);
    crown.scale.set(1.05, 0.78, 1.0);
    crown.position.set(ox, th + 1.15 * scale, oz);
    crown.castShadow = true;
    g.add(crown);
  }
  const top = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9 * scale, 1), leafMat);
  top.scale.set(1.05, 0.75, 1.0);
  top.position.set(0, th + 1.85 * scale, 0);
  top.castShadow = true;
  g.add(top);

  return g;
}

function buildCoconutPalm(
  x: number,
  z: number,
  height: number,
  lean: number,
  yaw: number,
  trunkMat: THREE.Material,
  frondMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const y = terrainHeight(x, z);
  g.position.set(x, y, z);

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    pts.push(new THREE.Vector3(Math.cos(yaw) * lean * t * t, t * height - 0.1, Math.sin(yaw) * lean * t * t));
  }
  g.add(makeTube(pts, 0.17, trunkMat, 10, 7));

  const head = pts[pts.length - 1];
  for (let f = 0; f < 8; f++) {
    const ang = (f / 8) * Math.PI * 2 + yaw;
    const frondGeo = new THREE.PlaneGeometry(0.62, 3.1, 1, 5);
    frondGeo.translate(0, 1.55, 0);
    const pos = frondGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const ly = pos.getY(i);
      const t = ly / 3.1;
      pos.setZ(i, -t * t * 1.45);
      pos.setX(i, pos.getX(i) * (1 - t * 0.75));
    }
    frondGeo.rotateX(Math.PI * 0.42);
    frondGeo.computeVertexNormals();
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.position.copy(head);
    frond.rotation.y = ang;
    frond.castShadow = true;
    g.add(frond);
  }
  return g;
}

function buildBananaPlant(x: number, z: number, scale: number, mat: THREE.Material, seed: number): THREE.Group {
  const g = new THREE.Group();
  const y = terrainHeight(x, z);
  g.position.set(x, y, z);
  const h = 1.85 * scale;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.13 * scale, h, 7), mat);
  stem.position.y = h * 0.5 - 0.05;
  g.add(stem);
  for (let i = 0; i < 6; i++) {
    const leafGeo = new THREE.PlaneGeometry(0.5 * scale, 1.75 * scale, 1, 4);
    leafGeo.translate(0, 0.87 * scale, 0);
    const p = leafGeo.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) / (1.75 * scale);
      p.setZ(k, -t * t * 0.7 * scale);
    }
    leafGeo.rotateX(Math.PI * 0.36);
    leafGeo.computeVertexNormals();
    const leaf = new THREE.Mesh(leafGeo, mat);
    leaf.position.y = h - 0.08;
    leaf.rotation.y = (i / 6) * Math.PI * 2 + seed;
    leaf.castShadow = true;
    g.add(leaf);
  }
  return g;
}

function buildBambooClump(x: number, z: number, stalks: number, bambooMat: THREE.Material, leafMat: THREE.Material, rand: () => number): THREE.Group {
  const g = new THREE.Group();
  const y = terrainHeight(x, z);
  g.position.set(x, y, z);
  for (let i = 0; i < stalks; i++) {
    const ox = (rand() - 0.5) * 1.7;
    const oz = (rand() - 0.5) * 1.7;
    const h = 5.4 + rand() * 2.4;
    const lx = (rand() - 0.5) * 1.6;
    const lz = (rand() - 0.5) * 1.6;
    const pts = [
      new THREE.Vector3(ox, -0.1, oz),
      new THREE.Vector3(ox + lx * 0.35, h * 0.5, oz + lz * 0.35),
      new THREE.Vector3(ox + lx, h, oz + lz),
    ];
    g.add(makeTube(pts, 0.055, bambooMat, 6, 5));
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), leafMat);
    puff.scale.set(1.1, 0.65, 1.1);
    puff.position.set(ox + lx, h - 0.25, oz + lz);
    g.add(puff);
  }
  return g;
}

function buildCloud(scale: number, whiteMat: THREE.Material, shadeMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const puffs: [number, number, number, number, number, number][] = [
    [0, 0, 0, 2.5, 1.1, 1.8],
    [-1.9, -0.18, 0.2, 1.85, 0.85, 1.4],
    [2.0, -0.16, -0.15, 1.95, 0.9, 1.45],
    [-0.7, 0.72, -0.1, 1.65, 0.95, 1.35],
    [0.9, 0.56, 0.25, 1.5, 0.85, 1.3],
  ];
  for (const [px, py, pz, rx, ry, rz] of puffs) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), py < -0.1 ? shadeMat : whiteMat);
    m.position.set(px * scale, py * scale, pz * scale);
    m.scale.set(rx * scale, ry * scale, rz * scale);
    g.add(m);
  }
  return g;
}

export function createVillageExpansion(maxAnisotropy: number): ExpansionHandle {
  const group = new THREE.Group();
  group.name = 'VillageExpansion';
  const colliders: Collider[] = [];
  const rand = seededRand(2026);
  const disposables: (THREE.Texture | THREE.Material | THREE.BufferGeometry)[] = [];

  // Textures
  const groundTex = createExpandedGroundTexture(maxAnisotropy);
  const waterTexture = createWaterTexture(maxAnisotropy);
  const tinSilverTex = createCorrugatedTinTexture('#b4bdc5', '#7f4c2f', 0.24, maxAnisotropy);
  const tinRustTex = createCorrugatedTinTexture('#8a6b57', '#6c361e', 0.48, maxAnisotropy);
  const mudTex = createMudWallTexture(maxAnisotropy);
  const thatchTex = createThatchTexture(maxAnisotropy);
  const brickTex = createBrickTexture(maxAnisotropy);
  disposables.push(groundTex, waterTexture, tinSilverTex, tinRustTex, mudTex, thatchTex, brickTex);

  // Materials
  const tinSilverMat = new THREE.MeshStandardMaterial({ map: tinSilverTex, roughness: 0.46, metalness: 0.52 });
  const tinRustMat = new THREE.MeshStandardMaterial({ map: tinRustTex, roughness: 0.68, metalness: 0.32 });
  const tinBlueMat = new THREE.MeshStandardMaterial({ color: 0x5c859e, roughness: 0.52, metalness: 0.38 });
  const tinGreenMat = new THREE.MeshStandardMaterial({ color: 0x5a8068, roughness: 0.55, metalness: 0.32 });
  const mudMat = new THREE.MeshStandardMaterial({ map: mudTex, roughness: 0.94, metalness: 0.0 });
  const thatchMat = new THREE.MeshStandardMaterial({ map: thatchTex, roughness: 0.96, metalness: 0.0 });
  const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88, metalness: 0.0 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xb1aea6, roughness: 0.9, metalness: 0.0 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a5435, roughness: 0.84, metalness: 0.0 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b3320, roughness: 0.88, metalness: 0.0 });
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x998e52, roughness: 0.78, metalness: 0.0 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x545960, roughness: 0.35, metalness: 0.82 });
  const sackMat = new THREE.MeshStandardMaterial({ color: 0xaa8f63, roughness: 0.96, metalness: 0.0 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x624932, roughness: 0.92 });
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7b6750, roughness: 0.9 });
  const mangoLeafMat = new THREE.MeshStandardMaterial({ color: 0x457532, roughness: 0.78 });
  const mangoLeafAltMat = new THREE.MeshStandardMaterial({ color: 0x54853b, roughness: 0.78 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x3b762e, roughness: 0.62, side: THREE.DoubleSide });
  const bananaLeafMat = new THREE.MeshStandardMaterial({ color: 0x4f9430, roughness: 0.5, side: THREE.DoubleSide });
  const reedLeafMat = new THREE.MeshStandardMaterial({ color: 0x64883a, roughness: 0.72, side: THREE.DoubleSide });
  const lilyPinkMat = new THREE.MeshStandardMaterial({ color: 0xef7aa4, roughness: 0.36 });
  const cloudWhiteMat = new THREE.MeshStandardMaterial({ color: 0xfbfdff, roughness: 0.98, transparent: true, opacity: 0.92 });
  const cloudShadeMat = new THREE.MeshStandardMaterial({ color: 0xdbe6f3, roughness: 0.98, transparent: true, opacity: 0.88 });
  const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xffe4b5, emissive: 0xffaa44, emissiveIntensity: 0.2, roughness: 0.3 });

  // 1. Expanded Terrain
  const terrainMesh = buildExpandedTerrainMesh(groundTex);
  group.add(terrainMesh);

  // 2. Seamless Animated Water Sheet (glossy MeshStandardMaterial for high mobile FPS!)
  const waterGeo = new THREE.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2, 1, 1);
  waterGeo.rotateX(-Math.PI * 0.5);
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTexture,
    color: 0x3b8ea5,
    roughness: 0.22,
    metalness: 0.16,
    transparent: true,
    opacity: 0.84,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_Y;
  waterMesh.receiveShadow = false;
  waterMesh.name = 'ExpandedBeelWater';
  group.add(waterMesh);

  // 3. Additional Bridges for full scenic cycling loops
  group.add(
    buildArchedBridge(NORTH_BRIDGE.x0, NORTH_BRIDGE.x1, NORTH_BRIDGE.cz, NORTH_BRIDGE.halfW, 'wood', {
      wood: woodMat,
      bamboo: bambooMat,
      brick: brickMat,
      concrete: concreteMat,
      steel: steelMat,
    })
  );
  group.add(
    buildArchedBridge(SOUTH_BRIDGE.x0, SOUTH_BRIDGE.x1, SOUTH_BRIDGE.cz, SOUTH_BRIDGE.halfW, 'brick', {
      wood: woodMat,
      bamboo: bambooMat,
      brick: brickMat,
      concrete: concreteMat,
      steel: steelMat,
    })
  );

  // 4. Enterable Furnished Village Houses (7 houses with interactive hinged doors!)
  const tinMintMat = new THREE.MeshStandardMaterial({ color: 0x6f9e8e, roughness: 0.5, metalness: 0.3 });
  const blanketRedMat = new THREE.MeshStandardMaterial({ color: 0xa63a35, roughness: 0.9 });
  const blanketBlueMat = new THREE.MeshStandardMaterial({ color: 0x2e5e8a, roughness: 0.9 });
  const blanketGoldMat = new THREE.MeshStandardMaterial({ color: 0xc29238, roughness: 0.9 });
  const pillowWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.88 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xdccbb2, roughness: 0.92 });
  const almirahTealMat = new THREE.MeshStandardMaterial({ color: 0x2b6d6c, roughness: 0.42, metalness: 0.45 });
  const almirahBrownMat = new THREE.MeshStandardMaterial({ color: 0x6e472c, roughness: 0.72, metalness: 0.1 });
  const patiMat = new THREE.MeshStandardMaterial({ color: 0xc4a46a, roughness: 0.94 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a644, roughness: 0.25, metalness: 0.85 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf2f0eb, roughness: 0.35 });
  const interiorBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffc068, emissiveIntensity: 0.9, roughness: 0.25 });
  const towelOrangeMat = new THREE.MeshStandardMaterial({ color: 0xc95b2b, roughness: 0.9 });
  const towelGreenMat = new THREE.MeshStandardMaterial({ color: 0x3b7a52, roughness: 0.9 });
  const screenDarkMat = new THREE.MeshStandardMaterial({ color: 0x16222a, roughness: 0.22, metalness: 0.35 });

  const builtHouses = buildEnterableHouses({
    mud: mudMat,
    thatch: thatchMat,
    tinSilver: tinSilverMat,
    tinRust: tinRustMat,
    tinBlue: tinBlueMat,
    tinGreen: tinGreenMat,
    tinMint: tinMintMat,
    concrete: concreteMat,
    wood: woodMat,
    darkWood: darkWoodMat,
    bamboo: bambooMat,
    steel: steelMat,
    brick: brickMat,
    blanketRed: blanketRedMat,
    blanketBlue: blanketBlueMat,
    blanketGold: blanketGoldMat,
    pillowWhite: pillowWhiteMat,
    mattressMat,
    almirahTeal: almirahTealMat,
    almirahBrown: almirahBrownMat,
    patiMat,
    brassMat,
    ceramicMat,
    bulbMat: interiorBulbMat,
    towelOrange: towelOrangeMat,
    towelGreen: towelGreenMat,
    screenDark: screenDarkMat,
  });
  group.add(builtHouses.group);
  colliders.push(...builtHouses.colliders);

  // 4b. Animated Bangladeshi Villager NPCs (living at homes, bazaar, bridge, pond & crop fields!)
  const builtNpcs = buildVillageNpcs();
  group.add(builtNpcs.group);

  const isNearHouse = (tx: number, tz: number, pad = 5.6) =>
    HOUSE_SPECS.some((hs) => Math.hypot(tx - hs.x, tz - hs.z) < pad);

  // East Para haystack (খড়ের গাদা)
  const ehx = 41.2, ehz = -19.5;
  const ehy = terrainHeight(ehx, ehz);
  const hayBase = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 1.35, 14), thatchMat);
  hayBase.position.set(ehx, ehy + 0.65, ehz);
  hayBase.castShadow = true;
  group.add(hayBase);
  const hayTop = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 1.42, 1.3, 14), thatchMat);
  hayTop.position.set(ehx, ehy + 1.95, ehz);
  hayTop.castShadow = true;
  group.add(hayTop);
  colliders.push({ type: 'circle', cx: ehx, cz: ehz, r: 1.55 });

  // Bamboo fence along part of East Para
  for (let i = 0; i < 9; i++) {
    const fx = 42.5 + i * 1.15;
    const fz = -9.0;
    const fy = terrainHeight(fx, fz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 1.18, 6), bambooMat);
    post.position.set(fx, fy + 0.55, fz);
    group.add(post);
  }
  const railY = terrainHeight(47, -9.0);
  const fenceRail1 = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.06, 0.05), bambooMat);
  fenceRail1.position.set(47.1, railY + 0.42, -9.0);
  group.add(fenceRail1);
  const fenceRail2 = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.06, 0.05), bambooMat);
  fenceRail2.position.set(47.1, railY + 0.85, -9.0);
  group.add(fenceRail2);

  // Pond Brick Ghat (পুকুর ঘাট) on west edge of EAST_POND
  group.add(buildPondGhat(EAST_POND.cx - EAST_POND.rx + 1.2, EAST_POND.cz, brickMat));

  // 5. West Bazaar (গ্রাম্য বাজার)
  const bazaarSign1 = createShopSignTexture('রহিমের চায়ের দোকান', 'TEA STALL & SNACKS', '#1e4a3b', '#f8e6b8');
  const bazaarSign2 = createShopSignTexture('ভাই ভাই মুদি দোকান', 'GENERAL STORE', '#7d2f24', '#fff2dc');
  const bazaarSign3 = createShopSignTexture('সাইকেল সারাই ঘর', 'BICYCLE REPAIR', '#204569', '#f5e9c8');
  const awning1 = createAwningTexture('#c24930', '#f5e8d0');
  const awning2 = createAwningTexture('#2a6b52', '#f3ede0');
  const awning3 = createAwningTexture('#2a5580', '#edf2f7');
  disposables.push(bazaarSign1, bazaarSign2, bazaarSign3, awning1, awning2, awning3);

  group.add(
    buildBazaarShop(-48.5, -5.8, 0.08, bazaarSign1, awning1, tinGreenMat, tinRustMat, woodMat, concreteMat, sackMat, [
      0xd97706, 0x16a34a, 0xdc2626, 0x2563eb, 0xfbbf24,
    ])
  );
  colliders.push({ type: 'box', cx: -48.5, cz: -5.8, hx: 2.5, hz: 2.0 });

  group.add(
    buildBazaarShop(-54.8, -5.6, -0.05, bazaarSign2, awning2, concreteMat, tinSilverMat, woodMat, concreteMat, sackMat, [
      0x15803d, 0xbe123c, 0xf59e0b, 0x0284c7, 0x7c2d12,
    ])
  );
  colliders.push({ type: 'box', cx: -54.8, cz: -5.6, hx: 2.5, hz: 2.0 });

  group.add(
    buildBazaarShop(-51.6, 7.2, Math.PI, bazaarSign3, awning3, tinBlueMat, tinRustMat, woodMat, concreteMat, sackMat, [
      0x475569, 0x0f766e, 0xd97706, 0x334155,
    ])
  );
  colliders.push({ type: 'box', cx: -51.6, cz: 7.2, hx: 2.5, hz: 2.0 });

  // Concrete Electric Poles & Overhead Sagging Wires along main western road to Bazaar
  const poleCoords: [number, number, boolean][] = [
    [-25.5, -3.2, true],
    [-38.5, -3.5, true],
    [-46.2, -2.5, false],
    [-57.5, -2.5, true],
    [25.5, -3.2, true],
    [39.5, -4.2, true],
  ];
  const wireRows: THREE.Vector3[][] = [];
  const lampLights: THREE.PointLight[] = [];
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x1e2124 });
  for (let i = 0; i < poleCoords.length; i++) {
    const [px, pz, lamp] = poleCoords[i];
    const pole = buildElectricPole(px, pz, concreteMat, steelMat, lampBulbMat, lamp);
    group.add(pole.group);
    colliders.push({ type: 'circle', cx: px, cz: pz, r: 0.25 });
    wireRows.push(pole.wirePoints);
    if (i > 0 && i !== 4) {
      const prev = wireRows[i - 1];
      const curr = wireRows[i];
      for (let w = 0; w < 3; w++) {
        const p0 = prev[w];
        const p2 = curr[w];
        const mid = p0.clone().lerp(p2, 0.5);
        mid.y -= 0.72;
        const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
        const wireGeo = new THREE.TubeGeometry(curve, 12, 0.014, 4, false);
        group.add(new THREE.Mesh(wireGeo, wireMat));
      }
    }
  }

  // 6. Bobbing Wooden Boats (ডিঙি নৌকা)
  const boats: ExpansionHandle['boats'] = [];
  const boatCoords: [number, number, number][] = [
    [beelChannelCenterX(-26) - 1.2, -26, 0.2],
    [beelChannelCenterX(-66) + 1.1, -66, -0.25],
    [beelChannelCenterX(24) + 1.4, 24, -0.35],
    [beelChannelCenterX(54) - 0.5, 54, 0.12],
    [beelChannelCenterX(88) + 0.8, 88, 0.28],
    [EAST_POND.cx + 1.8, EAST_POND.cz - 0.5, 1.0],
  ];
  boatCoords.forEach(([bx, bz, rot], idx) => {
    const boat = buildDingiBoat(woodMat, darkWoodMat, bambooMat);
    boat.position.set(bx, WATER_Y + 0.06, bz);
    boat.rotation.y = rot;
    group.add(boat);
    boats.push({ mesh: boat, baseY: WATER_Y + 0.06, phase: idx * 1.7, baseRotZ: 0 });
  });

  // 7. Expanded Vegetation: Mango Trees, Coconut Palms, Banana Plants, Bamboo Clumps
  const mangoSpots: [number, number, number][] = [
    [-29, -15, 1.15], [-31, 14, 1.05], [-43, 18, 1.1], [-44, -18, 1.0],
    [26, -15, 1.15], [29, 18, 1.1], [38, -28, 1.2], [58, 2, 1.05],
    [62, -22, 1.25], [24, 30, 1.05], [-26, 28, 1.15], [-24, -31, 1.12],
    [-64, 4, 1.18], [-64, -14, 1.08], [66, 22, 1.15], [30, 48, 1.2],
    [-34, 46, 1.18], [-32, -48, 1.15], [32, -46, 1.12], [60, 42, 1.1],
    [54, -46, 1.15],
    // Outer neighborhood groves
    [-24, -64, 1.2], [38, -68, 1.18], [-25, 68, 1.2], [36, 66, 1.16],
    [-84, 24, 1.22], [-86, 10, 1.1], [82, 12, 1.15], [82, -28, 1.2],
    [102, -4, 1.18], [-104, -6, 1.15], [-52, -78, 1.22], [54, 78, 1.15],
  ];
  for (const [mx, mz, sc] of mangoSpots) {
    if (terrainHeight(mx, mz) < WATER_Y + 0.25) continue;
    if (isOnAnyRoad(mx, mz) || isNearHouse(mx, mz, 5.8)) continue;
    group.add(buildMangoTreeProto(mx, mz, sc, trunkMat, rand() > 0.5 ? mangoLeafMat : mangoLeafAltMat, rand));
    colliders.push({ type: 'circle', cx: mx, cz: mz, r: 0.5 });
  }

  const palmSpots: [number, number, number, number][] = [
    [-27, 8, 8.8, 1.4], [-39, -11, 9.4, 1.6], [-42, 11, 8.4, 1.2],
    [24, -22, 9.2, 1.5], [26, 11, 8.6, 1.4], [40, 6, 9.0, 1.3],
    [41, 24, 8.5, 1.6], [59, 12, 9.5, 1.5], [58, 23, 8.7, 1.3],
    [-3, -29, 9.1, 1.5], [-4, 28, 8.8, 1.3], [22, 24, 8.5, 1.6],
    [23, -44, 9.2, 1.4], [-18, 42, 9.0, 1.5], [-16, -42, 8.6, 1.3],
    [68, -6, 9.2, 1.6], [-68, 16, 9.0, 1.4],
  ];
  for (const [px, pz, ph, lean] of palmSpots) {
    if (terrainHeight(px, pz) < WATER_Y + 0.2) continue;
    if (isOnAnyRoad(px, pz) || isNearHouse(px, pz, 5.4)) continue;
    group.add(buildCoconutPalm(px, pz, ph, lean, rand() * Math.PI * 2, palmTrunkMat, palmLeafMat));
    colliders.push({ type: 'circle', cx: px, cz: pz, r: 0.35 });
  }

  const bananaSpots: [number, number][] = [
    [42, -14], [52, -10], [54, -21], [37, -18],
    [-44, -6], [-58, 8], [-27, -6], [28, -6], [39, 12],
  ];
  for (const [bx, bz] of bananaSpots) {
    if (terrainHeight(bx, bz) < WATER_Y + 0.2) continue;
    if (isNearHouse(bx, bz, 5.2)) continue;
    group.add(buildBananaPlant(bx, bz, 0.95 + rand() * 0.2, bananaLeafMat, rand() * 6));
  }

  const bambooSpots: [number, number][] = [
    [-38, -27], [38, -24], [61, -3], [-60, -20], [32, 33], [-32, 32],
  ];
  for (const [bx, bz] of bambooSpots) {
    if (terrainHeight(bx, bz) < WATER_Y + 0.25) continue;
    if (isNearHouse(bx, bz, 6.2)) continue;
    group.add(buildBambooClump(bx, bz, 8, bambooMat, reedLeafMat, rand));
    colliders.push({ type: 'circle', cx: bx, cz: bz, r: 1.0 });
  }

  // 8. Instanced Paddy Rice Tufts, Yellow Mustard Flowers & Vegetable Bamboo Trellises (মাচা)
  const grassBladeGeo = new THREE.ConeGeometry(0.12, 0.72, 4);
  grassBladeGeo.translate(0, 0.36, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
  const grassPositions: { x: number; y: number; z: number; s: number; col: number }[] = [];
  for (let i = 0; i < 640; i++) {
    const gx = (rand() - 0.5) * 238;
    const gz = (rand() - 0.5) * 224;
    if (Math.abs(gx) < CORE_HALF_W + 0.5 && Math.abs(gz) < CORE_HALF_D + 0.5) continue;
    if (isOnAnyRoad(gx, gz) || isNearHouse(gx, gz, 4.8)) continue;
    const h = terrainHeight(gx, gz);
    if (h < WATER_Y + 0.08) continue;
    const crop = isInsidePaddyField(gx, gz);
    if (crop === 'flooded') continue;
    if (crop === 'mustard') {
      grassPositions.push({ x: gx, y: h, z: gz, s: 1.05 + rand() * 0.45, col: 0xf4cc28 });
    } else if (crop === 'golden') {
      grassPositions.push({ x: gx, y: h, z: gz, s: 0.9 + rand() * 0.4, col: 0xd4b648 });
    } else if (crop === 'green') {
      grassPositions.push({ x: gx, y: h, z: gz, s: 0.8 + rand() * 0.4, col: 0x5ea832 });
    } else if (crop === 'vegetable') {
      grassPositions.push({ x: gx, y: h, z: gz, s: 0.65 + rand() * 0.3, col: 0x3b8c2a });
    } else if (rand() < 0.16) {
      grassPositions.push({ x: gx, y: h, z: gz, s: 0.65 + rand() * 0.55, col: 0x4b7d2d });
    }
  }
  const grassInst = new THREE.InstancedMesh(grassBladeGeo, grassMat, grassPositions.length);
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();
  grassPositions.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    dummy.scale.set(p.s, p.s * (0.85 + rand() * 0.4), p.s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(idx, dummy.matrix);
    grassInst.setColorAt(idx, tmpCol.setHex(p.col));
  });
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  group.add(grassInst);

  // Bamboo Vegetable Trellises (লাউ/কুমড়ার মাচা) in vegetable plots
  const machaCoords: [number, number][] = [
    [52, 42], [60, 48], [92, -14], [102, 8], [-54, 70], [-60, 82],
  ];
  const vineMat = new THREE.MeshStandardMaterial({ color: 0x3e7f28, roughness: 0.85 });
  disposables.push(vineMat);
  for (const [mx, mz] of machaCoords) {
    const my = terrainHeight(mx, mz);
    if (my < WATER_Y + 0.18 || isNearHouse(mx, mz, 5.5)) continue;
    const mg = new THREE.Group();
    mg.position.set(mx, my, mz);
    for (const px of [-2.2, 2.2]) {
      for (const pz of [-1.4, 1.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 1.55, 6), bambooMat);
        post.position.set(px, 0.72, pz);
        mg.add(post);
      }
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.18, 3.2), vineMat);
    canopy.position.set(0, 1.52, 0);
    canopy.castShadow = true;
    mg.add(canopy);
    group.add(mg);
  }

  // Water Lilies (শাপলা) along extended North & South beel and East Pond
  const lilyPadGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.03, 9);
  const lilyPadMat = new THREE.MeshStandardMaterial({ color: 0x38782d, roughness: 0.55 });
  const lilyFlowerGeo = new THREE.DodecahedronGeometry(0.11, 0);
  const lilyPads: { x: number; z: number; s: number; hasFlower: boolean }[] = [];
  for (let i = 0; i < 65; i++) {
    const lz = (rand() > 0.5 ? 1 : -1) * (22 + rand() * 58);
    if (Math.abs(lz - NORTH_BRIDGE.cz) < 3.0 || Math.abs(lz - SOUTH_BRIDGE.cz) < 3.0) continue;
    const lx = beelChannelCenterX(lz) + (rand() - 0.5) * 1.15 * beelHalfWidth(lz);
    if (terrainHeight(lx, lz) > WATER_Y - 0.16) continue;
    lilyPads.push({ x: lx, z: lz, s: 0.7 + rand() * 0.65, hasFlower: i % 3 === 0 });
  }
  for (let i = 0; i < 16; i++) {
    const ang = rand() * Math.PI * 2;
    const rr = rand() * 0.72;
    const lx = EAST_POND.cx + Math.cos(ang) * EAST_POND.rx * rr;
    const lz = EAST_POND.cz + Math.sin(ang) * EAST_POND.rz * rr;
    if (terrainHeight(lx, lz) > WATER_Y - 0.15) continue;
    lilyPads.push({ x: lx, z: lz, s: 0.65 + rand() * 0.5, hasFlower: i % 2 === 0 });
  }
  const padInst = new THREE.InstancedMesh(lilyPadGeo, lilyPadMat, lilyPads.length);
  const flowerList = lilyPads.filter((p) => p.hasFlower);
  const flowerInst = new THREE.InstancedMesh(lilyFlowerGeo, lilyPinkMat, flowerList.length);
  lilyPads.forEach((p, idx) => {
    dummy.position.set(p.x, WATER_Y + 0.025, p.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(p.s, 1, p.s);
    dummy.updateMatrix();
    padInst.setMatrixAt(idx, dummy.matrix);
  });
  flowerList.forEach((p, idx) => {
    dummy.position.set(p.x + 0.06, WATER_Y + 0.09, p.z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(1, 0.85, 1);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(idx, dummy.matrix);
  });
  padInst.instanceMatrix.needsUpdate = true;
  padInst.computeBoundingSphere();
  flowerInst.instanceMatrix.needsUpdate = true;
  flowerInst.computeBoundingSphere();
  group.add(padInst, flowerInst);

  // 9. Distant Natural Perimeter Tree Ring (prevents void/box edges)
  const ringTrunkGeo = new THREE.CylinderGeometry(0.42, 0.62, 5.2, 6);
  const ringCrownGeo = new THREE.DodecahedronGeometry(4.4, 1);
  const ringCount = 120;
  const ringTrunkInst = new THREE.InstancedMesh(ringTrunkGeo, trunkMat, ringCount);
  const ringCrownInst = new THREE.InstancedMesh(ringCrownGeo, mangoLeafMat, ringCount);
  let placed = 0;
  for (let i = 0; i < ringCount * 2 && placed < ringCount; i++) {
    const ang = (i / (ringCount * 1.15)) * Math.PI * 2 + (rand() - 0.5) * 0.1;
    const rad = 140 + rand() * 28;
    const rx = Math.cos(ang) * rad;
    const rz = Math.sin(ang) * rad;
    const ry = terrainHeight(rx, rz);
    if (ry < WATER_Y + 0.15) continue;
    const sc = 0.85 + rand() * 0.55;
    dummy.position.set(rx, ry + 2.4 * sc, rz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    ringTrunkInst.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(rx, ry + 6.4 * sc, rz);
    dummy.scale.set(sc * 1.15, sc * 0.85, sc * 1.15);
    dummy.updateMatrix();
    ringCrownInst.setMatrixAt(placed, dummy.matrix);
    ringCrownInst.setColorAt(placed, tmpCol.setHSL(0.28 + (rand() - 0.5) * 0.04, 0.42, 0.28 + rand() * 0.08));
    placed++;
  }
  ringTrunkInst.count = placed;
  ringCrownInst.count = placed;
  ringTrunkInst.instanceMatrix.needsUpdate = true;
  ringCrownInst.instanceMatrix.needsUpdate = true;
  if (ringCrownInst.instanceColor) ringCrownInst.instanceColor.needsUpdate = true;
  ringTrunkInst.computeBoundingSphere();
  ringCrownInst.computeBoundingSphere();
  group.add(ringTrunkInst, ringCrownInst);

  // 10. Expanded Drifting Sky Clouds
  const clouds: ExpansionHandle['clouds'] = [];
  const cloudSpots: [number, number, number, number][] = [
    [-58, 28, -42, 2.2], [-22, 31, -66, 2.4], [28, 29, -56, 2.1], [62, 32, -28, 2.3],
    [54, 29, 34, 2.0], [18, 33, 62, 2.5], [-40, 30, 52, 2.2], [-68, 27, 14, 1.9],
    [-4, 35, 34, 1.8], [38, 32, -2, 1.9],
  ];
  cloudSpots.forEach(([cx, cy, cz, sc], idx) => {
    const c = buildCloud(sc, cloudWhiteMat, cloudShadeMat);
    c.position.set(cx, cy, cz);
    c.rotation.y = idx * 0.7;
    group.add(c);
    clouds.push({ mesh: c, speed: 0.45 + rand() * 0.55, baseX: cx });
  });

  // Update loop for drifting clouds, rippling water, gently bobbing boats & evening street lamps
  const update = (time: number, dt: number, isNightish: boolean, playerX = 0, playerZ = 0) => {
    waterTexture.offset.x = (time * 0.018) % 1;
    waterTexture.offset.y = (time * 0.012) % 1;
    waterMesh.position.y = WATER_Y + Math.sin(time * 1.1) * 0.018;

    for (const b of boats) {
      b.mesh.position.y = b.baseY + Math.sin(time * 1.25 + b.phase) * 0.04;
      b.mesh.rotation.z = Math.sin(time * 0.9 + b.phase) * 0.032;
      b.mesh.rotation.x = Math.cos(time * 0.7 + b.phase) * 0.018;
    }

    for (const cl of clouds) {
      cl.mesh.position.x += cl.speed * dt;
      if (cl.mesh.position.x > WORLD_HALF + 20) {
        cl.mesh.position.x = -WORLD_HALF - 20;
      }
    }

    const targetIntensity = isNightish ? 2.4 : 0.15;
    lampBulbMat.emissiveIntensity += (targetIntensity - lampBulbMat.emissiveIntensity) * Math.min(1, dt * 3);
    const targetLight = isNightish ? 18 : 0;
    for (const l of lampLights) {
      l.intensity += (targetLight - l.intensity) * Math.min(1, dt * 3);
    }

    // Smoothly animate interactive house doors & enable/disable doorway collision!
    for (const d of builtHouses.doors) {
      const target = d.isOpen ? 1 : 0;
      d.progress = THREE.MathUtils.damp(d.progress, target, 6.2, dt);
      d.hinge.rotation.y = d.progress * d.openAngle;
      d.collider.disabled = d.progress > 0.55;
    }

    // Gently spin interior ceiling fans
    for (const fan of builtHouses.fans) {
      fan.rotation.y += dt * 4.2;
    }

    const targetInt = isNightish ? 2.1 : 0.7;
    interiorBulbMat.emissiveIntensity += (targetInt - interiorBulbMat.emissiveIntensity) * Math.min(1, dt * 3);

    // Animate villager NPCs (walking, farming, waving when player approaches)
    builtNpcs.update(time, dt, playerX, playerZ, builtHouses.floorZones);
  };

  const dispose = () => {
    builtNpcs.dispose();
    for (const d of disposables) d.dispose();
  };

  return {
    group,
    waterTexture,
    waterMesh,
    boats,
    clouds,
    lampLights,
    lampBulbs: [lampBulbMat],
    doors: builtHouses.doors,
    floorZones: builtHouses.floorZones,
    houseMarkers: builtHouses.markers,
    npcs: builtNpcs.npcs,
    colliders,
    update,
    dispose,
  };
}
