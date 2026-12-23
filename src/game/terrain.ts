// Exact terrain & geometry math matching bangladeshi_village_map.glb
// Core GLB spans X: [-24, +24], Z: [-21, +21] with WATER_Y = -0.52.
// Expanded world spans X: [-128, +128], Z: [-128, +128] (playable radius ~90 m).

export const CORE_MAP_W = 48.0;
export const CORE_MAP_D = 42.0;
export const CORE_HALF_W = CORE_MAP_W * 0.5; // 24
export const CORE_HALF_D = CORE_MAP_D * 0.5; // 21

export const WORLD_HALF = 184.0;
export const PLAYABLE_LIMIT = 136.0;
export const WATER_Y = -0.52;

// Main concrete bridge (inside GLB)
export const MAIN_BRIDGE = {
  x0: 4.6,
  x1: 13.8,
  cz: 0.5,
  halfW: 1.4,
};

// Northern wooden/bamboo bridge (expansion)
export const NORTH_BRIDGE = {
  x0: 3.4,
  x1: 19.2,
  cz: -36.0,
  halfW: 1.55,
};

// Southern brick/concrete culvert bridge (expansion)
export const SOUTH_BRIDGE = {
  x0: 1.2,
  x1: 17.6,
  cz: 38.0,
  halfW: 1.6,
};

// East neighborhood pond (পুকুর)
export const EAST_POND = {
  cx: 50.0,
  cz: 16.0,
  rx: 10.5,
  rz: 8.2,
};

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function beelChannelCenterX(z: number): number {
  // Exact match to build_village_glb_v3.py for z in [-21, 21], smoothly meandering beyond
  const core = 9.2 + 2.2 * Math.sin(z * 0.14 + 0.4) - 0.8 * Math.cos(z * 0.08);
  const farBlend = smoothstep(20, 48, Math.abs(z));
  const farWave = 4.2 * Math.sin(z * 0.045) * farBlend;
  return core + farWave;
}

export function beelHalfWidth(z: number): number {
  const bridgePinch = Math.exp(-Math.pow((z - 0.5) / 5.2, 2));
  const base = 7.4 - 4.0 * bridgePinch;
  const widenSouth = 2.8 * (1.0 / (1.0 + Math.exp(-(z - 7.0) * 0.45)));
  const widenNorth = 1.8 * (1.0 / (1.0 + Math.exp((z + 8.5) * 0.45)));
  // Gently narrow slightly at north & south bridge crossings
  const nPinch = 2.4 * Math.exp(-Math.pow((z - NORTH_BRIDGE.cz) / 8.0, 2));
  const sPinch = 2.8 * Math.exp(-Math.pow((z - SOUTH_BRIDGE.cz) / 8.0, 2));
  const farWidth = 1.8 * smoothstep(42, 85, Math.abs(z));
  return Math.max(3.8, base + widenSouth + widenNorth - nPinch - sPinch + farWidth);
}

export function roadCenterZ(x: number): number {
  return (
    0.5 +
    1.3 *
      Math.sin((x - 9.0) * 0.11) *
      clamp(Math.abs(x - 9.0) / 8.0, 0.0, 1.0)
  );
}

export function westCrossRoadX(z: number): number {
  return -36.0 + 2.2 * Math.sin(z * 0.055);
}

export function eastCrossRoadX(z: number): number {
  return 34.0 - 2.0 * Math.sin(z * 0.05);
}

