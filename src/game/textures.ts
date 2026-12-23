import * as THREE from 'three';
import {
  WORLD_HALF,
  WATER_Y,
  terrainHeight,
  roadCenterZ,
  westCrossRoadX,
  eastCrossRoadX,
  NORTH_BRIDGE,
  SOUTH_BRIDGE,
  EAST_POND,
  beelChannelCenterX,
  beelHalfWidth,
  isInsidePaddyField,
  smoothstep,
} from './terrain';

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    v += valueNoise(x * freq, y * freq) * amp;
    freq *= 2.02;
    amp *= 0.5;
  }
  return v;
}

export function createExpandedGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let py = 0; py < size; py++) {
    const v = py / (size - 1);
    const z = (v - 0.5) * WORLD_HALF * 2;
    for (let px = 0; px < size; px++) {
      const u = px / (size - 1);
      const x = (u - 0.5) * WORLD_HALF * 2;

      const h = terrainHeight(x, z);
      const n1 = fbm(x * 0.08 + 10, z * 0.08 + 10);
      const n2 = fbm(x * 0.25 + 42, z * 0.25 + 42);

      // Base grass matching GLB grass palette (#446c2c -> #688a38)
      let r = 68 + (104 - 68) * n1;
      let g = 108 + (138 - 108) * n1;
      let b = 44 + (56 - 44) * n1;

      // Subtle micro meadow texture
      const micro = (n2 - 0.5) * 18;
      r += micro * 0.6;
      g += micro * 0.85;
      b += micro * 0.4;

      // Paddy fields tint
      const paddy = isInsidePaddyField(x, z);
      if (paddy) {
        const localX = ((x + 128) % 12 + 12) % 12;
        const localZ = ((z + 128) % 12 + 12) % 12;
        const isBund = localX < 0.48 || localX > 11.52 || localZ < 0.48 || localZ > 11.52;
        if (isBund) {
          r = 128 + n2 * 22;
          g = 112 + n2 * 18;
          b = 70 + n2 * 12;
        } else if (paddy === 'green') {
          const stripe = 0.5 + 0.5 * Math.sin(z * 3.8 + n2 * 1.4);
          r = 66 + stripe * 28 + n1 * 12;
          g = 132 + stripe * 26 + n1 * 18;
          b = 34 + stripe * 10;
        } else if (paddy === 'golden') {
          const stripe = 0.5 + 0.5 * Math.sin(x * 3.2 + n2 * 1.8);
          r = 166 + stripe * 34 + n1 * 12;
          g = 148 + stripe * 24 + n1 * 10;
          b = 52 + stripe * 12;
        } else if (paddy === 'mustard') {
          // Bright yellow blooming mustard field (সরিষা ক্ষেত)
          const cluster = 0.5 + 0.5 * Math.sin(x * 2.6 + z * 2.1 + n2 * 2.4);
          r = 212 + cluster * 32;
          g = 182 + cluster * 28;
          b = 28 + cluster * 18;
        } else if (paddy === 'vegetable') {
          // Neat furrowed dark soil ridges with bright green leafy vegetable rows (সবজি ক্ষেত)
          const ridge = 0.5 + 0.5 * Math.sin(z * 4.5);
          if (ridge > 0.48) {
            r = 56 + n2 * 22;
            g = 118 + n2 * 28;
            b = 34 + n2 * 12;
          } else {
            r = 92 + n2 * 18;
            g = 72 + n2 * 14;
            b = 46 + n2 * 10;
          }
        } else {
          // Flooded mirror paddy
          r = 66 + n2 * 18;
          g = 104 + n2 * 16;
          b = 98 + n2 * 22;
        }
      }

      // Bazaar dusty plaza (-52, 0)
      const bzD = Math.hypot((x + 52) / 14.5, z / 11.0);
      const bzT = smoothstep(1.05, 0.55, bzD + (n2 - 0.5) * 0.14);
      if (bzT > 0) {
        const br = 158 + (n2 - 0.5) * 28;
        const bg = 132 + (n2 - 0.5) * 24;
        const bb = 96 + (n2 - 0.5) * 18;
        r = r * (1 - bzT) + br * bzT;
        g = g * (1 - bzT) + bg * bzT;
        b = b * (1 - bzT) + bb * bzT;
      }

      // East Para courtyard (48, -14)
      const epD = Math.hypot((x - 48) / 11.5, (z + 14) / 9.2);
      const epT = smoothstep(1.0, 0.52, epD + (n2 - 0.5) * 0.18);
      if (epT > 0) {
        const er = 156 + (n2 - 0.5) * 22;
        const eg = 128 + (n2 - 0.5) * 18;
        const eb = 88 + (n2 - 0.5) * 14;
        r = r * (1 - epT) + er * epT;
        g = g * (1 - epT) + eg * epT;
        b = b * (1 - epT) + eb * epT;
      }

      // Dirt roads (কাঁচা রাস্তা)
      const onLand = smoothstep(WATER_Y - 0.08, WATER_Y + 0.24, h);
      const dMain = Math.abs(z - roadCenterZ(x));
      let roadT = smoothstep(1.75, 0.92, dMain + (n2 - 0.5) * 0.22) * onLand;
      let rutDist = dMain;

      if (Math.abs(x) > 22 || Math.abs(z) > 19) {
        if (x > -40 && x < 38) {
          const dn = Math.abs(z - NORTH_BRIDGE.cz);
          const tn = smoothstep(1.7, 0.85, dn + (n2 - 0.5) * 0.2) * onLand;
          if (tn > roadT) {
            roadT = tn;
            rutDist = dn;
          }
          const ds = Math.abs(z - SOUTH_BRIDGE.cz);
          const ts = smoothstep(1.7, 0.85, ds + (n2 - 0.5) * 0.2) * onLand;
          if (ts > roadT) {
            roadT = ts;
            rutDist = ds;
          }
        }
        if (Math.abs(z) < 92) {
          const dw = Math.abs(x - westCrossRoadX(z));
          const tw = smoothstep(1.7, 0.85, dw + (n2 - 0.5) * 0.2) * onLand;
          if (tw > roadT) {
            roadT = tw;
            rutDist = dw;
          }
          const de = Math.abs(x - eastCrossRoadX(z));
          const te = smoothstep(1.7, 0.85, de + (n2 - 0.5) * 0.2) * onLand;
          if (te > roadT) {
            roadT = te;
            rutDist = de;
          }
        }
      }

      if (roadT > 0.001) {
        const rut = Math.exp(-Math.pow((rutDist - 0.52) / 0.22, 2));
        const rr = (154 * (0.84 + 0.28 * n2)) * (1 - 0.14 * rut);
        const rg = (126 * (0.84 + 0.28 * n2)) * (1 - 0.14 * rut);
        const rb = (86 * (0.84 + 0.28 * n2)) * (1 - 0.14 * rut);
        r = r * (1 - roadT) + rr * roadT;
        g = g * (1 - roadT) + rg * roadT;
        b = b * (1 - roadT) + rb * roadT;
      }

      // Damp muddy shoreline near beel & pond
      const bankT = Math.max(0, 1 - Math.abs(h - (WATER_Y + 0.16)) / 0.44);
      const isNearWater =
        Math.abs(x - beelChannelCenterX(z)) < beelHalfWidth(z) + 4.5 ||
        Math.hypot((x - EAST_POND.cx) / (EAST_POND.rx + 2.5), (z - EAST_POND.cz) / (EAST_POND.rz + 2.5)) < 1.2;
      if (isNearWater && bankT > 0) {
        const mr = 108 * (0.85 + 0.28 * n2);
        const mg = 92 * (0.85 + 0.28 * n2);
        const mb = 64 * (0.85 + 0.28 * n2);
        const k = 0.82 * bankT;
        r = r * (1 - k) + mr * k;
        g = g * (1 - k) + mg * k;
        b = b * (1 - k) + mb * k;
      }

      // Deep submerged bed
      const bedT = smoothstep(WATER_Y - 0.04, WATER_Y - 0.65, h);
      if (bedT > 0) {
        r = r * (1 - bedT) + 44 * bedT;
        g = g * (1 - bedT) + 60 * bedT;
        b = b * (1 - bedT) + 48 * bedT;
      }

      const idx = (py * size + px) * 4;
      data[idx] = Math.max(0, Math.min(255, r));
      data[idx + 1] = Math.max(0, Math.min(255, g));
      data[idx + 2] = Math.max(0, Math.min(255, b));
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createCorrugatedTinTexture(
  baseHex: string,
  rustHex: string,
  rustAmount = 0.25,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const base = new THREE.Color(baseHex);
  const rust = new THREE.Color(rustHex);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const wave = 0.5 + 0.5 * Math.sin((x / size) * Math.PI * 2 * 14);
      const shade = 0.72 + 0.34 * wave;
      const n = fbm(x * 0.035 + 3, y * 0.035 + 9);
      const rm = Math.max(0, Math.min(1, (n - (1 - rustAmount - 0.18)) * 3.0)) * (0.65 + 0.35 * (y / size));
      const r = (base.r * (1 - rm) + rust.r * rm) * shade * 255;
      const g = (base.g * (1 - rm) + rust.g * rm) * shade * 255;
      const b = (base.b * (1 - rm) + rust.b * rm) * shade * 255;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, r);
      img.data[idx + 1] = Math.min(255, g);
      img.data[idx + 2] = Math.min(255, b);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWaterTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const a = Math.sin((x / size) * Math.PI * 2 * 4 + Math.cos((y / size) * Math.PI * 2 * 3) * 1.4);
      const b = Math.cos((y / size) * Math.PI * 2 * 5 + Math.sin((x / size) * Math.PI * 2 * 2) * 1.2);
      const t = 0.5 + 0.25 * a + 0.25 * b;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(36 + t * 44);
      img.data[idx + 1] = Math.round(92 + t * 62);
      img.data[idx + 2] = Math.round(108 + t * 68);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 24);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createThatchTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b99652';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 650; i++) {
    const x = hash2(i, 1.3) * size;
    const y = hash2(i, 5.7) * size;
    const len = 14 + hash2(i, 9.1) * 28;
    const shade = 145 + Math.floor(hash2(i, 2.9) * 65);
    ctx.strokeStyle = `rgb(${shade}, ${Math.round(shade * 0.8)}, ${Math.round(shade * 0.42)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (hash2(i, 7.2) - 0.5) * 6, y + len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createAwningTexture(colorA: string, colorB: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const stripes = 8;
  const w = c.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * w, 0, w, c.height);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createShopSignTexture(titleBn: string, subtitleEn: string, bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, c.width - 20, c.height - 20);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 54px "Hind Siliguri", sans-serif';
  ctx.fillText(titleBn, c.width / 2, 66);
  ctx.font = '600 26px "DM Sans", sans-serif';
  ctx.fillText(subtitleEn, c.width / 2, 120);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMudWallTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x * 0.04 + 2, y * 0.04 + 7);
      const damp = 1 - 0.22 * Math.max(0, y / size - 0.65) / 0.35;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((168 + (n - 0.5) * 44) * damp);
      img.data[idx + 1] = Math.round((128 + (n - 0.5) * 34) * damp);
      img.data[idx + 2] = Math.round((86 + (n - 0.5) * 24) * damp);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBrickTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#a29682';
  ctx.fillRect(0, 0, size, size);
  const rows = 12;
  const cols = 6;
  const bh = size / rows;
  const bw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 1 ? bw * 0.5 : 0;
    for (let col = -1; col <= cols; col++) {
      const v = hash2(col + r * 3, r + 1.7);
      const cr = Math.round(148 + v * 46);
      const cg = Math.round(70 + v * 28);
      const cb = Math.round(48 + v * 18);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(col * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
