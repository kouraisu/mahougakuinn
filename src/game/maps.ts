import * as THREE from 'three';
import type { EnemyArchetype, FactionId, InteractableKind, MapId, SpellId } from './types';
import type { ProceduralTextureSet } from './textures';
import { generateDungeonFloor, gridToWorld, type DungeonFloorLayout } from './dungeonGen';
import {
  createAcademyBanner,
  createAlembic,
  createBench,
  createBookshelf,
  createBrazier,
  createCauldron,
  createClocktowerLandmark,
  createCrystalSeal,
  createDungeonStairs,
  createEnemyMesh,
  createFloatingBook,
  createFountain,
  createHealingShrine,
  createHerbBed,
  createLanternPost,
  createNoticeBoard,
  createNpcMesh,
  createPortalArchway,
  createRankingMonument,
  createSkyDome,
  createTrainingDummy,
  createTreasureChest,
  createTree,
  type EnemyVisual,
} from './models';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorldEntity {
  id: string;
  kind: InteractableKind;
  name: string;
  description: string;
  everydayActionLabel?: string;
  spellIds: SpellId[];
  position: THREE.Vector3;
  radius: number;
  mesh: THREE.Object3D;
  completed: boolean;
  targetMap?: MapId;
  questId?: string;
  factionId?: FactionId;
  leaderId?: string;
  dialogue?: {
    speaker: string;
    role: string;
    faction?: FactionId;
    lines: string[];
    questHint?: string;
  };
  onCompleteVisual?: () => void;
  animUpdate?: (elapsed: number, dt: number) => void;
}

export interface EnemyEntity {
  id: string;
  name: string;
  archetype: EnemyArchetype;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  hp: number;
  maxHp: number;
  speed: number;
  attackDamage: number;
  attackRange: number;
  attackCooldown: number;
  telegraphTimer: number;
  telegraphActive: boolean;
  stunTimer: number;
  hitFlashTimer: number;
  koTimer: number;
  alive: boolean;
  visual: EnemyVisual;
  baseY: number;
  orbitDir: number;
  bossPhase2?: boolean;
}

export interface BuiltMap {
  id: MapId;
  group: THREE.Group;
  colliders: BoxCollider[];
  entities: WorldEntity[];
  enemies: EnemyEntity[];
  ambientUpdates: Array<(elapsed: number, dt: number) => void>;
  keyLight: THREE.DirectionalLight;
  dungeonLayout?: DungeonFloorLayout;
}

function addWallCollider(
  colliders: BoxCollider[],
  cx: number,
  cz: number,
  sx: number,
  sz: number,
) {
  colliders.push({
    minX: cx - sx / 2,
    maxX: cx + sx / 2,
    minZ: cz - sz / 2,
    maxZ: cz + sz / 2,
  });
}

function makeRoomLighting(
  group: THREE.Group,
  skyHex: number,
  groundHex: number,
  hemiIntensity: number,
  keyHex: number,
  keyIntensity: number,
  keyPos: [number, number, number],
  isSoftwareGl: boolean,
): THREE.DirectionalLight {
  const hemi = new THREE.HemisphereLight(skyHex, groundHex, hemiIntensity);
  group.add(hemi);

  const key = new THREE.DirectionalLight(keyHex, keyIntensity);
  key.position.set(keyPos[0], keyPos[1], keyPos[2]);
  if (!isSoftwareGl) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 75;
    key.shadow.camera.left = -28;
    key.shadow.camera.right = 28;
    key.shadow.camera.top = 28;
    key.shadow.camera.bottom = -28;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
  }
  group.add(key);

  const rim = new THREE.DirectionalLight(0xa4c4e8, 0.55);
  rim.position.set(-keyPos[0] * 0.7, 14, -keyPos[2] * 0.7);
  group.add(rim);

  return key;
}

export function buildMap(
  mapId: MapId,
  textures: ProceduralTextureSet,
  completedIds: Set<string>,
  isSoftwareGl: boolean,
  dungeonSeed = 101,
  dungeonFloor = 1,
): BuiltMap {
  if (mapId === 'hall') return buildHall(textures, completedIds, isSoftwareGl);
  if (mapId === 'training') return buildTraining(textures, completedIds, isSoftwareGl);
  if (mapId === 'library') return buildLibrary(textures, completedIds, isSoftwareGl);
  if (mapId === 'greenhouse') return buildGreenhouse(textures, completedIds, isSoftwareGl);
  if (mapId === 'dungeon') return buildDungeon(textures, completedIds, isSoftwareGl, dungeonSeed, dungeonFloor);
  if (mapId === 'sanctum') return buildSanctum(textures, completedIds, isSoftwareGl);
  return buildCourtyard(textures, completedIds, isSoftwareGl);
}

