import type { EnemyArchetype } from './types';

export interface DungeonRoom {
  x: number;
  z: number;
  w: number;
  h: number;
  cx: number;
  cz: number;
}

export interface DungeonWallRect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface DungeonEnemySpawn {
  id: string;
  name: string;
  archetype: EnemyArchetype;
  x: number;
  z: number;
}

export interface DungeonFloorLayout {
  floor: number;
  seed: number;
  cols: number;
  rows: number;
  cellSize: number;
  /** 1 = walkable floor, 0 = solid stone wall */
  grid: number[][];
  rooms: DungeonRoom[];
  wallRects: DungeonWallRect[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  spawn: { x: number; z: number };
  stairs: { x: number; z: number };
  chests: Array<{ id: string; x: number; z: number }>;
  shrine: { id: string; x: number; z: number } | null;
  enemies: DungeonEnemySpawn[];
  braziers: Array<{ x: number; z: number }>;
}

/** Deterministic PRNG (Mulberry32) so tests and floor previews are reproducible */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gridToWorld(
  col: number,
  row: number,
  cols: number,
  rows: number,
  cellSize: number,
): { x: number; z: number } {
  return {
    x: (col - cols / 2 + 0.5) * cellSize,
    z: (row - rows / 2 + 0.5) * cellSize,
  };
}

function carveRect(grid: number[][], x0: number, z0: number, w: number, h: number) {
  const rows = grid.length;
  const cols = grid[0].length;
  for (let r = Math.max(1, z0); r < Math.min(rows - 1, z0 + h); r++) {
    for (let c = Math.max(1, x0); c < Math.min(cols - 1, x0 + w); c++) {
      grid[r][c] = 1;
    }
  }
}

function carveCorridor(grid: number[][], ax: number, az: number, bx: number, bz: number, horizFirst: boolean) {
  const setFloorWide = (c: number, r: number) => {
    for (let dr = 0; dr <= 1; dr++) {
      for (let dc = 0; dc <= 1; dc++) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 1 && rr < grid.length - 1 && cc >= 1 && cc < grid[0].length - 1) {
          grid[rr][cc] = 1;
        }
      }
    }
  };

  let cx = ax;
  let cz = az;
  setFloorWide(cx, cz);
  const stepX = () => {
    while (cx !== bx) {
      cx += bx > cx ? 1 : -1;
      setFloorWide(cx, cz);
    }
  };
  const stepZ = () => {
    while (cz !== bz) {
      cz += bz > cz ? 1 : -1;
      setFloorWide(cx, cz);
    }
  };
  if (horizFirst) {
    stepX();
    stepZ();
  } else {
    stepZ();
    stepX();
  }
}

/** Merge contiguous wall cells horizontally per row into crisp AABB wall rectangles for fast collision & low draw calls */
function buildWallRects(grid: number[][], cellSize: number): DungeonWallRect[] {
  const rows = grid.length;
  const cols = grid[0].length;
  const rects: DungeonWallRect[] = [];

  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      if (grid[r][c] === 0) {
        let end = c;
        while (end + 1 < cols && grid[r][end + 1] === 0) {
          end++;
        }
        const span = end - c + 1;
        const worldStart = gridToWorld(c, r, cols, rows, cellSize);
        const worldEnd = gridToWorld(end, r, cols, rows, cellSize);
        rects.push({
          x: (worldStart.x + worldEnd.x) / 2,
          z: worldStart.z,
          w: span * cellSize,
          d: cellSize,
        });
        c = end + 1;
      } else {
        c++;
      }
    }
  }
  return rects;
}

/**
 * Generates a connected Mystery Dungeon style floor (rooms + wide corridors)
 * guaranteed to have a walkable path from spawn room to stairs room, plus chests,
 * depth-scaled enemies, and a once-per-challenge healing shrine on even floors (B2F / B4F).
 */