export function terrainHeight(x: number, z: number): number {
  let h =
    0.08 * Math.sin(x * 0.15) * Math.cos(z * 0.17) +
    0.05 * Math.sin((x + z) * 0.22);

  // Raised homestead courtyard mound (উঠান) around (-9.2, -7.2)
  const dxC = (x + 9.2) / 10.5;
  const dzC = (z + 7.2) / 8.5;
  const dCourt = Math.sqrt(dxC * dxC + dzC * dzC);
  h += 0.2 * clamp(1.0 - (dCourt - 0.62) / 0.55, 0.0, 1.0);

  // Slightly flatten east-west dirt road
  const rz = roadCenterZ(x);
  const dRoad = Math.abs(z - rz);
  const roadMask = clamp(1.0 - (dRoad - 0.95) / 0.8, 0.0, 1.0);

  // Beel depression
  const cx = beelChannelCenterX(z);
  const hw = beelHalfWidth(z);
  const distBeel = Math.abs(x - cx) / hw;
  const beelT = clamp(1.0 - (distBeel - 0.56) / 0.56, 0.0, 1.0);
  const beelSmooth = beelT * beelT * (3.0 - 2.0 * beelT);
  h = h - 1.72 * beelSmooth;

  const dryMask = clamp((distBeel - 0.95) / 0.35, 0.0, 1.0);
  h = h * (1.0 - 0.22 * roadMask * dryMask) + 0.04 * roadMask * dryMask;

  // Expansion-only subtle features (smoothly blended outside core so GLB seam is EXACT)
  const outsideCore = Math.max(
    smoothstep(CORE_HALF_W - 0.2, CORE_HALF_W + 4.0, Math.abs(x)),
    smoothstep(CORE_HALF_D - 0.2, CORE_HALF_D + 4.0, Math.abs(z))
  );

  if (outsideCore > 0.001) {
    // Flatten north & south cross roads slightly outside core
    const dNorth = Math.abs(z - NORTH_BRIDGE.cz);
    const dSouth = Math.abs(z - SOUTH_BRIDGE.cz);
    const dWestX = Math.abs(x - westCrossRoadX(z));
    const dEastX = Math.abs(x - eastCrossRoadX(z));
    const loopMask = Math.max(
      clamp(1.0 - (dNorth - 1.4) / 1.4, 0, 1) * (x > -42 && x < 42 ? 1 : 0),
      clamp(1.0 - (dSouth - 1.4) / 1.4, 0, 1) * (x > -42 && x < 42 ? 1 : 0),
      clamp(1.0 - (dWestX - 1.4) / 1.4, 0, 1) * (Math.abs(z) < 42 ? 1 : 0),
      clamp(1.0 - (dEastX - 1.4) / 1.4, 0, 1) * (Math.abs(z) < 42 ? 1 : 0)
    );
    h = h * (1 - 0.45 * loopMask * dryMask * outsideCore) + 0.05 * loopMask * dryMask * outsideCore;

    // Gentle raised bazaar ground mound at (-52, 0)
    const bzDist = Math.hypot((x + 52) / 16, (z - 0) / 13);
    h += 0.14 * smoothstep(1.15, 0.55, bzDist) * outsideCore;

    // Gentle raised East Para mound at (48, -14)
    const epDist = Math.hypot((x - 48) / 14, (z + 14) / 11);
    h += 0.18 * smoothstep(1.15, 0.55, epDist) * outsideCore;

    // East pond depression (পুকুর) at (50, 16)
    const pDist = Math.hypot((x - EAST_POND.cx) / EAST_POND.rx, (z - EAST_POND.cz) / EAST_POND.rz);
    const pT = smoothstep(1.08, 0.58, pDist);
    h -= 1.65 * pT * outsideCore;

    // Subtle soft horizon rise beyond playable limit so landscape feels endless
    const edgeR = Math.hypot(x, z);
    const rim = smoothstep(140, 182, edgeR);
    h += rim * (2.2 + 0.8 * Math.sin(x * 0.05) * Math.cos(z * 0.04)) * dryMask;
  }

  return h;
}

