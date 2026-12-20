import * as THREE from 'three';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ProceduralTextureSet {
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  dungeonMap: THREE.CanvasTexture;
  dungeonBump: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  clockFaceMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  runeCircleMap: THREE.CanvasTexture;
  sparkMap: THREE.CanvasTexture;
  dispose: () => void;
}

function configureRepeat(
  tex: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  isColor: boolean,
) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeCobbleTextures(maxAniso: number) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Richer mortar base
  ctx.fillStyle = '#5e5548';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#242424';
  bctx.fillRect(0, 0, size, size);

  const rand = mulberry32(101);
  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 6;
    const colW = size / cols;
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + 2.5;
      const y = r * rowH + 2.5;
      const w = colW - 5;
      const h = rowH - 5;
      const warm = Math.floor(rand() * 26);
      const rCol = 132 + warm;
      const gCol = 122 + Math.floor(warm * 0.85);
      const bCol = 104 + Math.floor(warm * 0.55);
      ctx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();

      // subtle top highlight
      ctx.fillStyle = 'rgba(255,244,220,0.14)';
      ctx.fillRect(x + 3, y + 2, w - 6, 4);

      const bumpVal = 180 + Math.floor(rand() * 55);
      bctx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
      bctx.beginPath();
      bctx.roundRect(x, y, w, h, 5);
      bctx.fill();
    }
  }

  // Light grain
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(60,50,40,0.08)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return {
    map: configureRepeat(new THREE.CanvasTexture(colorCanvas), 12, 12, maxAniso, true),
    bump: configureRepeat(new THREE.CanvasTexture(bumpCanvas), 12, 12, maxAniso, false),
  };
}

function makeAshlarTextures(maxAniso: number) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#756858';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#333333';
  bctx.fillRect(0, 0, size, size);

  const rand = mulberry32(202);
  const rows = 6;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 3;
    const colW = size / cols;
    const off = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + off + 2;
      const y = r * rowH + 2;
      const w = colW - 4;
      const h = rowH - 4;
      const shift = Math.floor(rand() * 20) - 10;
      ctx.fillStyle = `rgb(${182 + shift},${166 + shift},${142 + shift})`;
      ctx.fillRect(x, y, w, h);

      const bv = 195 + Math.floor(rand() * 40);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, w, h);
    }
  }

  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,250,0.06)' : 'rgba(90,72,54,0.06)';
    ctx.fillRect(rand() * size, rand() * size, 3, 2);
  }

  return {
    map: configureRepeat(new THREE.CanvasTexture(colorCanvas), 3, 2, maxAniso, true),
    bump: configureRepeat(new THREE.CanvasTexture(bumpCanvas), 3, 2, maxAniso, false),
  };
}

function makeWoodParquetTextures(maxAniso: number) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#472f1f';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#2c2c2c';
  bctx.fillRect(0, 0, size, size);

  const rand = mulberry32(303);
  const planks = 8;
  const plankH = size / planks;
  for (let r = 0; r < planks; r++) {
    const shade = Math.floor(rand() * 24) - 12;
    ctx.fillStyle = `rgb(${120 + shade},${82 + Math.floor(shade * 0.7)},${52 + Math.floor(shade * 0.5)})`;
    ctx.fillRect(0, r * plankH + 1, size, plankH - 2);
    bctx.fillStyle = `rgb(${190 + Math.floor(rand() * 35)},${190 + Math.floor(rand() * 35)},${190 + Math.floor(rand() * 35)})`;
    bctx.fillRect(0, r * plankH + 1, size, plankH - 2);

    // horizontal wood grain lines
    for (let g = 0; g < 6; g++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(60,34,18,0.16)' : 'rgba(180,132,88,0.1)';
      ctx.fillRect(0, r * plankH + 2 + rand() * (plankH - 4), size, 1.5);
    }

    // plank seam
    const seamX = Math.floor(((r * 97 + 40) % size));
    ctx.fillStyle = 'rgba(42,26,16,0.55)';
    ctx.fillRect(seamX, r * plankH, 2, plankH);
    bctx.fillStyle = '#202020';
    bctx.fillRect(seamX, r * plankH, 2, plankH);
  }

  return {
    map: configureRepeat(new THREE.CanvasTexture(colorCanvas), 6, 6, maxAniso, true),
    bump: configureRepeat(new THREE.CanvasTexture(bumpCanvas), 6, 6, maxAniso, false),
  };
}