function buildCourtyard(
  textures: ProceduralTextureSet,
  completedIds: Set<string>,
  isSoftwareGl: boolean,
): BuiltMap {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const entities: WorldEntity[] = [];
  const enemies: EnemyEntity[] = [];
  const ambientUpdates: Array<(elapsed: number, dt: number) => void> = [];

  const keyLight = makeRoomLighting(
    group,
    0xc4ddf5,
    0x5c4f3d,
    0.62,
    0xffe2ad,
    1.35,
    [18, 28, 16],
    isSoftwareGl,
  );

  // Extended outdoor meadow so world never floats in a void
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(196, 196),
    new THREE.MeshStandardMaterial({
      map: textures.grassMap,
      color: 0xffffff,
      roughness: 0.92,
    }),
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.05;
  grass.receiveShadow = true;
  group.add(grass);

  // Sunlit cobblestone academy courtyard
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 42),
    new THREE.MeshStandardMaterial({
      map: textures.cobbleMap,
      bumpMap: textures.cobbleBump,
      bumpScale: 0.05,
      color: 0xffffff,
      roughness: 0.84,
    }),
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.receiveShadow = true;
  group.add(plaza);

  // Atmospheric golden-hour gradient sky dome
  group.add(createSkyDome(0x3a6e9e, 0x8db7d8, 0xf2dfc4));

  // Decorative low stone border ring
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xbcae96, roughness: 0.8 });
  const curbs: Array<[number, number, number, number]> = [
    [0, -21, 44, 1.2],
    [0, 21, 44, 1.2],
    [-21, 0, 1.2, 44],
    [21, 0, 1.2, 44],
  ];
  curbs.forEach(([x, z, w, d]) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.95, d), curbMat);
    curb.position.set(x, 0.475, z);
    curb.castShadow = true;
    curb.receiveShadow = true;
    group.add(curb);
  });

  // Crimson-gold academy banners flanking the courtyard vista
  const bannerCoords: Array<[number, number, number, number]> = [
    [-7.5, -18.5, 0, 0x8d2d34],
    [7.5, -18.5, 0, 0x8d2d34],
    [-16.5, -3.5, Math.PI / 2, 0x2c4c6b],
    [16.5, -3.5, -Math.PI / 2, 0x2e644c],
  ];
  bannerCoords.forEach(([x, z, ry, hex], i) => {
    const b = createAcademyBanner(hex);
    b.position.set(x, 0, z);
    b.rotation.y = ry;
    group.add(b);
    ambientUpdates.push((elapsed) => {
      b.rotation.z = Math.sin(elapsed * 2.2 + i) * 0.025;
    });
  });

  // Subtle carved courtyard rune medallion beneath the central fountain
  const courtyardMedallion = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 11.5),
    new THREE.MeshBasicMaterial({
      map: textures.runeCircleMap,
      color: 0xe6c87a,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  courtyardMedallion.rotation.x = -Math.PI / 2;
  courtyardMedallion.position.y = 0.02;
  group.add(courtyardMedallion);

  // Corner colonnade stone pillars framing the sky
  [
    [-19, -19],
    [19, -19],
    [-19, 19],
    [19, 19],
  ].forEach(([x, z]) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.8, 1.5), curbMat);
    col.position.set(x, 2.4, z);
    col.castShadow = true;
    group.add(col);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xd4aa4c, metalness: 0.85, roughness: 0.26 }),
    );
    cap.position.set(x, 5.1, z);
    group.add(cap);
  });

  // Natural outer rolling hills kept strictly beyond the academy walls, wings & trees
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x678a5d, roughness: 0.94 });
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const baseRadius = 11 + (i % 3) * 2.5;
    const radialScale = 1.05;
    const tangScale = 1.65;
    const radialHalf = baseRadius * radialScale;
    const innerClearance = 46 + (i % 3) * 6;
    const dist = innerClearance + radialHalf;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(baseRadius, 12, 8), hillMat);
    hill.scale.set(radialScale, 0.44 + (i % 4) * 0.05, tangScale);
    hill.rotation.y = -ang;
    hill.position.set(Math.cos(ang) * dist, -1.3, Math.sin(ang) * dist);
    group.add(hill);
  }

  // Grand Clocktower Landmark directly ahead from spawn (z = -24)
  const tower = createClocktowerLandmark(textures);
  tower.position.set(0, 0, -24);
  group.add(tower);

  // Courtyard Central Fountain
  const fountain = createFountain(textures);
  fountain.group.position.set(0, 0, 0);
  group.add(fountain.group);
  addWallCollider(colliders, 0, 0, 5.4, 5.4);
  ambientUpdates.push((elapsed) => {
    fountain.water.position.y = 0.62 + Math.sin(elapsed * 2.2) * 0.025;
  });

  // Trees around perimeter (outside playable curb for rich silhouette)
  const treeCoords: Array<[number, number, 'cypress' | 'oak', number]> = [
    [-25, -18, 'oak', 1.25],
    [25, -18, 'oak', 1.2],
    [-26, 2, 'cypress', 1.1],
    [26, 2, 'cypress', 1.15],
    [-24, 18, 'oak', 1.1],
    [24, 18, 'oak', 1.05],
    [-16, -28, 'cypress', 1.3],
    [16, -28, 'cypress', 1.3],
    [-12, 26, 'oak', 1.2],
    [12, 26, 'oak', 1.15],
    [-17, -14, 'cypress', 0.92],
    [17, -14, 'cypress', 0.92],
    [-17, 14, 'oak', 0.85],
    [17, 14, 'oak', 0.85],
  ];
  treeCoords.forEach(([x, z, type, sc]) => {
    const t = createTree(type, sc);
    t.position.set(x, 0, z);
    group.add(t);
    if (Math.abs(x) < 20 && Math.abs(z) < 20) {
      addWallCollider(colliders, x, z, 1.3, 1.3);
    }
  });

  // Notice board (everyday interactable!)
  const board = createNoticeBoard();
  board.position.set(-7.5, 0, 7.2);
  board.rotation.y = 0.45;
  group.add(board);
  addWallCollider(colliders, -7.5, 7.2, 2.2, 0.8);
  entities.push({
    id: 'courtyard_board',
    kind: 'board',
    name: '学院の掲示板',
    description: '本日の実習課題とお知らせが貼られている',
    everydayActionLabel: '読む',
    spellIds: [],
    position: new THREE.Vector3(-7.5, 0, 7.2),
    radius: 3.1,
    mesh: board,
    completed: false,
    dialogue: {
      speaker: '学院の掲示板',
      role: '本日のお知らせ',
      lines: [
        '【朝の当番】中庭の消えた燭台3つを「ルミナ・灯火」で灯してください。',
        '【園芸部より】中庭の月花2株が元気がありません。「フロラ・芽吹」で癒やしましょう。',
        '【案内】左の門は「大書庫」、右の門は「温室アトリエ」、北の門は「地下遺跡」へ続いています。',
      ],
    },
  });

  // Wooden bench (everyday rest!)
  const bench = createBench();
  bench.position.set(8.2, 0, 6.2);
  bench.rotation.y = -0.5;
  group.add(bench);
  addWallCollider(colliders, 8.2, 6.2, 2.1, 0.9);
  entities.push({
    id: 'courtyard_bench',
    kind: 'bench',
    name: '木陰のベンチ',
    description: 'ひと息ついて体力と魔力を整えられる',
    everydayActionLabel: '休む',
    spellIds: [],
    position: new THREE.Vector3(8.2, 0, 6.2),
    radius: 2.8,
    mesh: bench,
    completed: false,
  });

  // Senior Mia NPC
  const mia = createNpcMesh('mia', textures.contactShadowMap);
  mia.position.set(-4.2, 0, 5.2);
  mia.rotation.y = 0.35;
  group.add(mia);
  entities.push({
    id: 'npc_mia',
    kind: 'npc',
    name: 'ミア先輩',
    description: '中庭の風紀・星灯当番を担当する先輩魔導士',
    everydayActionLabel: '話す',
    spellIds: [],
    position: new THREE.Vector3(-4.2, 0, 5.2),
    radius: 3.2,
    mesh: mia,
    completed: false,
    dialogue: {
      speaker: 'ミア先輩',
      role: '星灯当番・三年生',
      lines: [
        'おはよう！開門の詠唱、とっても綺麗だったよ。',
        '実は今朝の風で中庭の燭台が3つ消えてしまってね。近くに行くと詠唱のカンペが出るから、声で「星よ、灯りを宿せ！」と唱えて灯してくれる？',
        '準備ができたら大書庫や温室にも顔を出してみてね。地下遺跡の試練は、魔法を練習してから挑むのがおすすめだよ。',
      ],
      questHint: '中庭の燭台を3つ灯そう（ルミナ・灯火）',
    },
    animUpdate: (elapsed) => {
      mia.position.y = Math.sin(elapsed * 2.1) * 0.03;
    },
  });

  // Grimo the Cat Familiar
  const grimo = createNpcMesh('grimo', textures.contactShadowMap);
  grimo.position.set(4.5, 0, 4.6);
  grimo.rotation.y = -0.6;
  group.add(grimo);
  entities.push({
    id: 'npc_grimo',
    kind: 'npc',
    name: '猫のグリモ',
    description: '学院の庭を気ままに見守る黒猫の使い魔',
    everydayActionLabel: 'なでる',
    spellIds: [],
    position: new THREE.Vector3(4.5, 0, 4.6),
    radius: 2.8,
    mesh: grimo,
    completed: false,
    dialogue: {
      speaker: 'グリモ',
      role: '学院の使い魔',
      lines: [
        'にゃあ……日向ぼっこにちょうどいい朝だな。',
        'そうだ、そこの花壇の月花が少ししょげている。「フロラ・芽吹」で元気にしてやると喜ぶぞ。',
      ],
      questHint: '月花を2株咲かせよう（フロラ・芽吹）',
    },
    animUpdate: (elapsed) => {
      grimo.rotation.y = -0.6 + Math.sin(elapsed * 1.4) * 0.14;
    },
  });

  // 3 Extinguished Courtyard Lanterns (Lumina quest!)
  const lanternPos: Array<[string, string, number, number]> = [
    ['lantern_1', '西の燭台', -5.6, -2.5],
    ['lantern_2', '東の燭台', 5.6, -2.5],
    ['lantern_3', '噴水脇の燭台', 2.8, 6.2],
  ];
  lanternPos.forEach(([id, name, x, z]) => {
    const isLit = completedIds.has(id);
    const l = createLanternPost(textures.contactShadowMap, isLit);
    l.group.position.set(x, 0, z);
    group.add(l.group);
    addWallCollider(colliders, x, z, 0.85, 0.85);
    const light = isLit ? new THREE.PointLight(0xffcb66, 3.2, 10) : null;
    if (light) {
      light.position.set(0, 3.04, 0);
      l.group.add(light);
    }
    const entity: WorldEntity = {
      id,
      kind: 'lantern',
      name,
      description: isLit ? '柔らかな星灯が灯っている' : '消えている燭台。灯火の魔法で灯せる',
      spellIds: isLit ? [] : ['lumina'],
      position: new THREE.Vector3(x, 0, z),
      radius: 3.6,
      mesh: l.group,
      completed: isLit,
      questId: 'q_courtyard_lanterns',
      onCompleteVisual: () => {
        const mat = l.flame.material as THREE.MeshStandardMaterial;
        mat.color.setHex(0xffe49e);
        mat.emissive.setHex(0xffb83c);
        mat.emissiveIntensity = 1.9;
        const p = new THREE.PointLight(0xffcb66, 3.4, 11);
        p.position.set(0, 3.04, 0);
        l.group.add(p);
      },
      animUpdate: (elapsed) => {
        if (entity.completed) {
          l.flame.rotation.y = elapsed * 1.8;
          l.flame.scale.setScalar(1 + Math.sin(elapsed * 6) * 0.12);
        }
      },
    };
    entities.push(entity);
  });

  // 2 Wilted Moonflower Beds (Flora quest!)
  const herbPos: Array<[string, string, number, number]> = [
    ['herb_1', '東花壇の月花', 10.5, -2.0],
    ['herb_2', '西花壇の月花', -10.5, -2.0],
  ];
  herbPos.forEach(([id, name, x, z]) => {
    const done = completedIds.has(id);
    const hb = createHerbBed();
    hb.group.position.set(x, 0, z);
    group.add(hb.group);
    addWallCollider(colliders, x, z, 1.9, 1.3);
    if (done) {
      hb.blossoms.scale.set(1.15, 1.15, 1.15);
      hb.blossoms.position.y = 0;
    }
    const entity: WorldEntity = {
      id,
      kind: 'herb',
      name,
      description: done ? '淡い青の月花が満開に輝いている' : '元気をなくした月花の花壇',
      spellIds: done ? [] : ['flora'],
      position: new THREE.Vector3(x, 0, z),
      radius: 3.6,
      mesh: hb.group,
      completed: done,
      questId: 'q_courtyard_herbs',
      onCompleteVisual: () => {
        hb.blossoms.scale.set(1.15, 1.15, 1.15);
        hb.blossoms.position.y = 0;
      },
    };
    entities.push(entity);
  });

  // 5 Interconnected Portal Archways across the academy
  const portals: Array<[string, string, MapId, number, number, number, number]> = [
    ['portal_library', '蒼月の大書庫への門', 'library', -16.5, -8.0, Math.PI / 2, 0x6f86e8],
    ['portal_greenhouse', '翠葉の温室への門', 'greenhouse', 16.5, -8.0, -Math.PI / 2, 0x62c782],
    ['portal_hall', '星冠の大講堂への門', 'hall', -16.5, 8.5, Math.PI / 2, 0xd4a448],
    ['portal_training', '星屑の訓練場への門', 'training', 16.5, 8.5, -Math.PI / 2, 0xe07a5f],
    ['portal_dungeon', '不思議な地下迷宮の入口', 'dungeon', 0, -17.5, 0, 0x68b8e0],
  ];
  portals.forEach(([id, name, targetMap, x, z, ry, hex]) => {
    const p = createPortalArchway(hex, textures.runeCircleMap);
    p.group.position.set(x, 0, z);
    p.group.rotation.y = ry;
    group.add(p.group);
    entities.push({
      id,
      kind: 'portal',
      name,
      description: '別の区画へ移動する転移門',
      everydayActionLabel: '入る',
      spellIds: [],
      position: new THREE.Vector3(x, 0, z),
      radius: 3.4,
      mesh: p.group,
      completed: false,
      targetMap,
      animUpdate: (elapsed) => {
        p.ring.rotation.z = elapsed * 0.4;
      },
    });
  });

  return { id: 'courtyard', group, colliders, entities, enemies, ambientUpdates, keyLight };
}