export function bridgeSurfaceY(x: number, z: number): number | null {
  // Main concrete arched bridge
  if (
    x >= MAIN_BRIDGE.x0 - 0.4 &&
    x <= MAIN_BRIDGE.x1 + 0.4 &&
    Math.abs(z - MAIN_BRIDGE.cz) <= MAIN_BRIDGE.halfW + 0.15
  ) {
    const cx = (MAIN_BRIDGE.x0 + MAIN_BRIDGE.x1) * 0.5;
    const len = MAIN_BRIDGE.x1 - MAIN_BRIDGE.x0;
    const t = clamp((x - cx) / (len * 0.5), -1, 1);
    return 0.96 - 0.68 * t * t;
  }

  // North wooden/bamboo bridge
  if (
    x >= NORTH_BRIDGE.x0 - 0.6 &&
    x <= NORTH_BRIDGE.x1 + 0.6 &&
    Math.abs(z - NORTH_BRIDGE.cz) <= NORTH_BRIDGE.halfW + 0.15
  ) {
    const cx = (NORTH_BRIDGE.x0 + NORTH_BRIDGE.x1) * 0.5;
    const len = NORTH_BRIDGE.x1 - NORTH_BRIDGE.x0;
    const t = clamp((x - cx) / (len * 0.5), -1, 1);
    return 0.92 - 0.78 * t * t;
  }

  // South culvert bridge
  if (
    x >= SOUTH_BRIDGE.x0 - 0.6 &&
    x <= SOUTH_BRIDGE.x1 + 0.6 &&
    Math.abs(z - SOUTH_BRIDGE.cz) <= SOUTH_BRIDGE.halfW + 0.15
  ) {
    const cx = (SOUTH_BRIDGE.x0 + SOUTH_BRIDGE.x1) * 0.5;
    const len = SOUTH_BRIDGE.x1 - SOUTH_BRIDGE.x0;
    const t = clamp((x - cx) / (len * 0.5), -1, 1);
    return 0.88 - 0.76 * t * t;
  }

  return null;
}

export function walkableSurfaceY(
  x: number,
  z: number,
  extraFloors?: { minX: number; maxX: number; minZ: number; maxZ: number; floorY: number }[]
): number {
  const br = bridgeSurfaceY(x, z);
  const th = terrainHeight(x, z);
  if (br !== null) return Math.max(br, th);

  // Kolpar concrete platform
  if (x >= -3.5 && x <= -0.5 && z >= -5.5 && z <= -2.9) {
    return th + 0.21;
  }

  // Core GLB Main Tin House plinth (-8.6, -10.8, 8.2x4.4 + veranda)
  if (x >= -12.9 && x <= -4.3 && z >= -13.1 && z <= -6.9) {
    return terrainHeight(-8.6, -10.8) + 0.52;
  }
  // Core GLB Secondary Tin House plinth (-15.8, -4.6, rotated 90deg -> 3.4x4.8 + veranda)
  if (x >= -17.6 && x <= -12.9 && z >= -7.1 && z <= -2.1) {
    return terrainHeight(-15.8, -4.6) + 0.42;
  }
  // Core GLB Dedicated Kitchen plinth (-11.2, 4.9)
  if (x >= -13.5 && x <= -8.9 && z >= 3.2 && z <= 6.6) {
    return terrainHeight(-11.2, 4.9) + 0.30;
  }

  if (extraFloors) {
    for (let i = 0; i < extraFloors.length; i++) {
      const f = extraFloors[i];
      if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
        return Math.max(th, f.floorY);
      }
    }
  }
  return th;
}

export function isOnBridge(x: number, z: number): boolean {
  return bridgeSurfaceY(x, z) !== null;
}

export function isDeepWater(x: number, z: number): boolean {
  if (isOnBridge(x, z)) return false;
  return terrainHeight(x, z) < WATER_Y - 0.14;
}

export type CropFieldType = 'green' | 'golden' | 'flooded' | 'mustard' | 'vegetable';