function makeDungeonStoneTextures(maxAniso: number) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#272f36';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#1d1d1d';
  bctx.fillRect(0, 0, size, size);

  const rand = mulberry32(404);
  const tiles = 4;
  const step = size / tiles;
  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      const x = c * step + 2.5;
      const y = r * step + 2.5;
      const w = step - 5;
      const h = step - 5;
      const s = Math.floor(rand() * 20) - 8;
      ctx.fillStyle = `rgb(${78 + s},${91 + s},${102 + s})`;
      ctx.fillRect(x, y, w, h);

      // moss hint in corners
      if (rand() > 0.62) {
        ctx.fillStyle = 'rgba(66,112,86,0.28)';
        ctx.beginPath();
        ctx.arc(x + rand() * w, y + rand() * h, 10 + rand() * 8, 0, Math.PI * 2);
        ctx.fill();
      }

      const bv = 175 + Math.floor(rand() * 60);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, w, h);
    }
  }

  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(200,220,230,0.05)' : 'rgba(18,24,28,0.12)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return {
    map: configureRepeat(new THREE.CanvasTexture(colorCanvas), 8, 8, maxAniso, true),
    bump: configureRepeat(new THREE.CanvasTexture(bumpCanvas), 8, 8, maxAniso, false),
  };
}

function makeGrassTexture(maxAniso: number) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5f8754';
  ctx.fillRect(0, 0, size, size);

  const rand = mulberry32(505);
  for (let i = 0; i < 2400; i++) {
    const pick = rand();
    ctx.fillStyle =
      pick > 0.65 ? '#719b60' : pick > 0.3 ? '#527949' : '#85ab6c';
    ctx.fillRect(rand() * size, rand() * size, 2, 5);
  }
  return configureRepeat(new THREE.CanvasTexture(canvas), 16, 16, maxAniso, true);
}

function makeClockFaceTexture(maxAniso: number) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#2a3346';
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#d4aa4c';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.stroke();

  // Inner star dial
  ctx.fillStyle = '#f4ebd2';
  ctx.beginPath();
  ctx.arc(cx, cy, 96, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = i % 3 === 0 ? '#2b2118' : '#74624c';
    ctx.lineWidth = i % 3 === 0 ? 6 : 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * 74, cy + Math.sin(ang) * 74);
    ctx.lineTo(cx + Math.cos(ang) * 89, cy + Math.sin(ang) * 89);
    ctx.stroke();
  }

  // Clock hands set at 8:20 morning academy bell
  ctx.strokeStyle = '#231b14';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - 44, cy + 20);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 52, cy - 30);
  ctx.stroke();

  ctx.fillStyle = '#c59b3b';
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeContactShadowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(18,14,10,0.55)');
  grad.addColorStop(0.55, 'rgba(18,14,10,0.22)');
  grad.addColorStop(1, 'rgba(18,14,10,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeRuneCircleTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  // Outer radiant ring
  ctx.strokeStyle = 'rgba(255,244,200,0.95)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(c, c, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 214, 0, Math.PI * 2);
  ctx.stroke();

  // Dashed celestial ticks around outer band
  ctx.lineWidth = 3;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r0 = i % 3 === 0 ? 194 : 202;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
    ctx.lineTo(c + Math.cos(a) * 212, c + Math.sin(a) * 212);
    ctx.stroke();
  }

  // Mid glyph band
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, 184, 0, Math.PI * 2);
  ctx.stroke();

  // Overlapping hexagram + octagram geometry
  for (let s = 0; s < 2; s++) {
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = (i / 3) * Math.PI * 2 + (s * Math.PI) / 3;
      const x = c + Math.cos(a) * 180;
      const y = c + Math.sin(a) * 180;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 118, 0, Math.PI * 2);
  ctx.stroke();

  // Inner 8-point compass star
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillStyle = 'rgba(255,248,218,0.92)';
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * 184, c + Math.sin(a) * 184, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineWidth = 3.5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const len = i % 2 === 0 ? 112 : 66;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.lineTo(c + Math.cos(a) * len, c + Math.sin(a) * len);
    ctx.stroke();
  }

  // Stylized arcane crescent notches
  ctx.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const rx = c + Math.cos(a) * 199;
    const ry = c + Math.sin(a) * 199;
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSparkTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,240,190,0.75)');
  g.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const cobble = makeCobbleTextures(maxAnisotropy);
  const stone = makeAshlarTextures(maxAnisotropy);
  const wood = makeWoodParquetTextures(maxAnisotropy);
  const dungeon = makeDungeonStoneTextures(maxAnisotropy);
  const grassMap = makeGrassTexture(maxAnisotropy);
  const clockFaceMap = makeClockFaceTexture(maxAnisotropy);
  const contactShadowMap = makeContactShadowTexture();
  const runeCircleMap = makeRuneCircleTexture();
  const sparkMap = makeSparkTexture();

  const all = [
    cobble.map,
    cobble.bump,
    stone.map,
    stone.bump,
    wood.map,
    wood.bump,
    dungeon.map,
    dungeon.bump,
    grassMap,
    clockFaceMap,
    contactShadowMap,
    runeCircleMap,
    sparkMap,
  ];

  return {
    cobbleMap: cobble.map,
    cobbleBump: cobble.bump,
    stoneMap: stone.map,
    stoneBump: stone.bump,
    woodMap: wood.map,
    woodBump: wood.bump,
    dungeonMap: dungeon.map,
    dungeonBump: dungeon.bump,
    grassMap,
    clockFaceMap,
    contactShadowMap,
    runeCircleMap,
    sparkMap,
    dispose: () => {
      for (const tex of all) tex.dispose();
    },
  };
}