function buildLibrary(
  textures: ProceduralTextureSet,
  completedIds: Set<string>,
  isSoftwareGl: boolean,
): BuiltMap {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const entities: WorldEntity[] = [];
  const enemies: EnemyEntity[] = [];
  const ambientUpdates: Array<(elapsed: number, dt: number) => void> = [];

  const keyLight = makeRoomLighting(
    group,
    0xf5d6a4,
    0x4a3122,
    0.88,
    0xffcf8a,
    1.7,
    [8, 18, 10],
    isSoftwareGl,
  );

  // Parquet wooden floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 32),
    new THREE.MeshStandardMaterial({
      map: textures.woodMap,
      bumpMap: textures.woodBump,
      bumpScale: 0.04,
      color: 0xffffff,
      roughness: 0.62,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Woven academy runner rug (offset +0.02 to prevent Z-fighting)
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 21),
    new THREE.MeshStandardMaterial({ color: 0x732d32, roughness: 0.92 }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.022;
  group.add(rug);

  // Library walls
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x4b3528, roughness: 0.85 });
  [
    [0, -15.5, 32, 9.5, 1],
    [0, 15.5, 32, 9.5, 1],
    [-15.5, 0, 1, 9.5, 32],
    [15.5, 0, 1, 9.5, 32],
  ].forEach(([x, z, w, h, d]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    wall.position.set(x, h / 2, z);
    group.add(wall);
  });

  // Tall mahogany bookshelves around perimeter
  for (let x = -11; x <= 11; x += 4.4) {
    if (Math.abs(x) < 2.2) continue;
    const shelfN = createBookshelf(5.2, 3.6);
    shelfN.position.set(x, 0, -14.2);
    group.add(shelfN);
  }
  for (let z = -10; z <= 10; z += 4.8) {
    const shelfL = createBookshelf(5.2, 3.6);
    shelfL.position.set(-14.2, 0, z);
    shelfL.rotation.y = Math.PI / 2;
    group.add(shelfL);

    const shelfR = createBookshelf(5.2, 3.6);
    shelfR.position.set(14.2, 0, z);
    shelfR.rotation.y = -Math.PI / 2;
    group.add(shelfR);
  }

  // Warm chandelier orb lights
  [
    [0, 5.8, -4],
    [0, 5.8, 5],
  ].forEach(([x, y, z]) => {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 14, 12),
      new THREE.MeshStandardMaterial({
        color: 0xffefc0,
        emissive: 0xffb84c,
        emissiveIntensity: 1.5,
      }),
    );
    orb.position.set(x, y, z);
    group.add(orb);
    const p = new THREE.PointLight(0xffcb78, 3.6, 18);
    p.position.set(x, y - 0.2, z);
    group.add(p);
  });

  // Vaulted wooden rafters overhead
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.82 });
  for (let z = -10; z <= 10; z += 5) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(31, 0.55, 0.55), beamMat);
    beam.position.set(0, 8.2, z);
    group.add(beam);
  }

  // Reading tables with glowing brass candles
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x5c3923, roughness: 0.72 });
  const candleFlameMat = new THREE.MeshBasicMaterial({ color: 0xffd272 });
  [
    [-6.5, 2],
    [6.5, 2],
  ].forEach(([x, z]) => {
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 1.8), tableMat);
    top.position.set(x, 0.9, z);
    group.add(top);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.9, 1.5), tableMat);
    legL.position.set(x - 1.4, 0.45, z);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.9, 1.5), tableMat);
    legR.position.set(x + 1.4, 0.45, z);
    group.add(legL, legR);
    // candle on table
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.09, 0.36, 8),
      new THREE.MeshStandardMaterial({ color: 0xf7ebd2, roughness: 0.7 }),
    );
    candle.position.set(x, 1.18, z);
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), candleFlameMat);
    flame.position.set(x, 1.44, z);
    group.add(candle, flame);
    addWallCollider(colliders, x, z, 3.6, 1.9);
  });

  // Librarian Haru NPC
  const haru = createNpcMesh('haru', textures.contactShadowMap);
  haru.position.set(-2.8, 0, 6.2);
  haru.rotation.y = 0.5;
  group.add(haru);
  entities.push({
    id: 'npc_haru',
    kind: 'npc',
    name: '図書委員ハル',
    description: '大書庫の整理整頓を担う静かな先輩',
    everydayActionLabel: '話す',
    spellIds: [],
    position: new THREE.Vector3(-2.8, 0, 6.2),
    radius: 3.1,
    mesh: haru,
    completed: false,
    dialogue: {
      speaker: '図書委員ハル',
      role: '大書庫係・二年生',
      lines: [
        'しっ、ちょうどよかった。イタズラ好きの魔導書3冊が空中へ飛び出してしまったんだ。',
        '近づいて「レヴィ・整列」を唱えて、書架へ戻すのを手伝ってほしい。',
      ],
      questHint: '浮遊する魔導書を3冊整列しよう（レヴィ・整列）',
    },
  });

  // Top Rival Reina (Rank #1, Astral Tower Leader)
  const reina = createNpcMesh('reina', textures.contactShadowMap);
  reina.position.set(4.5, 0, -2.2);
  reina.rotation.y = -0.6;
  group.add(reina);
  entities.push({
    id: 'npc_reina',
    kind: 'npc',
    name: 'レイナ（学園1位）',
    description: '蒼月塔のリーダーにして現・星冠の首席',
    everydayActionLabel: '話す',
    spellIds: [],
    position: new THREE.Vector3(4.5, 0, -2.2),
    radius: 3.3,
    mesh: reina,
    completed: false,
    leaderId: 'reina',
    dialogue: {
      speaker: 'レイナ',
      role: '蒼月塔リーダー · 学園順位1位',
      faction: 'astral',
      lines: [
        '……あら、あなたが今年の星冠杯で話題の新入生ね。',
        '知識も魔力も極めたければ「蒼月塔」に来るといいわ。魔泉と詠唱速度は私が保証する。',
        '1位の座を奪うつもりなら、まずは地下迷宮の最下層まで降りてみせて。',
      ],
      questHint: '大講堂や派閥画面から「蒼月塔」に所属できる',
    },
  });

  // Elder Lorekeeper Aldus
  const aldus = createNpcMesh('aldus', textures.contactShadowMap);
  aldus.position.set(-4.6, 0, -2.2);
  aldus.rotation.y = 0.65;
  group.add(aldus);
  entities.push({
    id: 'npc_aldus',
    kind: 'npc',
    name: '老賢者オルドス',
    description: '学院地下の迷宮と星喰らいの伝承を知る賢者',
    everydayActionLabel: '話す',
    spellIds: [],
    position: new THREE.Vector3(-4.6, 0, -2.2),
    radius: 3.2,
    mesh: aldus,
    completed: false,
    dialogue: {
      speaker: '老賢者オルドス',
      role: '古記録管理官 · 無所属',
      lines: [
        '地下の「不思議な迷宮」は、入るたびに部屋と階段の位置を組み替える生きておる遺跡じゃ。',
        'スライムには火球、ウィスプには閃光、ゴーレムには雷槍がよく効く。敵を見極めて詠唱するのじゃぞ。',
      ],
    },
  });

  // 3 Floating Grimoires (Levi quest)
  const bookSpots: Array<[string, string, number, number, number]> = [
    ['book_1', '蒼表紙の星図書', -6.8, -3.5, 0x3b6ca3],
    ['book_2', '紅表紙の古呪文集', 6.8, -3.5, 0x993e46],
    ['book_3', '翠表紙の薬草録', 0, -6.5, 0x458059],
  ];
  bookSpots.forEach(([id, name, x, z, hex], idx) => {
    const done = completedIds.has(id);
    const bk = createFloatingBook(hex);
    bk.position.set(x, done ? 1.8 : 2.1, done ? -13.2 : z);
    group.add(bk);
    const entity: WorldEntity = {
      id,
      kind: 'book',
      name,
      description: done ? 'きちんと書架に収まっている' : '宙を浮いて揺れている魔導書',
      spellIds: done ? [] : ['levi'],
      position: new THREE.Vector3(x, 0, z),
      radius: 3.8,
      mesh: bk,
      completed: done,
      questId: 'q_library_books',
      onCompleteVisual: () => {
        bk.position.set(x * 0.6, 2.2, -13.3);
        bk.rotation.set(0, 0, 0);
      },
      animUpdate: (elapsed) => {
        if (!entity.completed) {
          bk.position.y = 2.0 + Math.sin(elapsed * 2.5 + idx * 1.4) * 0.25;
          bk.rotation.y = elapsed * 0.9 + idx;
        }
      },
    };
    entities.push(entity);
  });

  // Sealed archive door -> Dungeon shortcut (Unlock spell)
  const dungeonPortal = createPortalArchway(0x68b8e0, textures.runeCircleMap);
  dungeonPortal.group.position.set(0, 0, -13.6);
  group.add(dungeonPortal.group);
  const doorUnlocked = completedIds.has('lib_sealed_door');
  const sealEntity: WorldEntity = {
    id: 'lib_sealed_door',
    kind: doorUnlocked ? 'portal' : 'sealed_door',
    name: doorUnlocked ? '地下遺跡への書庫扉' : '封印された地下扉',
    description: doorUnlocked ? '地下遺跡へ続く転移門' : 'ルーンの鎖で閉ざされた扉。「クラウ・解錠」で開く',
    everydayActionLabel: doorUnlocked ? '入る' : undefined,
    spellIds: doorUnlocked ? [] : ['unlock'],
    position: new THREE.Vector3(0, 0, -13.6),
    radius: 3.6,
    mesh: dungeonPortal.group,
    completed: doorUnlocked,
    targetMap: 'dungeon',
    onCompleteVisual: () => {
      sealEntity.kind = 'portal';
      sealEntity.everydayActionLabel = '入る';
      sealEntity.spellIds = [];
      sealEntity.description = '封印が解け、地下遺跡へ入れるようになった';
    },
    animUpdate: (elapsed) => {
      dungeonPortal.ring.rotation.z = elapsed * (sealEntity.completed ? 0.55 : 0.12);
    },
  };
  entities.push(sealEntity);

  // Return portal to Courtyard
  const backPortal = createPortalArchway(0xe0aa5c, textures.runeCircleMap);
  backPortal.group.position.set(0, 0, 14.0);
  group.add(backPortal.group);
  entities.push({
    id: 'lib_back_courtyard',
    kind: 'portal',
    name: '中庭への扉',
    description: '星灯の中庭へ戻る',
    everydayActionLabel: '中庭へ戻る',
    spellIds: [],
    position: new THREE.Vector3(0, 0, 14.0),
    radius: 3.3,
    mesh: backPortal.group,
    completed: false,
    targetMap: 'courtyard',
    animUpdate: (elapsed) => {
      backPortal.ring.rotation.z = -elapsed * 0.35;
    },
  });

  return { id: 'library', group, colliders, entities, enemies, ambientUpdates, keyLight };
}