export function generateDungeonFloor(seed: number, floor: number): DungeonFloorLayout {
  const safeFloor = Math.max(1, Math.min(4, Math.floor(floor)));
  const rng = createRng(seed + safeFloor * 7919);
  const cols = 19;
  const rows = 19;
  const cellSize = 3.2;

  const grid: number[][] = Array.from({ length: rows }, () => Array(cols).fill(0));
  const rooms: DungeonRoom[] = [];

  // Divide grid into 3x2 sectors so rooms are naturally spacious and never pinch together
  const sectors: Array<[number, number, number, number]> = [
    [1, 1, 5, 5],
    [7, 1, 5, 5],
    [13, 1, 5, 5],
    [1, 8, 5, 5],
    [7, 8, 5, 5],
    [13, 8, 5, 5],
    [4, 13, 5, 5],
    [10, 13, 5, 5],
  ];

  // Always pick 5 to 6 rooms including a guaranteed southern/central spawn & northern stairs area
  const pool = [...sectors];
  const chosen: Array<[number, number, number, number]> = [];
  // Shuffle deterministically
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const targetRooms = safeFloor >= 3 ? 6 : 5;
  for (let i = 0; i < Math.min(targetRooms, pool.length); i++) {
    chosen.push(pool[i]);
  }

  for (const [sx, sz, sw, sh] of chosen) {
    const rw = Math.max(3, Math.min(sw, 3 + Math.floor(rng() * 3)));
    const rh = Math.max(3, Math.min(sh, 3 + Math.floor(rng() * 3)));
    const rx = sx + Math.floor(rng() * Math.max(1, sw - rw + 1));
    const rz = sz + Math.floor(rng() * Math.max(1, sh - rh + 1));
    carveRect(grid, rx, rz, rw, rh);
    rooms.push({
      x: rx,
      z: rz,
      w: rw,
      h: rh,
      cx: Math.floor(rx + rw / 2),
      cz: Math.floor(rz + rh / 2),
    });
  }

  // Sort rooms slightly by distance from first so corridors form a pleasing loop
  for (let i = 0; i < rooms.length - 1; i++) {
    const a = rooms[i];
    const b = rooms[i + 1];
    carveCorridor(grid, a.cx, a.cz, b.cx, b.cz, rng() > 0.5);
  }
  // Extra loop corridor between last and random middle room for Mystery Dungeon flanking
  if (rooms.length >= 4) {
    const loopTarget = rooms[1 + Math.floor(rng() * (rooms.length - 2))];
    carveCorridor(grid, rooms[rooms.length - 1].cx, rooms[rooms.length - 1].cz, loopTarget.cx, loopTarget.cz, rng() > 0.5);
  }

  // Pick spawn room and farthest room for descending stairs
  const spawnRoom = rooms[0];
  let stairsRoom = rooms[rooms.length - 1];
  let maxDist = -1;
  for (const r of rooms) {
    const d = Math.hypot(r.cx - spawnRoom.cx, r.cz - spawnRoom.cz);
    if (d > maxDist) {
      maxDist = d;
      stairsRoom = r;
    }
  }

  const spawn = gridToWorld(spawnRoom.cx, spawnRoom.cz, cols, rows, cellSize);
  const stairs = gridToWorld(stairsRoom.cx, stairsRoom.cz, cols, rows, cellSize);

  const nonSpawnRooms = rooms.filter((r) => r !== spawnRoom);
  const middleRooms = rooms.filter((r) => r !== spawnRoom && r !== stairsRoom);

  // Treasure chests in 1-2 side rooms
  const chests: Array<{ id: string; x: number; z: number }> = [];
  const chestRooms = middleRooms.slice(0, Math.min(2, middleRooms.length));
  chestRooms.forEach((rm, idx) => {
    const pos = gridToWorld(rm.cx, rm.cz, cols, rows, cellSize);
    chests.push({
      id: `dungeon_b${safeFloor}_chest_${idx}`,
      x: pos.x + (idx === 0 ? 1.1 : -1.1),
      z: pos.z + 0.9,
    });
  });

  // Once-per-challenge healing shrine on even floors (B2F and B4F)
  let shrine: { id: string; x: number; z: number } | null = null;
  if (safeFloor % 2 === 0 && middleRooms.length > 0) {
    const sRoom = middleRooms[middleRooms.length - 1];
    const sp = gridToWorld(sRoom.cx, sRoom.cz, cols, rows, cellSize);
    shrine = {
      id: `dungeon_b${safeFloor}_shrine`,
      x: sp.x - 1.2,
      z: sp.z - 0.9,
    };
  }

  // Enemies distributed across non-spawn rooms, scaled by depth
  const enemyPoolByFloor: Record<number, Array<{ archetype: EnemyArchetype; name: string }>> = {
    1: [
      { archetype: 'slime', name: '雫スライム' },
      { archetype: 'slime', name: '蒼苔スライム' },
      { archetype: 'wisp', name: '迷宮ウィスプ' },
    ],
    2: [
      { archetype: 'slime', name: '深層スライム' },
      { archetype: 'wisp', name: '星灯ウィスプ' },
      { archetype: 'wisp', name: '霧灯ウィスプ' },
      { archetype: 'golem', name: '石壁ゴーレム' },
    ],
    3: [
      { archetype: 'wisp', name: '雷光ウィスプ' },
      { archetype: 'golem', name: 'ルーンゴーレム' },
      { archetype: 'slime', name: '蝕みスライム' },
      { archetype: 'golem', name: '遺跡の番兵' },
    ],
    4: [
      { archetype: 'wisp', name: '禁書ウィスプ' },
      { archetype: 'golem', name: '蒼鋼ゴーレム' },
      { archetype: 'wisp', name: '星屑ウィスプ' },
      { archetype: 'golem', name: '星廟の門番' },
      { archetype: 'slime', name: '深淵スライム' },
    ],
  };

  const enemyTemplates = enemyPoolByFloor[safeFloor] ?? enemyPoolByFloor[1];
  const enemies: DungeonEnemySpawn[] = enemyTemplates.map((tpl, idx) => {
    const rm = nonSpawnRooms[idx % nonSpawnRooms.length];
    const p = gridToWorld(rm.cx, rm.cz, cols, rows, cellSize);
    const ox = ((idx % 2 === 0 ? 1 : -1) * 1.45);
    const oz = ((idx % 3) - 1) * 1.1;
    return {
      id: `b${safeFloor}_enemy_${idx}`,
      name: tpl.name,
      archetype: tpl.archetype,
      x: p.x + ox,
      z: p.z + oz,
    };
  });

  // Braziers near each room center corner for warm moody lighting
  const braziers: Array<{ x: number; z: number }> = rooms.map((rm) => {
    const p = gridToWorld(rm.x, rm.z, cols, rows, cellSize);
    return { x: p.x + 0.6, z: p.z + 0.6 };
  });

  const wallRects = buildWallRects(grid, cellSize);
  const halfW = (cols * cellSize) / 2;
  const halfH = (rows * cellSize) / 2;

  return {
    floor: safeFloor,
    seed,
    cols,
    rows,
    cellSize,
    grid,
    rooms,
    wallRects,
    bounds: {
      minX: -halfW + cellSize * 0.9,
      maxX: halfW - cellSize * 0.9,
      minZ: -halfH + cellSize * 0.9,
      maxZ: halfH - cellSize * 0.9,
    },
    spawn,
    stairs,
    chests,
    shrine,
    enemies,
    braziers,
  };
}