export function isInsidePaddyField(x: number, z: number): CropFieldType | null {
  // Keep clear of core GLB village
  if (Math.abs(x) < 25.5 && Math.abs(z) < 22.5) return null;
  // Keep clear of main/loop roads
  if (Math.abs(z - roadCenterZ(x)) < 3.0) return null;
  if (Math.abs(z - NORTH_BRIDGE.cz) < 3.0 && Math.abs(x) < 42) return null;
  if (Math.abs(z - SOUTH_BRIDGE.cz) < 3.0 && Math.abs(x) < 42) return null;
  if (Math.abs(x - westCrossRoadX(z)) < 3.0 && Math.abs(z) < 92) return null;
  if (Math.abs(x - eastCrossRoadX(z)) < 3.0 && Math.abs(z) < 92) return null;

  // Keep clear of house footprints & immediate courtyards
  if (Math.hypot(x - 47.5, z + 16.5) < 9 || Math.hypot(x - 56.2, z + 10.5) < 9) return null;
  if (Math.hypot(x + 56.0, z + 18.5) < 8 || Math.hypot(x - 28.5, z - 24.0) < 8) return null;
  if (Math.hypot(x - 34.0, z + 29.0) < 8 || Math.hypot(x + 28.0, z + 21.0) < 8) return null;
  if (Math.hypot(x + 27.5, z - 16.5) < 8 || Math.hypot(x + 76.0, z - 20.0) < 10) return null;
  if (Math.hypot(x - 74.0, z - 16.0) < 9 || Math.hypot(x - 74.0, z + 24.0) < 9) return null;
  if (Math.hypot(x + 18.0, z + 56.0) < 9 || Math.hypot(x - 32.0, z + 60.0) < 9) return null;
  if (Math.hypot(x + 18.0, z - 60.0) < 9 || Math.hypot(x - 30.0, z - 58.0) < 9) return null;
  // Keep clear of East Pond
  if (Math.hypot((x - EAST_POND.cx) / (EAST_POND.rx + 2.5), (z - EAST_POND.cz) / (EAST_POND.rz + 2.5)) < 1) return null;

  // SW paddy & mustard fields (expanded west to -118, south to +96)
  if (x >= -118 && x <= -42 && z >= 12 && z <= 96) {
    const col = Math.floor((x + 118) / 12);
    const row = Math.floor((z - 12) / 12);
    if (x < -82 && z < 48) return (col + row) % 2 === 0 ? 'mustard' : 'golden';
    if (x > -66 && z > 60) return (col + row) % 2 === 0 ? 'vegetable' : 'green';
    const mod = (col + row * 2) % 3;
    return mod === 0 ? 'green' : mod === 1 ? 'golden' : 'flooded';
  }
  // NW paddy & mustard fields (expanded west to -118, north to -96)
  if (x >= -118 && x <= -42 && z >= -96 && z <= -14) {
    const col = Math.floor((x + 118) / 12);
    const row = Math.floor((z + 96) / 12);
    if (z < -56) return (col + row) % 2 === 0 ? 'mustard' : 'green';
    if (x < -80) return (col + row) % 2 === 0 ? 'golden' : 'mustard';
    const mod = (col * 2 + row) % 3;
    return mod === 0 ? 'golden' : mod === 1 ? 'green' : 'flooded';
  }
  // SE paddy & vegetable fields (expanded east to +118, south to +98)
  if (x >= 40 && x <= 118 && z >= 30 && z <= 98) {
    const col = Math.floor((x - 40) / 12);
    const row = Math.floor((z - 30) / 12);
    if (x > 78 && z > 58) return (col + row) % 2 === 0 ? 'mustard' : 'golden';
    if (x < 68 && z < 56) return (col + row) % 2 === 0 ? 'vegetable' : 'green';
    return (col + row) % 2 === 0 ? 'green' : 'golden';
  }
  // NE paddy & mustard fields (expanded east to +118, north to -96)
  if (x >= 40 && x <= 118 && z >= -96 && z <= -32) {
    const col = Math.floor((x - 40) / 12);
    const row = Math.floor((z + 96) / 12);
    if (x > 78) return (col + row) % 2 === 0 ? 'mustard' : 'green';
    return (col + row) % 3 === 0 ? 'flooded' : 'green';
  }
  // Far East vegetable & paddy strip beyond East Pond
  if (x >= 84 && x <= 122 && z >= -26 && z <= 28) {
    const col = Math.floor((x - 84) / 12);
    const row = Math.floor((z + 26) / 12);
    return (col + row) % 2 === 0 ? 'vegetable' : 'golden';
  }
  // South-central west of beel (expanded south to +112)
  if (x >= -34 && x <= -4 && z >= 44 && z <= 112) {
    const col = Math.floor((x + 34) / 12);
    const row = Math.floor((z - 44) / 12);
    if (z > 78) return (col + row) % 2 === 0 ? 'mustard' : 'golden';
    return (col + row) % 2 === 0 ? 'golden' : 'green';
  }
  // North-central west of beel (expanded north to -112)
  if (x >= -34 && x <= -4 && z >= -112 && z <= -44) {
    const col = Math.floor((x + 34) / 12);
    const row = Math.floor((z + 112) / 12);
    if (z < -78) return (col + row) % 2 === 0 ? 'mustard' : 'green';
    return (col + row) % 2 === 0 ? 'green' : 'flooded';
  }
  // South-central east of beel
  if (x >= 36 && x <= 68 && z >= 72 && z <= 112) {
    return (Math.floor((x - 36) / 12) + Math.floor((z - 72) / 12)) % 2 === 0 ? 'golden' : 'mustard';
  }
  return null;
}