function buildGreenhouse(
  textures: ProceduralTextureSet,
  completedIds: Set<string>,
  isSoftwareGl: boolean,
): BuiltMap {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const entities: WorldEntity[] = [];
  const enemies: EnemyEntity[] = [];
  const ambientUpdates: Array<(elapsed: number, dt: number) => void> = [];

  const keyLight = makeRoomLighting(
    group,
    0xe6f8f0,
    0x4e6656,
    1.25,
    0xfff6dc,
    1.95,
    [12, 22, 10],
    isSoftwareGl,
  );

  // Atmospheric emerald daylight sky dome + translucent glass dome ribs
  group.add(createSkyDome(0x528f8b, 0x99cbc0, 0xe7f4e8));

  // Stone conservatory floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshStandardMaterial({
      map: textures.cobbleMap,
      bumpMap: textures.cobbleBump,
      bumpScale: 0.04,
      color: 0xffffff,
      roughness: 0.8,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle botanical mosaic ring centered beneath the cauldron
  const mossRing = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 9.2),
    new THREE.MeshBasicMaterial({
      map: textures.runeCircleMap,
      color: 0x6ab886,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  mossRing.rotation.x = -Math.PI / 2;
  mossRing.position.set(0, 0.025, -2.5);
  group.add(mossRing);

  // Arched iron glass ribs framing greenhouse
  const ribMat = new THREE.MeshStandardMaterial({
    color: 0x3b635a,
    roughness: 0.35,
    metalness: 0.72,
  });
  for (let z = -10; z <= 10; z += 5) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.24, 8, 28, Math.PI), ribMat);
    arch.position.set(0, 0, z);
    group.add(arch);
  }
  const glassCanopy = new THREE.Mesh(
    new THREE.CylinderGeometry(13.45, 13.45, 22, 24, 1, true, 0, Math.PI),
    new THREE.MeshBasicMaterial({
      color: 0xdff6ef,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glassCanopy.rotation.z = Math.PI / 2;
  glassCanopy.rotation.y = Math.PI / 2;
  group.add(glassCanopy);

  // Lush potted corner trees
  [
    [-10, -8],
    [10, -8],
    [-10, 6],
    [10, 6],
  ].forEach(([x, z], i) => {
    const t = createTree(i % 2 === 0 ? 'oak' : 'cypress', 0.82);
    t.position.set(x, 0, z);
    group.add(t);
    addWallCollider(colliders, x, z, 1.8, 1.8);
  });

  // Prof. Ellen NPC
  const ellen = createNpcMesh('ellen', textures.contactShadowMap);
  ellen.position.set(-4.2, 0, 2.5);
  ellen.rotation.y = 0.75;
  group.add(ellen);
  entities.push({
    id: 'npc_ellen',
    kind: 'npc',
    name: 'エレン先生',
    description: '薬草学と錬金調合を受け持つ優しい先生',
    everydayActionLabel: '話す',
    spellIds: [],
    position: new THREE.Vector3(-4.2, 0, 2.5),
    radius: 3.1,
    mesh: ellen,
    completed: false,
    dialogue: {
      speaker: 'エレン先生',
      role: '錬金薬草学・担当教諭',
      lines: [
        'いらっしゃい。今日は朝露ポーションの調合をしてみましょう。',
        '大釜には「アクア・湧水」で水を満たし、右の蒸留器には「ルミナ・灯火」で熱を宿すのよ。',
      ],
      questHint: '大釜と蒸留器の2つの調合工程を完了しよう',
    },
  });

  // Herbalist Ace Ceres (Rank #3, Verdant House Leader)
  const ceres = createNpcMesh('ceres', textures.contactShadowMap);
  ceres.position.set(4.5, 0, 2.2);
  ceres.rotation.y = -0.65;
  group.add(ceres);
  entities.push({
    id: 'npc_ceres',
    kind: 'npc',
    name: 'セレス先輩（学園3位）',
    description: '翠葉寮のリーダー。薬草と治癒の名手',
    everydayActionLabel: '話す',
    spellIds: [],
    position: new THREE.Vector3(4.5, 0, 2.2),
    radius: 3.3,
    mesh: ceres,
    completed: false,
    leaderId: 'ceres',
    dialogue: {
      speaker: 'セレス先輩',
      role: '翠葉寮リーダー · 学園順位3位',
      faction: 'verdant',
      lines: [
        'ふふっ、いい香りでしょう？ 迷宮では無理をせず、回復薬と魔力薬をしっかり用意するのよ。',
        '「翠葉寮」なら治癒と回復薬の効果がぐっと高まるから、深層に挑む子にぴったりよ。',
      ],
      questHint: '大講堂や派閥画面から「翠葉寮」に所属できる',
    },
  });

  // Alchemist Assistant Peko
  const peko = createNpcMesh('peko', textures.contactShadowMap);
  peko.position.set(-4.6, 0, -4.5);
  peko.rotation.y = 0.55;
  group.add(peko);
  entities.push({
    id: 'npc_peko',
    kind: 'npc',
    name: '錬金助手ペコ',
    description: '迷宮用のポーションを仕込む元気な助手',
    everydayActionLabel: '話す',
    spellIds: [],
    position: new THREE.Vector3(-4.6, 0, -4.5),
    radius: 3.1,
    mesh: peko,
    completed: false,
    dialogue: {
      speaker: '錬金助手ペコ',
      role: '翠葉寮 · 調合係',
      faction: 'verdant',
      lines: [
        'そこの調合棚で「回復薬(H)」と「魔力薬(J)」をいつでも作れるよ！',
        '地下迷宮ではMPが自然に回復しないから、魔力薬もあるとすごく安心だよ！',
      ],
      questHint: '右手の薬棚で[E]を押してポーションを調合しよう',
    },
  });

  // Potion Crafting Station ([E] crafts HP & MP potion!)
  const craftStation = createBench();
  craftStation.position.set(5.4, 0, -4.6);
  craftStation.rotation.y = -0.3;
  group.add(craftStation);
  addWallCollider(colliders, 5.4, -4.6, 2.1, 1.0);
  const potionGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({ color: 0x6ef0b4, emissive: 0x3ac484, emissiveIntensity: 1.2 }),
  );
  potionGem.position.set(5.4, 1.2, -4.6);
  group.add(potionGem);
  entities.push({
    id: 'gh_potion_bench',
    kind: 'alembic',
    name: '携帯ポーション調合台',
    description: '回復薬・魔力薬を調合して迷宮へ持ち込める',
    everydayActionLabel: '回復薬・魔力薬を調合',
    spellIds: [],
    position: new THREE.Vector3(5.4, 0, -4.6),
    radius: 3.3,
    mesh: craftStation,
    completed: false,
    questId: 'q_craft_potion',
    animUpdate: (elapsed) => {
      potionGem.rotation.y = elapsed * 1.4;
      potionGem.position.y = 1.22 + Math.sin(elapsed * 2.8) * 0.08;
    },
  });

  // Cauldron (Aqua quest step)
  const cauldron = createCauldron();
  cauldron.group.position.set(0, 0, -3.2);
  group.add(cauldron.group);
  addWallCollider(colliders, 0, -3.2, 2.1, 2.1);
  const cauldronDone = completedIds.has('gh_cauldron');
  if (cauldronDone) cauldron.liquid.visible = true;
  const cauldronEntity: WorldEntity = {
    id: 'gh_cauldron',
    kind: 'cauldron',
    name: '調合の大釜',
    description: cauldronDone ? '清らかな蒼い霊水が揺れている' : '空の大釜。「アクア・湧水」で水を満たそう',
    spellIds: cauldronDone ? [] : ['aqua'],
    position: new THREE.Vector3(0, 0, -3.2),
    radius: 3.7,
    mesh: cauldron.group,
    completed: cauldronDone,
    questId: 'q_greenhouse_potion',
    onCompleteVisual: () => {
      cauldron.liquid.visible = true;
    },
    animUpdate: (elapsed) => {
      if (cauldronEntity.completed) {
        cauldron.liquid.position.y = 1.48 + Math.sin(elapsed * 3.0) * 0.03;
      }
    },
  };
  entities.push(cauldronEntity);

  // Alembic (Lumina quest step)
  const alembic = createAlembic();
  alembic.group.position.set(5.4, 0, -2.5);
  group.add(alembic.group);
  addWallCollider(colliders, 5.4, -2.5, 2.4, 1.4);
  const alembicDone = completedIds.has('gh_alembic');
  if (alembicDone) {
    (alembic.burner.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.8;
    (alembic.burner.material as THREE.MeshStandardMaterial).color.setHex(0xffd068);
  }
  entities.push({
    id: 'gh_alembic',
    kind: 'alembic',
    name: '銅の蒸留器',
    description: alembicDone ? '温かな星火で穏やかに蒸留中' : '火が落ちた蒸留器。「ルミナ・灯火」で温めよう',
    spellIds: alembicDone ? [] : ['lumina'],
    position: new THREE.Vector3(5.4, 0, -2.5),
    radius: 3.7,
    mesh: alembic.group,
    completed: alembicDone,
    questId: 'q_greenhouse_potion',
    onCompleteVisual: () => {
      const m = alembic.burner.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = 1.8;
      m.color.setHex(0xffd068);
    },
  });

  // Decorative herb beds
  const decoBed = createHerbBed();
  decoBed.group.position.set(-5.8, 0, -5.2);
  decoBed.blossoms.scale.set(1.1, 1.1, 1.1);
  decoBed.blossoms.position.y = 0;
  group.add(decoBed.group);

  // Return portal
  const backPortal = createPortalArchway(0xe0aa5c, textures.runeCircleMap);
  backPortal.group.position.set(0, 0, 12.6);
  group.add(backPortal.group);
  entities.push({
    id: 'gh_back_courtyard',
    kind: 'portal',
    name: '中庭への扉',
    description: '星灯の中庭へ戻る',
    everydayActionLabel: '中庭へ戻る',
    spellIds: [],
    position: new THREE.Vector3(0, 0, 12.6),
    radius: 3.3,
    mesh: backPortal.group,
    completed: false,
    targetMap: 'courtyard',
    animUpdate: (elapsed) => {
      backPortal.ring.rotation.z = elapsed * 0.35;
    },
  });

  return { id: 'greenhouse', group, colliders, entities, enemies, ambientUpdates, keyLight };
}

function buildDungeon(
  textures: ProceduralTextureSet,
  completedIds: Set<string>,
  isSoftwareGl: boolean,
  dungeonSeed = 101,
  dungeonFloor = 1,
): BuiltMap {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const entities: WorldEntity[] = [];
  const enemies: EnemyEntity[] = [];
  const ambientUpdates: Array<(elapsed: number, dt: number) => void> = [];

  const layout = generateDungeonFloor(dungeonSeed, dungeonFloor);
  const { cols, rows, cellSize, wallRects } = layout;
  const totalW = cols * cellSize;
  const totalD = rows * cellSize;

  const keyLight = makeRoomLighting(
    group,
    0x6e8fa8,
    0x1d252e,
    0.88,
    0xdcecff,
    1.25,
    [10, 24, 12],
    isSoftwareGl,
  );

  // Stone dungeon floor covering the entire procedural grid
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.dungeonMap,
    bumpMap: textures.dungeonBump,
    bumpScale: 0.06,
    color: dungeonFloor >= 3 ? 0x9fa8c8 : 0xffffff,
    roughness: 0.86,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(totalW + 4, totalD + 4), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Dark carved ceiling above rooms to reinforce subterranean Mystery Dungeon atmosphere
  const ceilMat = new THREE.MeshStandardMaterial({
    color: 0x161b24,
    roughness: 0.96,
  });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(totalW + 6, totalD + 6), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = 5.4;
  group.add(ceil);

  // Merged horizontal AABB stone wall segments
  const wallH = 5.2;
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    color: dungeonFloor >= 3 ? 0x525670 : 0x616b78,
    roughness: 0.9,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x2a313c,
    roughness: 0.85,
  });
  for (const r of wallRects) {
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(r.w, wallH, r.d), wallMat);
    wMesh.position.set(r.x, wallH / 2, r.z);
    group.add(wMesh);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(r.w + 0.06, 0.25, r.d + 0.06), capMat);
    trim.position.set(r.x, 0.125, r.z);
    group.add(trim);

    addWallCollider(colliders, r.x, r.z, r.w, r.d);
  }

  // Room braziers (cap PointLights to 4 for crisp WebGL performance)
  layout.braziers.forEach((bp, idx) => {
    const hex = dungeonFloor >= 3 ? 0x72b6f5 : idx % 2 === 0 ? 0xff9a38 : 0x62d9f2;
    const b = createBrazier(hex);
    b.group.position.set(bp.x, 0, bp.z);
    group.add(b.group);
    ambientUpdates.push((elapsed) => {
      b.flame.scale.set(
        1 + Math.sin(elapsed * 8 + idx) * 0.12,
        1 + Math.cos(elapsed * 10 + idx) * 0.18,
        1 + Math.sin(elapsed * 7 + idx) * 0.12,
      );
    });
    if (idx < 4) {
      const pl = new THREE.PointLight(hex, 2.8, 17);
      pl.position.set(bp.x, 2.8, bp.z);
      group.add(pl);
    }
  });

  // Descending stairs to the next Mystery Dungeon floor (or B5F Sanctum from B4F)
  const isLastProceduralFloor = layout.floor >= 4;
  const stairs = createDungeonStairs(textures.runeCircleMap);
  stairs.group.position.set(layout.stairs.x, 0, layout.stairs.z);
  group.add(stairs.group);
  entities.push({
    id: 'dungeon_stairs_down',
    kind: 'stairs',
    name: isLastProceduralFloor ? '深層の星廟（B5F）への下り階段' : `B${layout.floor + 1}Fへの下り階段`,
    description: isLastProceduralFloor
      ? 'この階の魔物をすべて倒すと最下層（B5F）の星廟へ降りられる'
      : 'この階の魔物をすべて倒すと次の階層へ降りられる',
    everydayActionLabel: isLastProceduralFloor ? 'B5F・星廟へ降りる' : `B${layout.floor + 1}Fへ降りる`,
    spellIds: [],
    position: new THREE.Vector3(layout.stairs.x, 0, layout.stairs.z),
    radius: 3.4,
    mesh: stairs.group,
    completed: false,
    targetMap: isLastProceduralFloor ? 'sanctum' : 'dungeon',
    animUpdate: (elapsed) => {
      stairs.glowRing.rotation.z = elapsed * 0.55;
      (stairs.beacon.material as THREE.MeshBasicMaterial).opacity =
        0.2 + Math.sin(elapsed * 3.0) * 0.08;
    },
  });

  // Return portal back to academy courtyard tucked in diagonal corner of spawn room
  // so it never blocks the player's forward sightline down any cardinal corridor
  const spawnRoom = layout.rooms[0];
  const corner = gridToWorld(
    spawnRoom.x + spawnRoom.w - 1,
    spawnRoom.z + spawnRoom.h - 1,
    cols,
    rows,
    cellSize,
  );
  const bpX = corner.x - 0.55;
  const bpZ = corner.z - 0.55;
  const backPortal = createPortalArchway(0xe0aa5c, textures.runeCircleMap);
  backPortal.group.position.set(bpX, 0, bpZ);
  backPortal.group.scale.setScalar(0.74);
  backPortal.group.rotation.y = Math.atan2(layout.spawn.x - bpX, layout.spawn.z - bpZ);
  group.add(backPortal.group);
  entities.push({
    id: 'dungeon_back_courtyard',
    kind: 'portal',
    name: '中庭への帰還門',
    description: '星灯の中庭へ撤退・帰還する（迷宮の挑戦は終了）',
    everydayActionLabel: '中庭へ戻る',
    spellIds: [],
    position: new THREE.Vector3(bpX, 0, bpZ),
    radius: 2.9,
    mesh: backPortal.group,
    completed: false,
    targetMap: 'courtyard',
    animUpdate: (elapsed) => {
      backPortal.ring.rotation.z = elapsed * 0.4;
    },
  });

  // Treasure chests in side rooms
  layout.chests.forEach((c) => {
    const chestDone = completedIds.has(c.id);
    const chest = createTreasureChest();
    chest.group.position.set(c.x, 0, c.z);
    if (chestDone) {
      chest.lid.rotation.x = -1.25;
      chest.glow.visible = false;
    }
    group.add(chest.group);
    entities.push({
      id: c.id,
      kind: 'chest',
      name: chestDone ? '空の宝箱' : '迷宮の宝箱',
      description: chestDone ? 'すでに中身を回収した' : '回復薬や魔力薬、星冠ポイントが入っている',
      everydayActionLabel: chestDone ? undefined : '宝箱を開ける',
      spellIds: [],
      position: new THREE.Vector3(c.x, 0, c.z),
      radius: 2.8,
      mesh: chest.group,
      completed: chestDone,
      questId: 'q_mystery_chest',
      onCompleteVisual: () => {
        chest.lid.rotation.x = -1.25;
        chest.glow.visible = false;
      },
      animUpdate: (elapsed) => {
        if (chest.glow.visible) {
          chest.glow.position.y = 0.78 + Math.sin(elapsed * 3.0) * 0.1;
        }
      },
    });
  });

  // Even-floor once-per-challenge healing shrine (B2F & B4F)
  if (layout.shrine) {
    const shrineObj = createHealingShrine(textures.runeCircleMap);
    shrineObj.group.position.set(layout.shrine.x, 0, layout.shrine.z);
    shrineObj.group.scale.setScalar(0.86);
    group.add(shrineObj.group);
    const dimShrine = () => {
      const wm = shrineObj.water.material as THREE.MeshStandardMaterial;
      wm.color.setHex(0x6b7684);
      wm.emissive.setHex(0x1f2833);
      wm.emissiveIntensity = 0.2;
      const lm = shrineObj.lotus.material as THREE.MeshStandardMaterial;
      lm.color.setHex(0x9aa3b2);
      lm.emissive.setHex(0x283240);
      lm.emissiveIntensity = 0.15;
    };
    const alreadyUsed = completedIds.has(layout.shrine.id);
    if (alreadyUsed) dimShrine();
    entities.push({
      id: layout.shrine.id,
      kind: 'shrine',
      name: '恵みの星泉',
      description: '挑戦ごとに1度だけ体力と魔力を全回復できる',
      everydayActionLabel: alreadyUsed ? undefined : '泉で回復する（残り1回）',
      spellIds: [],
      position: new THREE.Vector3(layout.shrine.x, 0, layout.shrine.z),
      radius: 3.4,
      mesh: shrineObj.group,
      completed: alreadyUsed,
      onCompleteVisual: dimShrine,
      animUpdate: (elapsed) => {
        shrineObj.lotus.position.y = 1.65 + Math.sin(elapsed * 2.4) * 0.14;
        shrineObj.lotus.rotation.y = elapsed * 0.85;
      },
    });
  }

  // Depth-scaled enemies across non-spawn rooms
  const floorScale = 1 + (layout.floor - 1) * 0.2;
  layout.enemies.forEach((s, idx) => {
    const baseHp = s.archetype === 'golem' ? 128 : s.archetype === 'wisp' ? 68 : 56;
    const baseDmg = s.archetype === 'golem' ? 22 : s.archetype === 'wisp' ? 15 : 11;
    const baseSpeed = s.archetype === 'golem' ? 2.4 : s.archetype === 'wisp' ? 2.9 : 3.0;
    const range = s.archetype === 'wisp' ? 11.0 : s.archetype === 'golem' ? 3.6 : 1.9;
    const hp = Math.round(baseHp * floorScale);
    const dmg = Math.round(baseDmg * (1 + (layout.floor - 1) * 0.14));

    const visual = createEnemyMesh(s.archetype, textures.contactShadowMap);
    visual.group.position.set(s.x, 0, s.z);
    group.add(visual.group);
    enemies.push({
      id: s.id,
      name: s.name,
      archetype: s.archetype,
      position: new THREE.Vector3(s.x, 0, s.z),
      velocity: new THREE.Vector3(),
      hp,
      maxHp: hp,
      speed: baseSpeed,
      attackDamage: dmg,
      attackRange: range,
      attackCooldown: 1.4 + idx * 0.3,
      telegraphTimer: 0,
      telegraphActive: false,
      stunTimer: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      alive: true,
      visual,
      baseY: 0,
      orbitDir: idx % 2 === 0 ? 1 : -1,
    });
  });

  return {
    id: 'dungeon',
    group,
    colliders,
    entities,
    enemies,
    ambientUpdates,
    keyLight,
    dungeonLayout: layout,
  };
}