/** BFS reachability helper used by unit tests to guarantee spawn -> stairs connectivity */
export function isDungeonConnected(layout: DungeonFloorLayout): boolean {
  const { cols, rows, cellSize, grid, spawn, stairs } = layout;
  const toCell = (wx: number, wz: number) => ({
    c: Math.max(0, Math.min(cols - 1, Math.floor(wx / cellSize + cols / 2))),
    r: Math.max(0, Math.min(rows - 1, Math.floor(wz / cellSize + rows / 2))),
  });
  const start = toCell(spawn.x, spawn.z);
  const goal = toCell(stairs.x, stairs.z);
  if (grid[start.r][start.c] !== 1 || grid[goal.r][goal.c] !== 1) return false;

  const visited = new Set<string>([`${start.c},${start.r}`]);
  const q: Array<[number, number]> = [[start.c, start.r]];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  while (q.length > 0) {
    const [c, r] = q.shift()!;
    if (c === goal.c && r === goal.r) return true;
    for (const [dc, dr] of dirs) {
      const nc = c + dc;
      const nr = r + dr;
      const key = `${nc},${nr}`;
      if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && grid[nr][nc] === 1 && !visited.has(key)) {
        visited.add(key);
        q.push([nc, nr]);
      }
    }
  }
  return false;
}