export function isOnAnyRoad(x: number, z: number): boolean {
  if (isOnBridge(x, z)) return true;
  if (Math.abs(z - roadCenterZ(x)) < 1.9 && !isDeepWater(x, z)) return true;
  const out = Math.abs(x) > 22 || Math.abs(z) > 19;
  if (out) {
    if (Math.abs(z - NORTH_BRIDGE.cz) < 1.8 && x > -39 && x < 37) return true;
    if (Math.abs(z - SOUTH_BRIDGE.cz) < 1.8 && x > -39 && x < 37) return true;
    if (Math.abs(x - westCrossRoadX(z)) < 1.8 && Math.abs(z) < 92) return true;
    if (Math.abs(x - eastCrossRoadX(z)) < 1.8 && Math.abs(z) < 92) return true;
  }
  return false;
}

// Collision primitives
export interface BoxCollider {
  type: 'box';
  cx: number;
  cz: number;
  hx: number;
  hz: number;
  disabled?: boolean;
}

export interface CircleCollider {
  type: 'circle';
  cx: number;
  cz: number;
  r: number;
  disabled?: boolean;
}

export type Collider = BoxCollider | CircleCollider;

export function createCoreColliders(): Collider[] {
  const cols: Collider[] = [
    // Main Tin House back & side walls (leave front doorway open at x≈-8.6, z≈-8.6 so you can peek/step near veranda)
    { type: 'box', cx: -8.6, cz: -12.9, hx: 4.2, hz: 0.25 },
    { type: 'box', cx: -12.7, cz: -10.8, hx: 0.25, hz: 2.3 },
    { type: 'box', cx: -4.5, cz: -10.8, hx: 0.25, hz: 2.3 },
    // Front wall left & right of doorway (door width ~1.35)
    { type: 'box', cx: -11.0, cz: -8.6, hx: 1.6, hz: 0.22 },
    { type: 'box', cx: -6.2, cz: -8.6, hx: 1.6, hz: 0.22 },

    // Secondary Tin House (-15.8, -4.6), rotated 90 deg (footprint ~ 3.4 x 4.8)
    { type: 'box', cx: -17.5, cz: -4.6, hx: 0.25, hz: 2.5 },
    { type: 'box', cx: -15.8, cz: -7.0, hx: 1.8, hz: 0.25 },
    { type: 'box', cx: -15.8, cz: -2.2, hx: 1.8, hz: 0.25 },

    // Dedicated Kitchen (-11.2, 4.9) back wall & mud stove area
    { type: 'box', cx: -11.2, cz: 3.3, hx: 2.2, hz: 0.25 },
    { type: 'box', cx: -13.2, cz: 4.9, hx: 0.25, hz: 1.5 },
    { type: 'box', cx: -9.2, cz: 4.9, hx: 0.25, hz: 1.5 },

    // Haystack (-17.8, 3.8)
    { type: 'circle', cx: -17.8, cz: 3.8, r: 1.55 },

    // Latrine (-3.1, -13.2)
    { type: 'box', cx: -3.1, cz: -13.2, hx: 0.95, hz: 0.95 },

    // Hand pump post at kolpar (-2.45, -4.35)
    { type: 'circle', cx: -2.45, cz: -4.35, r: 0.35 },

    // Main bridge side railings (keep players safely on bridge deck!)
    { type: 'box', cx: 9.2, cz: 0.5 - 1.42, hx: 4.7, hz: 0.16 },
    { type: 'box', cx: 9.2, cz: 0.5 + 1.42, hx: 4.7, hz: 0.16 },

    // North bridge side railings
    { type: 'box', cx: (NORTH_BRIDGE.x0 + NORTH_BRIDGE.x1) * 0.5, cz: NORTH_BRIDGE.cz - NORTH_BRIDGE.halfW - 0.1, hx: (NORTH_BRIDGE.x1 - NORTH_BRIDGE.x0) * 0.5 + 0.3, hz: 0.18 },
    { type: 'box', cx: (NORTH_BRIDGE.x0 + NORTH_BRIDGE.x1) * 0.5, cz: NORTH_BRIDGE.cz + NORTH_BRIDGE.halfW + 0.1, hx: (NORTH_BRIDGE.x1 - NORTH_BRIDGE.x0) * 0.5 + 0.3, hz: 0.18 },

    // South bridge side railings
    { type: 'box', cx: (SOUTH_BRIDGE.x0 + SOUTH_BRIDGE.x1) * 0.5, cz: SOUTH_BRIDGE.cz - SOUTH_BRIDGE.halfW - 0.1, hx: (SOUTH_BRIDGE.x1 - SOUTH_BRIDGE.x0) * 0.5 + 0.3, hz: 0.18 },
    { type: 'box', cx: (SOUTH_BRIDGE.x0 + SOUTH_BRIDGE.x1) * 0.5, cz: SOUTH_BRIDGE.cz + SOUTH_BRIDGE.halfW + 0.1, hx: (SOUTH_BRIDGE.x1 - SOUTH_BRIDGE.x0) * 0.5 + 0.3, hz: 0.18 },
  ];

  // Core trees & palms from build_village_glb_v3.py
  const coreMango: [number, number][] = [
    [-16.8, -12.6],
    [-11.2, 11.6],
    [1.8, 7.2],
    [17.8, 7.2],
    [18.5, -11.5],
    [-19.2, -0.5],
  ];
  for (const [cx, cz] of coreMango) cols.push({ type: 'circle', cx, cz, r: 0.55 });

  const corePalm: [number, number][] = [
    [-0.3, -10.4],
    [-18.6, -8.8],
    [16.6, -5.2],
    [16.2, 12.2],
    [-4.5, 10.2],
  ];
  for (const [cx, cz] of corePalm) cols.push({ type: 'circle', cx, cz, r: 0.38 });

  const coreBamboo: [number, number][] = [
    [-5.6, -16.2],
    [-14.5, -16.5],
    [19.2, -2.5],
  ];
  for (const [cx, cz] of coreBamboo) cols.push({ type: 'circle', cx, cz, r: 1.0 });

  return cols;
}