function buildSanctum(
  textures: ProceduralTextureSet,
  completedIds: Set<string>,
  isSoftwareGl: boolean,
): BuiltMap {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const entities: WorldEntity[] = [];
  const enemies: EnemyEntity[] = [];
  const ambientUpdates: Array<(elapsed: number, dt: number) => void> = [];

  const keyLight = makeRoomLighting(
    group,
    0x6d68b8,
    0x16142e,
    0.92,
    0xe8dcff,
    1.35,
    [12, 26, 14],
    isSoftwareGl,
  );

  // Starlight indigo-violet sky dome overhead
  group.add(createSkyDome(0x0b0d24, 0x201d4f, 0x473a7a));

  // Circular-framed cosmic sanctum arena floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 46),
    new THREE.MeshStandardMaterial({
      map: textures.dungeonMap,
      bumpMap: textures.dungeonBump,
      bumpScale: 0.05,
      color: 0xb7a9e6,
      roughness: 0.72,
      metalness: 0.16,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Giant glowing amethyst-gold rune medallion in center arena
  const centerCircle = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({
      map: textures.runeCircleMap,
      color: 0xbfa2ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.set(0, 0.03, -2.0);
  group.add(centerCircle);
  ambientUpdates.push((elapsed) => {
    centerCircle.rotation.z = elapsed * 0.06;
  });

  // Overhead rotating golden astrolabe rings for grand boss landmark framing
  const astroGold = new THREE.MeshStandardMaterial({
    color: 0xf0c252,
    roughness: 0.25,
    metalness: 0.88,
    emissive: 0x5c3e12,
    emissiveIntensity: 0.35,
  });
  const astroRing1 = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.22, 10, 48), astroGold);
  astroRing1.position.set(0, 12.2, -2.0);
  astroRing1.rotation.x = Math.PI / 2.25;
  group.add(astroRing1);
  const astroRing2 = new THREE.Mesh(new THREE.TorusGeometry(10.2, 0.18, 10, 40), astroGold);
  astroRing2.position.set(0, 12.2, -2.0);
  astroRing2.rotation.x = -Math.PI / 3.1;
  group.add(astroRing2);
  ambientUpdates.push((elapsed) => {
    astroRing1.rotation.z = elapsed * 0.12;
    astroRing2.rotation.y = elapsed * 0.18;
  });

  // Perimeter low balustrade walls & towering runic pillars
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    color: 0x3b3860,
    roughness: 0.82,
  });
  const pillarMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    color: 0x4b4675,
    roughness: 0.72,
  });

  [
    [0, -21, 44, 6.5, 1.5],
    [0, 21, 44, 5.2, 1.5],
    [-21, 0, 1.5, 5.2, 44],
    [21, 0, 1.5, 5.2, 44],
  ].forEach(([x, z, w, h, d]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    wall.position.set(x, h / 2, z);
    group.add(wall);
  });

  [
    [-11.5, 6.5],
    [11.5, 6.5],
    [-11.5, -10.5],
    [11.5, -10.5],
  ].forEach(([x, z]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 9.5, 8), pillarMat);
    p.position.set(x, 4.75, z);
    p.castShadow = true;
    group.add(p);
    addWallCollider(colliders, x, z, 2.5, 2.5);

    const band = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.08, 8, 16), astroGold);
    band.rotation.x = Math.PI / 2;
    band.position.set(x, 4.2, z);
    group.add(band);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: 0xcab8ff,
        emissive: 0x8d6bff,
        emissiveIntensity: 1.75,
      }),
    );
    crystal.position.set(x, 9.9, z);
    group.add(crystal);
  });

  // Braziers flanking the sanctum aisle
  [
    [-5.8, 13.5, 0xa78bfa],
    [5.8, 13.5, 0xa78bfa],
    [-6.8, -14.5, 0xf2c14e],
    [6.8, -14.5, 0xf2c14e],
  ].forEach(([x, z, hex], idx) => {
    const b = createBrazier(hex);
    b.group.position.set(x, 0, z);
    group.add(b.group);
    ambientUpdates.push((elapsed) => {
      b.flame.scale.set(
        1 + Math.sin(elapsed * 8 + idx) * 0.14,
        1 + Math.cos(elapsed * 11 + idx) * 0.2,
        1 + Math.sin(elapsed * 7 + idx) * 0.14,
      );
    });
  });

  // Atmospheric point lights
  [
    [0, 5.5, -2.0, 0x9b82ff, 4.5],
    [-10.5, 3.2, 10.5, 0x52f2d2, 2.8],
  ].forEach(([x, y, z, hex, intensity]) => {
    const pl = new THREE.PointLight(hex, intensity, 28);
    pl.position.set(x, y, z);
    group.add(pl);
  });

  // Healing Fountain Shrine inside Sanctum ([E] restores HP & MP)
  const shrine = createHealingShrine(textures.runeCircleMap);
  shrine.group.position.set(-10.5, 0, 10.5);
  group.add(shrine.group);
  addWallCollider(colliders, -10.5, 10.5, 3.2, 3.2);
  entities.push({
    id: 'sanctum_shrine',
    kind: 'shrine',
    name: '恵みの星泉',
    description: '挑戦ごとに1度だけ体力と魔力を全回復できる',
    everydayActionLabel: '泉で回復する（残り1回）',
    spellIds: [],
    position: new THREE.Vector3(-10.5, 0, 10.5),
    radius: 4.2,
    mesh: shrine.group,
    completed: false,
    onCompleteVisual: () => {
      const waterMat = shrine.water.material as THREE.MeshStandardMaterial;
      waterMat.color.setHex(0x6b7684);
      waterMat.emissive.setHex(0x1f2833);
      waterMat.emissiveIntensity = 0.2;
      const lotusMat = shrine.lotus.material as THREE.MeshStandardMaterial;
      lotusMat.color.setHex(0x9aa3b2);
      lotusMat.emissive.setHex(0x283240);
      lotusMat.emissiveIntensity = 0.15;
    },
    animUpdate: (elapsed) => {
      shrine.lotus.position.y = 1.65 + Math.sin(elapsed * 2.4) * 0.14;
      shrine.lotus.rotation.y = elapsed * 0.85;
    },
  });

  // Grand conquest seal crystal at north shrine
  const seal = createCrystalSeal(textures.runeCircleMap);
  seal.group.position.set(0, 0, -16.2);
  seal.group.scale.setScalar(1.25);
  group.add(seal.group);
  addWallCollider(colliders, 0, -16.2, 3.0, 3.0);
  const sealDone = completedIds.has('sanctum_seal');
  entities.push({
    id: 'sanctum_seal',
    kind: 'crystal_seal',
    name: '深層の大結晶',
    description: sealDone
      ? '星廟が完全に浄化され、黄金の光が満ちている'
      : '巨像と守護者を倒し、「クラウ・解錠」で深層を制覇しよう！',
    spellIds: ['unlock'],
    position: new THREE.Vector3(0, 0, -16.2),
    radius: 5.0,
    mesh: seal.group,
    completed: sealDone,
    onCompleteVisual: () => {
      const m = seal.crystal.material as THREE.MeshStandardMaterial;
      m.color.setHex(0xffe89e);
      m.emissive.setHex(0xffc042);
      m.emissiveIntensity = 2.2;
    },
    animUpdate: (elapsed) => {
      seal.crystal.rotation.y = elapsed * 1.1;
      seal.crystal.position.y = 2.45 + Math.sin(elapsed * 2.2) * 0.18;
      seal.halo.rotation.z = elapsed * 0.55;
    },
  });

  // Return portal back to Dungeon
  const backPortal = createPortalArchway(0x5c98b8, textures.runeCircleMap);
  backPortal.group.position.set(0, 0, 19.2);
  group.add(backPortal.group);
  entities.push({
    id: 'sanctum_back_dungeon',
    kind: 'portal',
    name: '地下迷宮への門',
    description: '不思議な地下迷宮へ戻る',
    everydayActionLabel: '迷宮へ戻る',
    spellIds: [],
    position: new THREE.Vector3(0, 0, 19.2),
    radius: 3.4,
    mesh: backPortal.group,
    completed: false,
    targetMap: 'dungeon',
    animUpdate: (elapsed) => {
      backPortal.ring.rotation.z = elapsed * 0.4;
    },
  });

  // Boss + 2 Sentinels
  const spawns: Array<{
    id: string;
    name: string;
    archetype: EnemyArchetype;
    x: number;
    z: number;
    hp: number;
    speed: number;
    dmg: number;
    range: number;
  }> = [
    {
      id: 'sanctum_boss',
      name: '星喰らいの巨像',
      archetype: 'boss',
      x: 0,
      z: -6.5,
      hp: 290,
      speed: 2.3,
      dmg: 26,
      range: 14.0,
    },
    {
      id: 'sanctum_wisp_l',
      name: '星廟のウィスプ',
      archetype: 'wisp',
      x: -7.5,
      z: -1.5,
      hp: 76,
      speed: 3.1,
      dmg: 16,
      range: 12.0,
    },
    {
      id: 'sanctum_golem_r',
      name: '守護ゴーレム',
      archetype: 'golem',
      x: 7.5,
      z: -2.0,
      hp: 125,
      speed: 2.4,
      dmg: 22,
      range: 3.6,
    },
  ];

  spawns.forEach((s, idx) => {
    const visual = createEnemyMesh(s.archetype, textures.contactShadowMap);
    visual.group.position.set(s.x, 0, s.z);
    group.add(visual.group);
    enemies.push({
      id: s.id,
      name: s.name,
      archetype: s.archetype,
      position: new THREE.Vector3(s.x, 0, s.z),
      velocity: new THREE.Vector3(),
      hp: s.hp,
      maxHp: s.hp,
      speed: s.speed,
      attackDamage: s.dmg,
      attackRange: s.range,
      attackCooldown: 1.8 + idx * 0.45,
      telegraphTimer: 0,
      telegraphActive: false,
      stunTimer: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      alive: true,
      visual,
      baseY: 0,
      orbitDir: idx % 2 === 0 ? 1 : -1,
    });
  });

  return { id: 'sanctum', group, colliders, entities, enemies, ambientUpdates, keyLight };
}

