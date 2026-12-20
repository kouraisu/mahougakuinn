export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type CameraMode = 'first';

export type MapId =
  | 'courtyard'
  | 'library'
  | 'greenhouse'
  | 'hall'
  | 'training'
  | 'dungeon'
  | 'sanctum';

export type FactionId = 'dawn' | 'verdant' | 'astral';

export type NpcVariant =
  | 'mia'
  | 'haru'
  | 'ellen'
  | 'grimo'
  | 'shion'
  | 'ceres'
  | 'reina'
  | 'garen'
  | 'kai'
  | 'yuzu'
  | 'nina'
  | 'aldus'
  | 'peko'
  | 'victor';

export type SpellId =
  | 'gate_open'
  | 'lumina'
  | 'flora'
  | 'levi'
  | 'unlock'
  | 'aqua'
  | 'ignis'
  | 'tempest'
  | 'radiance'
  | 'heal'
  | 'shield'
  | 'mana_surge';

export type SpellElement =
  | 'star'
  | 'light'
  | 'flora'
  | 'wind'
  | 'key'
  | 'water'
  | 'fire'
  | 'lightning'
  | 'ward';

export interface ChantPhrase {
  text: string;
  reading: string;
  keywords: string[];
}

export interface SpellDef {
  id: SpellId;
  name: string;
  subtitle: string;
  element: SpellElement;
  mpCost: number;
  chant: string;
  reading: string;
  phrases: ChantPhrase[];
  keywords: string[];
  color: string;
  emissiveHex: number;
  contexts: string[];
  isCombat?: boolean;
  cooldownSec: number;
}

export type InteractableKind =
  | 'npc'
  | 'board'
  | 'lantern'
  | 'herb'
  | 'book'
  | 'sealed_door'
  | 'cauldron'
  | 'alembic'
  | 'bench'
  | 'portal'
  | 'crystal_seal'
  | 'shrine'
  | 'pickup'
  | 'stairs'
  | 'chest'
  | 'dummy'
  | 'faction_altar';

export interface MapDef {
  id: MapId;
  name: string;
  shortName: string;
  subtitle: string;
  accent: string;
  skyColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  isIndoor: boolean;
  spawn: { x: number; z: number; yaw: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface FactionDef {
  id: FactionId;
  name: string;
  shortName: string;
  leader: string;
  leaderVariant: NpcVariant;
  motto: string;
  bonusLabel: string;
  color: string;
  emissiveHex: number;
  homeMap: MapId;
  description: string;
}

export interface RankingRival {
  id: string;
  name: string;
  faction: FactionId;
  points: number;
  title: string;
  isPlayer?: boolean;
}

export interface RankingEntry extends RankingRival {
  rank: number;
}

export interface StoryChapterDef {
  id: number;
  title: string;
  summary: string;
  goalHint: string;
}

export interface StoryGuidance {
  stepIndex: number;
  stepLabel: string;
  targetMap: MapId;
  targetHint: string;
  targetEntityIds: string[];
}

export interface StoryBeaconHud {
  label: string;
  distance: number;
  x: number; // viewport % 0..100
  y: number; // viewport % 0..100
  onScreen: boolean;
  direction: 'left' | 'right' | 'center';
}

export interface QuestDef {
  id: string;
  title: string;
  mapId: MapId;
  giver: string;
  faction?: FactionId;
  summary: string;
  objectiveLabel: string;
  targetCount: number;
  requiredSpell?: SpellId;
  rewardTitle: string;
  rewardSp: number;
}

export interface DialogueState {
  speaker: string;
  role: string;
  faction?: FactionId;
  lines: string[];
  lineIndex: number;
  questHint?: string;
}

export type EnemyArchetype = 'slime' | 'wisp' | 'golem' | 'boss';

export interface EnemyHudInfo {
  id: string;
  name: string;
  archetype: EnemyArchetype;
  hp: number;
  maxHp: number;
  distance: number;
  telegraphing: boolean;
  phase2?: boolean;
}

export interface MinimapDot {
  x: number;
  z: number;
  kind: 'player' | 'npc' | 'target' | 'portal' | 'enemy' | 'done' | 'stairs' | 'chest' | 'guide';
  label?: string;
}

export interface DungeonCellMap {
  cols: number;
  rows: number;
  cellSize: number;
  /** 1 = walkable floor, 0 = solid wall */
  grid: number[][];
}

export interface DamagePopup {
  id: number;
  text: string;
  x: number; // viewport % 0..100
  y: number; // viewport % 0..100
  color: string;
  weak?: boolean;
}

export interface NearbyPrompt {
  id: string;
  kind: InteractableKind;
  name: string;
  description: string;
  everydayActionLabel?: string;
  spellIds: SpellId[];
  completed?: boolean;
  targetMap?: MapId;
  factionId?: FactionId;
}

export interface RunStatsSnapshot {
  outcome: 'victory' | 'defeat';
  clearTimeSec: number;
  questsCompleted: number;
  totalQuests: number;
  enemiesDefeated: number;
  chantsCast: number;
  damageTaken: number;
  bestTimeSec: number | null;
  deepestFloor: number;
  rank: number;
  rankPoints: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  cameraMode: CameraMode;
  mapId: MapId;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  hpPotions: number;
  mpPotions: number;
  shieldCharges: number;
  shieldTimer: number;
  justGuardTimer: number;
  regenTimer: number;
  dodgeCooldown: number;
  xp: number;
  level: number;
  rankPoints: number;
  academyRank: number;
  totalRankedStudents: number;
  factionId: FactionId | null;
  factionRep: Record<FactionId, number>;
  storyChapter: StoryChapterDef;
  storyGuidance: StoryGuidance;
  storyBeacon: StoryBeaconHud | null;
  storyCleared: boolean;
  dungeonFloor: number;
  deepestFloor: number;
  dungeonCellMap: DungeonCellMap | null;
  chantsCast: number;
  enemiesDefeated: number;
  questsProgress: Record<string, number>;
  completedQuests: string[];
  unlockedMaps: MapId[];
  nearby: NearbyPrompt | null;
  activeSpellId: SpellId;
  chantStep: number;
  chantTotalSteps: number;
  castFlashColor: string | null;
  castFlashSpellId: SpellId | null;
  combatActive: boolean;
  nearestEnemy: EnemyHudInfo | null;
  sanctumBossInfo: EnemyHudInfo | null;
  remainingEnemies: number;
  dungeonSealActive: boolean;
  sanctumSealActive: boolean;
  sanctumConquered: boolean;
  damagePopups: DamagePopup[];
  spellCooldowns: Partial<Record<SpellId, number>>;
  castBanner: { spellName: string; element: SpellElement; effectText: string; id: number } | null;
  noticeText: string | null;
  playerYaw: number;
  minimapDots: MinimapDot[];
  runStats: RunStatsSnapshot | null;
  muted: boolean;
}

export interface VoiceState {
  supported: boolean;
  listening: boolean;
  permissionError: string | null;
  transcript: string;
  interim: string;
  lastMatchScore: number;
}