export function resolveCollisions(
  pos: { x: number; z: number },
  radius: number,
  colliders: Collider[]
): void {
  // Clamp to natural village boundary inside tree ring
  const dist = Math.hypot(pos.x, pos.z);
  if (dist > PLAYABLE_LIMIT) {
    const s = PLAYABLE_LIMIT / dist;
    pos.x *= s;
    pos.z *= s;
  }

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const col = colliders[i];
      if (col.disabled) continue;
      if (col.type === 'circle') {
        const dx = pos.x - col.cx;
        const dz = pos.z - col.cz;
        const dSq = dx * dx + dz * dz;
        const minD = radius + col.r;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq) || 0.0001;
          const push = minD - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        }
      } else {
        const nearX = clamp(pos.x, col.cx - col.hx, col.cx + col.hx);
        const nearZ = clamp(pos.z, col.cz - col.hz, col.cz + col.hz);
        const dx = pos.x - nearX;
        const dz = pos.z - nearZ;
        const dSq = dx * dx + dz * dz;
        if (dSq < radius * radius) {
          if (dSq > 0.00001) {
            const d = Math.sqrt(dSq);
            const push = radius - d;
            pos.x += (dx / d) * push;
            pos.z += (dz / d) * push;
          } else {
            // Inside box — push out nearest axis
            const ox = col.hx + radius - Math.abs(pos.x - col.cx);
            const oz = col.hz + radius - Math.abs(pos.z - col.cz);
            if (ox < oz) {
              pos.x += pos.x >= col.cx ? ox : -ox;
            } else {
              pos.z += pos.z >= col.cz ? oz : -oz;
            }
          }
        }
      }
    }
  }
}