function buildHall(
  textures: ProceduralTextureSet,
  completedIds: Set<string>,
  isSoftwareGl: boolean,
): BuiltMap {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const entities: WorldEntity[] = [];
  const enemies: EnemyEntity[] = [];
  const ambientUpdates: Array<(elapsed: number, dt: number) => void> = [];

  const keyLight = makeRoomLighting(
    group,
    0xf7e7c8,
    0x402d20,
    1.15,
    0xffe6b8,
    1.65,
    [10, 22, 12],
    isSoftwareGl,
  );

  // Warm marble hall floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshStandardMaterial({
      map: textures.cobbleMap,
      bumpMap: textures.cobbleBump,
      bumpScale: 0.03,
      color: 0xe6d8c3,
      roughness: 0.56,
      metalness: 0.08,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Grand crimson carpet aisle leading to the Ranking Monument
  const carpet = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 24),
    new THREE.MeshStandardMaterial({ color: 0x7a2626, roughness: 0.88 }),
  );
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, 0.025, 1.5);
  group.add(carpet);

  const goldEdge = new THREE.Mesh(
    new THREE.PlaneGeometry(4.76, 24.3),
    new THREE.MeshStandardMaterial({ color: 0xd8a944, roughness: 0.35, metalness: 0.72 }),
  );
  goldEdge.rotation.x = -Math.PI / 2;
  goldEdge.position.set(0, 0.018, 1.5);
  group.add(goldEdge);

  // Walls and arched colonnade
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    color: 0x5d4c3e,
    roughness: 0.82,
  });
  [
    [0, -16, 34, 9.5, 1.2],
    [0, 16, 34, 9.5, 1.2],
    [-16, 0, 1.2, 9.5, 34],
    [16, 0, 1.2, 9.5, 34],
  ].forEach(([x, z, w, h, d]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    wall.position.set(x, h / 2, z);
    group.add(wall);
  });

  // Roof ceiling
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshStandardMaterial({ color: 0x2d231b, roughness: 0.92 }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 9.4;
  group.add(ceiling);

  // Columns and faction banners
  [
    [-10.5, -8.5, 0xd4a448],
    [10.5, -8.5, 0x6f86e8],
    [-10.5, 2.5, 0x4f9e68],
    [10.5, 2.5, 0xd4a448],
  ].forEach(([x, z, hex]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 9.2, 10), wallMat);
    col.position.set(x, 4.6, z);
    col.castShadow = true;
    group.add(col);
    addWallCollider(colliders, x, z, 1.6, 1.6);

    const banner = createAcademyBanner(hex);
    banner.position.set(x > 0 ? x - 0.82 : x + 0.82, 4.2, z);
    banner.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(banner);
  });

  // Ranking Monument (centerpiece north)
  const monument = createRankingMonument(textures.runeCircleMap);
  monument.position.set(0, 0, -10.5);
  group.add(monument);
  addWallCollider(colliders, 0, -10.5, 4.4, 2.4);
  entities.push({
    id: 'hall_ranking_board',
    kind: 'board',
    name: '星冠杯・順位碑',
    description: '学園順位（1位〜12位）と三派閥の情報を確認する',
    everydayActionLabel: '順位・派閥を開く',
    spellIds: [],
    position: new THREE.Vector3(0, 0, -10.5),
    radius: 4.5,
    mesh: monument,
    completed: false,
  });

  // Two hall braziers flanking the Ranking Monument (q_hall_banner)
  [
    [-5.2, -9.2, 'hall_brazier_l', '西の聖火燭台'],
    [5.2, -9.2, 'hall_brazier_r', '東の聖火燭台'],
  ].forEach(([x, z, id, name], idx) => {
    const done = completedIds.has(id as string);
    const b = createBrazier(done ? 0xffc842 : 0x5c6878);
    b.group.position.set(x as number, 0, z as number);
    b.flame.visible = done;
    group.add(b.group);
    addWallCollider(colliders, x as number, z as number, 1.4, 1.4);
    entities.push({
      id: id as string,
      kind: 'lantern',
      name: name as string,
      description: done ? '星冠の聖火が力強く燃えている' : '「ルミナ・灯火」で講堂の聖火を掲げよう',
      spellIds: ['lumina'],
      position: new THREE.Vector3(x as number, 0, z as number),
      radius: 3.2,
      mesh: b.group,
      completed: done,
      questId: 'q_hall_banner',
      onCompleteVisual: () => {
        b.flame.visible = true;
        const fm = b.flame.material as THREE.MeshStandardMaterial;
        fm.color.setHex(0xffe484);
        fm.emissive.setHex(0xffb838);
        fm.emissiveIntensity = 2.0;
      },
      animUpdate: (elapsed) => {
        if (b.flame.visible) {
          b.flame.scale.set(
            1 + Math.sin(elapsed * 9 + idx) * 0.14,
            1 + Math.cos(elapsed * 11 + idx) * 0.2,
            1 + Math.sin(elapsed * 7 + idx) * 0.14,
          );
        }
      },
    });
  });

  // Three Faction Altars
  const altars: Array<{ id: string; factionId: FactionId; name: string; label: string; desc: string; x: number; z: number; hex: number }> = [
    {
      id: 'altar_dawn',
      factionId: 'dawn',
      name: '暁星会の祭壇',
      label: '暁星会に所属する',
      desc: '攻撃魔法ダメージ +15%（会長シオン）',
      x: -7.6,
      z: -3.2,
      hex: 0xd4a448,
    },
    {
      id: 'altar_verdant',
      factionId: 'verdant',
      name: '翠葉寮の祭壇',
      label: '翠葉寮に所属する',
      desc: '治癒・回復薬の効果 +25%（先輩セレス）',
      x: -7.6,
      z: 4.4,
      hex: 0x4f9e68,
    },
    {
      id: 'altar_astral',
      factionId: 'astral',
      name: '蒼月塔の祭壇',
      label: '蒼月塔に所属する',
      desc: '魔泉回復 +20% / CT -15%（首席レイナ）',
      x: 7.6,
      z: -3.2,
      hex: 0x6f86e8,
    },
  ];
  altars.forEach((a, idx) => {
    const pedestal = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.12, 1.05, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.72 }),
    );
    base.position.y = 0.52;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({
        color: a.hex,
        emissive: a.hex,
        emissiveIntensity: 1.35,
        metalness: 0.35,
        roughness: 0.18,
      }),
    );
    gem.position.y = 1.65;
    pedestal.add(base, gem);
    pedestal.position.set(a.x, 0, a.z);
    group.add(pedestal);
    addWallCollider(colliders, a.x, a.z, 2.0, 2.0);
    entities.push({
      id: a.id,
      kind: 'faction_altar',
      factionId: a.factionId,
      name: a.name,
      description: a.desc,
      everydayActionLabel: a.label,
      spellIds: [],
      position: new THREE.Vector3(a.x, 0, a.z),
      radius: 3.1,
      mesh: pedestal,
      completed: false,
      animUpdate: (elapsed) => {
        gem.position.y = 1.65 + Math.sin(elapsed * 2.3 + idx) * 0.14;
        gem.rotation.y = elapsed * 0.9;
      },
    });
  });

  // Warm chandelier lights
  [
    [0, 6.2, -6],
    [0, 6.2, 6],
  ].forEach(([x, y, z]) => {
    const pl = new THREE.PointLight(0xffd28c, 3.6, 28);
    pl.position.set(x, y, z);
    group.add(pl);
  });

  // NPCs in Grand Hall: Shion (Dawn leader), Nina (Newspaper club), Victor (Gatekeeper)
  const shion = createNpcMesh('shion', textures.contactShadowMap);
  shion.position.set(-4.2, 0, 1.5);
  shion.rotation.y = 0.6;
  group.add(shion);
  entities.push({
    id: 'npc_shion',
    kind: 'npc',
    leaderId: 'shion',
    name: 'シオン会長',
    description: '生徒会長・暁星会リーダー',
    everydayActionLabel: '話す',
    spellIds: [],
    position: new THREE.Vector3(-4.2, 0, 1.5),
    radius: 3.2,
    mesh: shion,
    completed: false,
    dialogue: {
      speaker: 'シオン会長',
      role: '生徒会長・暁星会リーダー',
      faction: 'dawn',
      lines: [
        '星冠杯へようこそ。順位碑の頂点「星冠の首席」を巡り、三派閥が競い合っている。',
        '正面から闇を打ち払うなら我が暁星会だ。まずは講堂の両脇の聖火を灯してみせてくれ！',
      ],
      questHint: '順位碑の両脇の燭台に「ルミナ・灯火」を灯そう',
    },
  });

  const nina = createNpcMesh('nina', textures.contactShadowMap);
  nina.position.set(4.5, 0, 3.2);
  nina.rotation.y = -0.5;
  group.add(nina);
  entities.push({
    id: 'npc_nina',
    kind: 'npc',
    name: '新聞部ニナ',
    description: '学院の最新ゴシップと順位を追う元気な記者',
    everydayActionLabel: '話す',
    spellIds: [],
    position: new THREE.Vector3(4.5, 0, 3.2),
    radius: 3.1,
    mesh: nina,
    completed: false,
    dialogue: {
      speaker: '新聞部ニナ',
      role: '学園新聞・特派員',
      lines: [
        'スクープだよ！今年の星冠杯は新入生も地下迷宮から一気に首位を狙えるんだって！',
        'シオン会長（大講堂）、セレス先輩（温室）、レイナ先輩（大書庫）の3人に話を聞いてみて！',
      ],
      questHint: '三派閥のリーダー3人と会話して学院の勢力図を知ろう',
    },
  });

  const victor = createNpcMesh('victor', textures.contactShadowMap);
  victor.position.set(2.8, 0, 9.5);
  victor.rotation.y = -2.4;
  group.add(victor);
  entities.push({
    id: 'npc_victor',
    kind: 'npc',
    name: '門番ヴィクター',
    description: '誓約の祭壇を守る歴戦の守護者',
    everydayActionLabel: '話す',
    spellIds: [],
    position: new THREE.Vector3(2.8, 0, 9.5),
    radius: 3.1,
    mesh: victor,
    completed: false,
    dialogue: {
      speaker: '門番ヴィクター',
      role: '大講堂・守護門番',
      faction: 'dawn',
      lines: [
        '暁星会・翠葉寮・蒼月塔、一度誓いを立てた派閥はもう変更できんぞ。',
        '派閥ごとに攻撃強化・回復強化・魔力循環の恩恵がある。己の戦い方を信じて進め！',
      ],
      questHint: '物語の導きに沿って学園の困りごとを解決し、地下迷宮へ挑もう',
    },
  });

  // Return portal to courtyard
  const backPortal = createPortalArchway(0xe0aa5c, textures.runeCircleMap);
  backPortal.group.position.set(0, 0, 14.5);
  group.add(backPortal.group);
  entities.push({
    id: 'hall_back_courtyard',
    kind: 'portal',
    name: '中庭への扉',
    description: '星灯の中庭へ戻る',
    everydayActionLabel: '中庭へ戻る',
    spellIds: [],
    position: new THREE.Vector3(0, 0, 14.5),
    radius: 3.4,
    mesh: backPortal.group,
    completed: false,
    targetMap: 'courtyard',
    animUpdate: (elapsed) => {
      backPortal.ring.rotation.z = elapsed * 0.4;
    },
  });

  return { id: 'hall', group, colliders, entities, enemies, ambientUpdates, keyLight };
}

function buildTraining(
  textures: ProceduralTextureSet,
  completedIds: Set<string>,
  isSoftwareGl: boolean,
): BuiltMap {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const entities: WorldEntity[] = [];
  const enemies: EnemyEntity[] = [];
  const ambientUpdates: Array<(elapsed: number, dt: number) => void> = [];

  const keyLight = makeRoomLighting(
    group,
    0xcbe6ff,
    0x4c624e,
    1.15,
    0xfff3d4,
    1.85,
    [14, 24, 14],
    isSoftwareGl,
  );

  group.add(createSkyDome(0x5b8cb8, 0x9ac1de, 0xe8f1f5));

  // Training ground packed earth & stone arena
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshStandardMaterial({
      map: textures.cobbleMap,
      bumpMap: textures.cobbleBump,
      bumpScale: 0.04,
      color: 0xd8cdb8,
      roughness: 0.88,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Outer grass terrace ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(18, 42, 32),
    new THREE.MeshStandardMaterial({ color: 0x5c854f, roughness: 0.96 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.02;
  group.add(ring);

  // Low training balustrade perimeter
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x6f5740, roughness: 0.85 });
  [
    [0, -17.5, 36, 1.4, 0.8],
    [0, 17.5, 36, 1.4, 0.8],
    [-17.5, 0, 0.8, 1.4, 36],
    [17.5, 0, 0.8, 1.4, 36],
  ].forEach(([x, z, w, h, d]) => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fenceMat);
    f.position.set(x, h / 2, z);
    group.add(f);
  });

  // Corner trees outside fence
  [
    [-20, -16],
    [20, -16],
    [-21, 8],
    [21, 8],
  ].forEach(([x, z], i) => {
    const t = createTree(i % 2 === 0 ? 'oak' : 'cypress', 1.15);
    t.position.set(x, 0, z);
    group.add(t);
  });

  // 3 Magic target dummies for q_training_dummies (shoot with ignis/tempest/radiance!)
  [
    [-6.2, -5.5, 'dummy_1', 'ルーン標的・壱'],
    [0, -8.5, 'dummy_2', 'ルーン標的・弐'],
    [6.2, -5.5, 'dummy_3', 'ルーン標的・参'],
  ].forEach(([x, z, id, name], idx) => {
    const done = completedIds.has(id as string);
    const dummy = createTrainingDummy();
    dummy.group.position.set(x as number, 0, z as number);
    if (done) {
      const m = dummy.core.material as THREE.MeshStandardMaterial;
      m.color.setHex(0x6bd490);
      m.emissive.setHex(0x36a85d);
      m.emissiveIntensity = 0.7;
    }
    group.add(dummy.group);
    addWallCollider(colliders, x as number, z as number, 1.4, 1.4);
    entities.push({
      id: id as string,
      kind: 'dummy',
      name: name as string,
      description: done
        ? '実技命中クリア！'
        : '「イグニス・火球」などの攻撃魔法を撃ち込んで命中させよう！',
      spellIds: ['ignis', 'tempest', 'radiance'],
      position: new THREE.Vector3(x as number, 0, z as number),
      radius: 2.2,
      mesh: dummy.group,
      completed: done,
      questId: 'q_training_dummies',
      onCompleteVisual: () => {
        const m = dummy.core.material as THREE.MeshStandardMaterial;
        m.color.setHex(0x6bd490);
        m.emissive.setHex(0x36a85d);
        m.emissiveIntensity = 0.9;
      },
      animUpdate: (elapsed) => {
        dummy.core.rotation.y = elapsed * (done ? 0.8 : 2.2) + idx;
      },
    });
  });

  // Instructor Garen, Student Kai, and Healer Yuzu
  const garen = createNpcMesh('garen', textures.contactShadowMap);
  garen.position.set(-5.8, 0, 5.2);
  garen.rotation.y = 0.6;
  group.add(garen);
  entities.push({
    id: 'npc_garen',
    kind: 'npc',
    name: 'ガレン教官',
    description: '攻撃魔導の実技を担当する熱血教官',
    everydayActionLabel: '話す',
    spellIds: [],
    position: new THREE.Vector3(-5.8, 0, 5.2),
    radius: 3.1,
    mesh: garen,
    completed: false,
    dialogue: {
      speaker: 'ガレン教官',
      role: '戦術魔導・実技教官',
      faction: 'dawn',
      lines: [
        '迷宮に潜るなら、まずは腕試しだ！奥の3体のルーン標的に攻撃魔法を当ててみろ。',
        '魔物は弱点が違う。スライムには火球、ウィスプには閃光、ゴーレムには雷槍が効くぞ！',
      ],
      questHint: '3体の標的に攻撃魔法（火球・雷槍・閃光）を命中させよう',
    },
  });

  const kai = createNpcMesh('kai', textures.contactShadowMap);
  kai.position.set(6.6, 0, 5.0);
  kai.rotation.y = -0.68;
  group.add(kai);
  entities.push({
    id: 'npc_kai',
    kind: 'npc',
    name: '新入生カイ',
    description: '地下迷宮の宝箱に憧れる元気な一年生',
    everydayActionLabel: '話す',
    spellIds: [],
    position: new THREE.Vector3(6.6, 0, 5.0),
    radius: 3.0,
    mesh: kai,
    completed: false,
    dialogue: {
      speaker: '新入生カイ',
      role: '1年・迷宮探検志望',
      faction: 'astral',
      lines: [
        '地下迷宮は入るたびに形が変わる不思議なダンジョンなんだって！',
        '脇道の部屋には宝箱が隠されてるから、階段を降りる前に探してみるといいよ！',
      ],
      questHint: '地下迷宮で宝箱を見つけて開けよう',
    },
  });

  const yuzu = createNpcMesh('yuzu', textures.contactShadowMap);
  yuzu.position.set(8.0, 0, -2.2);
  yuzu.rotation.y = -0.95;
  group.add(yuzu);
  entities.push({
    id: 'npc_yuzu',
    kind: 'npc',
    name: '癒し手ユズ',
    description: '回復魔法とポーションを勧める優しい先輩',
    everydayActionLabel: '話す',
    spellIds: [],
    position: new THREE.Vector3(8.0, 0, -2.2),
    radius: 3.0,
    mesh: yuzu,
    completed: false,
    dialogue: {
      speaker: '癒し手ユズ',
      role: '翠葉寮・救護係',
      faction: 'verdant',
      lines: [
        'MPが尽きたら「アストラ・魔泉」を詠唱すれば回復できるからね。自動回復はしないから要注意！',
        'ピンチの時は [H] で回復薬、[J] で魔力薬もすぐ使えるよ！',
      ],
    },
  });

  // Return portal to courtyard
  const backPortal = createPortalArchway(0xe0aa5c, textures.runeCircleMap);
  backPortal.group.position.set(0, 0, 15.2);
  group.add(backPortal.group);
  entities.push({
    id: 'training_back_courtyard',
    kind: 'portal',
    name: '中庭への門',
    description: '星灯の中庭へ戻る',
    everydayActionLabel: '中庭へ戻る',
    spellIds: [],
    position: new THREE.Vector3(0, 0, 15.2),
    radius: 3.4,
    mesh: backPortal.group,
    completed: false,
    targetMap: 'courtyard',
    animUpdate: (elapsed) => {
      backPortal.ring.rotation.z = elapsed * 0.4;
    },
  });

  return { id: 'training', group, colliders, entities, enemies, ambientUpdates, keyLight };
}