export interface Landmark {
  id: string;
  label: string;
  bn: string;
  x: number;
  z: number;
  radius: number;
}

export const LANDMARKS: Landmark[] = [
  { id: 'home', label: 'Homestead', bn: 'মূল বাড়ি', x: -8.6, z: -6.5, radius: 11 },
  { id: 'kitchen', label: 'Kitchen', bn: 'রান্নাঘর', x: -11.2, z: 4.9, radius: 6.5 },
  { id: 'kolpar', label: 'Hand Pump', bn: 'কলপাড়', x: -2.0, z: -4.2, radius: 5.5 },
  { id: 'bridge', label: 'Beel Bridge', bn: 'বিলের ব্রিজ', x: 9.2, z: 0.5, radius: 7 },
  { id: 'bazaar', label: 'Village Bazaar', bn: 'গ্রাম্য বাজার', x: -51.5, z: 0.0, radius: 14 },
  { id: 'east_para', label: 'East Para', bn: 'পূর্ব পাড়া', x: 47.0, z: -13.0, radius: 14 },
  { id: 'pond', label: 'Pond Ghat', bn: 'পুকুর ঘাট', x: 42.0, z: 16.0, radius: 10 },
  { id: 'north_bridge', label: 'North Bridge', bn: 'উত্তর সাঁকো', x: 11.3, z: -36.0, radius: 8 },
  { id: 'south_bridge', label: 'South Culvert', bn: 'দক্ষিণ সেতু', x: 9.4, z: 38.0, radius: 8 },
  { id: 'paddy_sw', label: 'Golden Paddy', bn: 'ধান ক্ষেত', x: -58.0, z: 32.0, radius: 18 },
  { id: 'north_para', label: 'North Para', bn: 'উত্তর পাড়া', x: -18.0, z: -56.0, radius: 16 },
  { id: 'south_para', label: 'South Para', bn: 'দক্ষিণ পাড়া', x: -18.0, z: 60.0, radius: 16 },
  { id: 'west_farm', label: 'West Farmstead', bn: 'পশ্চিম খামারবাড়ি', x: -76.0, z: 20.0, radius: 14 },
  { id: 'mustard_west', label: 'Mustard Fields', bn: 'সরিষা ক্ষেত', x: -96.0, z: -68.0, radius: 20 },
  { id: 'east_new_para', label: 'East New Para', bn: 'পূর্ব নতুন পাড়া', x: 74.0, z: 16.0, radius: 16 },
];

export function getZoneInfo(x: number, z: number): { label: string; bn: string; id: string } {
  for (const lm of LANDMARKS) {
    if (Math.hypot(x - lm.x, z - lm.z) < lm.radius) {
      return { id: lm.id, label: lm.label, bn: lm.bn };
    }
  }
  const cx = beelChannelCenterX(z);
  if (Math.abs(x - cx) < beelHalfWidth(z) + 4) {
    return { id: 'beel_bank', label: 'Beel Bank', bn: 'বিলের পাড়' };
  }
  const crop = isInsidePaddyField(x, z);
  if (crop === 'mustard') {
    return { id: 'mustard', label: 'Mustard Field', bn: 'সরিষা ক্ষেত' };
  }
  if (crop === 'vegetable') {
    return { id: 'vegetable', label: 'Vegetable Garden', bn: 'সবজি ক্ষেত' };
  }
  if (crop) {
    return { id: 'paddy', label: 'Paddy Fields', bn: 'ধান ক্ষেত' };
  }
  if (x < -28) return { id: 'west_fields', label: 'West Lane', bn: 'পশ্চিম পাড়া' };
  if (x > 28) return { id: 'east_fields', label: 'East Meadows', bn: 'পূর্ব মাঠ' };
  return { id: 'village_path', label: 'Village Path', bn: 'গ্রামের পথ' };
}
