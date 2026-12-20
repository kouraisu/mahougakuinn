import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  CameraMode,
  DamagePopup,
  DialogueState,
  EnemyHudInfo,
  FactionId,
  GamePhase,
  HudSnapshot,
  MapId,
  MinimapDot,
  NearbyPrompt,
  RunStatsSnapshot,
  SpellElement,
  SpellId,
  StoryBeaconHud,
  StoryGuidance,
} from './types';
import {
  advanceQuest,
  canAffordSpell,
  canAdvanceFloor,
  canJoinFaction,
  canUseShrine,
  checkDungeonOutcome,
  COMBAT_SPELL_IDS,
  computeAcademyRanking,
  computeHealAmount,
  computeIncomingDamage,
  computeManaSurgeAmount,
  computeSpellDamage,
  createInitialProgress,
  DODGE_COOLDOWN_SEC,
  DODGE_IFRAME_SEC,
  FACTIONS,
  getCurrentStoryChapter,
  getEnemyWeaknessMultiplier,
  getFactionCooldownMultiplier,
  getFactionDamageMultiplier,
  getFactionHealMultiplier,
  getFactionManaMultiplier,
  getStoryGuidance,
  isMapUnlocked,
  JUST_GUARD_WINDOW_SEC,
  MAP_ORDER,
  MAPS,
  MAX_DUNGEON_FLOOR,
  parseSave,
  QUESTS,
  REGEN_DURATION_SEC,
  REGEN_HP_PER_SEC,
  SAVE_STORAGE_KEY,
  serializeSave,
  SHIELD_DURATION_SEC,
  SHIELD_MAX_CHARGES,
  SPELLS,
  type ProgressState,
} from './worldState';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import { AcademyAudio, type BgmZone } from './audio';
import {
  createFirstPersonWand,
  createProgressiveMagicCircle,
  createStarlightPickup,
  createWizardAvatar,
  type ProgressiveMagicCircleRig,
  type WizardRig,
} from './models';
import { buildMap, type BoxCollider, type BuiltMap, type EnemyEntity, type WorldEntity } from './maps';

interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onDialogueOpen: (dialogue: DialogueState | null) => void;
  onContextSpellsChange?: (spellIds: SpellId[]) => void;
  onOpenRanking?: () => void;
}

type ProjectileKind = 'fireball' | 'lightning_lance' | 'light_nova' | 'enemy_orb';

interface Projectile {
  active: boolean;
  isEnemy: boolean;
  kind: ProjectileKind;
  spellId?: SpellId;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  trailTimer: number;
  mesh: THREE.Mesh;
}

type ParticleMode = 'burst' | 'rise' | 'spiral' | 'fountain' | 'ring';

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
  mode: ParticleMode;
  angle: number;
  radius: number;
  originX: number;
  originZ: number;
}

const PARTICLE_COUNT = 120;
const PROJECTILE_POOL = 18;
const MAX_HP = 100;
const MAX_MP = 100;

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class MagicAcademyEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private audio = new AcademyAudio();
  private isSoftwareGl: boolean;

  private wizard: WizardRig;
  private fpWand: { group: THREE.Group; orb: THREE.Mesh };
  private currentMap: BuiltMap | null = null;
  private mapId: MapId = 'courtyard';

  private phase: GamePhase = 'title';
  private readonly cameraMode: CameraMode = 'first';
  private progress: ProgressState = createInitialProgress();
  private completedEntityIds = new Set<string>();
  private usedShrinesThisRun = new Set<string>();
  private dungeonFloor = 1;
  private deepestFloor = 1;
  private dungeonSeed = Math.floor(Math.random() * 90000) + 100;
  private dungeonFloorCleared = false;
  private bestTimeSec: number | null = null;

  private playerPos = new THREE.Vector3(0, 0, 12);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0; // 0 = facing -Z (north toward clocktower)
  private camYaw = 0;
  private camPitch = 0.14;
  private camPosCurrent = new THREE.Vector3(0, 5, 20);
  private camLookCurrent = new THREE.Vector3(0, 2, 0);

  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private stepDist = 0;
  private walkPhase = 0;
  private squashY = 1;
  private wandRecoil = 0;

  private hp = MAX_HP;
  private mp = MAX_MP;
  private hpPotions = 2;
  private mpPotions = 1;
  private shieldCharges = 0;
  private shieldTimer = 0;
  private justGuardTimer = 0;
  private regenTimer = 0;
  private dodgeCooldown = 0;
  private dodgeIframeTimer = 0;
  private damageTaken = 0;
  private chantsCast = 0;
  private enemiesDefeated = 0;
  private runElapsedSec = 0;
  private runStats: RunStatsSnapshot | null = null;
  private damagePopups: Array<DamagePopup & { ttl: number; worldPos: THREE.Vector3 }> = [];
  private popupSeq = 0;
  private pickups: Array<{
    kind: 'hp' | 'mp';
    pos: THREE.Vector3;
    mesh: THREE.Group;
    life: number;
  }> = [];

  private activeSpellId: SpellId = 'gate_open';
  private chantStep = 0;
  private chantRatioSmooth = 0;
  private castFlashTimer = 0;
  private castFlashColor: string | null = null;
  private castFlashSpellId: SpellId | null = null;
  private circleFlash = 0;
  private fovPulse = 0;
  private spellCooldowns: Partial<Record<SpellId, number>> = {};
  private castBanner: HudSnapshot['castBanner'] = null;
  private castBannerTimer = 0;
  private castBannerSeq = 0;
  private noticeText: string | null = null;
  private noticeTimer = 0;
  private dialogueOpen = false;

  private trauma = 0;
  private hitstop = 0;
  private simElapsed = 0;
  private lastHudPush = 0;
  private lastFrameTime = performance.now();
  private frameId = 0;
  private disposed = false;

  // Input state
  private keys = new Set<string>();
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Pooled particles (zero GC)
  private particleMesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;

  // Ambient dust motes in courtyard/rooms
  private ambientPoints: THREE.Points;

  // Pooled projectiles
  private projectiles: Projectile[] = [];

  // Shockwave ring for radiance/heal
  private shockwaveRing: THREE.Mesh;
  private shockwaveTimer = 0;
  private shockwaveMaxTimer = 0.45;
  private shockwaveMaxScale = 8.5;
  private shockwaveRing2: THREE.Mesh;
  private shockwaveTimer2 = 0;
  private shockwaveMaxTimer2 = 0.6;
  private shockwaveMaxScale2 = 10.5;

  // Progressive 3D magic circle beneath caster
  private magicCircle: ProgressiveMagicCircleRig;

  // Mandatory modal lock (e.g. initial irreversible faction selection)
  private inputLocked = false;

  // 3D golden story waypoint beacon hovering above next objective or portal
  private waypointGroup: THREE.Group;
  private waypointDiamond: THREE.Mesh;
  private waypointRing: THREE.Mesh;
  private waypointTargetPos: THREE.Vector3 | null = null;
  private waypointTargetLabel = '';

  // Bound event listeners
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundVisibility: () => void;
  private boundResize: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: () => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    // Load saved progress safely
    let rawSave: string | null = null;
    try {
      rawSave = typeof localStorage !== 'undefined' ? localStorage.getItem(SAVE_STORAGE_KEY) : null;
    } catch {
      rawSave = null;
    }
    const saved = parseSave(rawSave);
    if (saved) {
      if (saved.questsProgress) {
        this.progress.questsProgress = { ...this.progress.questsProgress, ...saved.questsProgress };
      }
      if (Array.isArray(saved.completedQuests)) {
        this.progress.completedQuests = saved.completedQuests;
      }
      if (typeof saved.level === 'number') this.progress.level = saved.level;
      if (typeof saved.xp === 'number') this.progress.xp = saved.xp;
      if (typeof saved.rankPoints === 'number') this.progress.rankPoints = saved.rankPoints;
      if (saved.factionId === 'dawn' || saved.factionId === 'verdant' || saved.factionId === 'astral') {
        this.progress.factionId = saved.factionId;
      }
      if (saved.factionRep && typeof saved.factionRep === 'object') {
        this.progress.factionRep = { ...this.progress.factionRep, ...saved.factionRep };
      }
      if (Array.isArray(saved.talkedLeaders)) {
        this.progress.talkedLeaders = saved.talkedLeaders;
      }
      if (typeof saved.hpPotions === 'number') this.hpPotions = Math.max(0, saved.hpPotions);
      if (typeof saved.mpPotions === 'number') this.mpPotions = Math.max(0, saved.mpPotions);
      if (typeof saved.deepestFloor === 'number') this.deepestFloor = Math.max(1, saved.deepestFloor);
      if (typeof saved.bestTimeSec === 'number') this.bestTimeSec = saved.bestTimeSec;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();

    // Studio Environment Map for metalness/glass reflections (safe fallback if unsupported)
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch {
      this.scene.environment = null;
    }

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 140);
    this.scene.add(this.camera);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Player rig
    this.wizard = createWizardAvatar(this.textures.contactShadowMap);
    this.scene.add(this.wizard.root);

    // First-person held wand attached to camera
    this.fpWand = createFirstPersonWand();
    this.camera.add(this.fpWand.group);
    this.fpWand.group.visible = false;

    // Pooled particle instanced mesh
    const pGeo = new THREE.OctahedronGeometry(0.11, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_COUNT);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(1, 1, 1),
        mode: 'burst',
        angle: 0,
        radius: 0,
        originX: 0,
        originZ: 0,
      });
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, new THREE.Color(1, 1, 1));
    }

    // Soft ambient dust motes
    const moteCount = 90;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 34;
      motePos[i * 3 + 1] = 0.8 + Math.random() * 7.5;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.ambientPoints = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        map: this.textures.sparkMap,
        color: 0xffefc2,
        size: 0.34,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    this.scene.add(this.ambientPoints);

    // Pooled projectiles
    const projGeo = new THREE.SphereGeometry(0.24, 12, 10);
    for (let i = 0; i < PROJECTILE_POOL; i++) {
      const m = new THREE.Mesh(
        projGeo,
        new THREE.MeshBasicMaterial({ color: 0xff9248 }),
      );
      m.visible = false;
      this.scene.add(m);
      this.projectiles.push({
        active: false,
        isEnemy: false,
        kind: 'enemy_orb',
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        damage: 0,
        trailTimer: 0,
        mesh: m,
      });
    }

    // Shockwave ring
    this.shockwaveRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.92, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffe484,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.shockwaveRing.rotation.x = -Math.PI / 2;
    this.shockwaveRing.position.y = 0.25;
    this.scene.add(this.shockwaveRing);

    this.shockwaveRing2 = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.shockwaveRing2.rotation.x = -Math.PI / 2;
    this.shockwaveRing2.position.y = 0.42;
    this.scene.add(this.shockwaveRing2);

    // Progressive 3D magic circle rig
    this.magicCircle = createProgressiveMagicCircle(this.textures.runeCircleMap);
    this.scene.add(this.magicCircle.group);

    // 3D golden story waypoint beacon
    this.waypointGroup = new THREE.Group();
    this.waypointDiamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({
        color: 0xffe27a,
        transparent: true,
        opacity: 0.92,
      }),
    );
    this.waypointDiamond.scale.set(0.75, 1.35, 0.75);
    this.waypointDiamond.position.y = 3.2;
    this.waypointRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.28, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd25a,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.waypointRing.rotation.x = -Math.PI / 2;
    this.waypointRing.position.y = 0.08;
    this.waypointGroup.add(this.waypointDiamond, this.waypointRing);
    this.waypointGroup.visible = false;
    this.scene.add(this.waypointGroup);

    // Load starting courtyard
    this.loadMap('courtyard', true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Check ?autostart=1
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startGame(false);
    } else {
      document.body.dataset.state = 'title';
      this.pushHudSnapshot(true);
    }

    // Event bindings
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = () => {
      this.keys.clear();
      this.dragging = false;
    };
    this.boundVisibility = () => {
      if (document.hidden) {
        this.keys.clear();
        this.dragging = false;
      }
    };
    this.boundResize = this.handleResize.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundPointerUp = () => {
      this.dragging = false;
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    document.addEventListener('visibilitychange', this.boundVisibility);
    window.addEventListener('resize', this.boundResize);
    this.renderer.domElement.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);

    this.lastFrameTime = performance.now();
    this.scheduleNextTick();
  }

  private scheduleNextTick() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private isTypingTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || target.isContentEditable;
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (this.isTypingTarget(e.target)) return;

    const code = e.code;
    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startGame(true);
      }
      return;
    }

    if (this.inputLocked) {
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.dialogueOpen) {
        this.callbacks.onDialogueOpen(null);
        this.dialogueOpen = false;
        return;
      }
      if (this.phase === 'playing') {
        this.setPaused(true);
      } else if (this.phase === 'paused') {
        this.setPaused(false);
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'KeyE') {
      if (this.dialogueOpen) return;
      this.triggerEverydayAction();
      return;
    }

    if (code === 'Space') {
      e.preventDefault();
      this.jumpBufferTimer = 0.14;
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    if (code === 'KeyF') {
      this.dodge();
      return;
    }

    if (code === 'KeyH') {
      this.useHpPotion();
      return;
    }

    if (code === 'KeyJ') {
      this.useMpPotion();
      return;
    }

    if (
      code === 'Digit1' ||
      code === 'Digit2' ||
      code === 'Digit3' ||
      code === 'Digit4' ||
      code === 'Digit5' ||
      code === 'Digit6'
    ) {
      const idx = Number(code.replace('Digit', '')) - 1;
      const ctxSpells = this.getContextualSpellIds();
      if (ctxSpells[idx]) {
        this.setActiveSpell(ctxSpells[idx]);
      }
    }

    this.keys.add(code);
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
    if (e.code === 'Space' && this.playerVel.y > 0) {
      this.playerVel.y *= 0.45;
    }
  }

  private handlePointerDown(e: PointerEvent) {
    if (this.phase !== 'playing' || this.dialogueOpen || this.inputLocked) return;
    this.audio.unlock();
    this.dragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  }

  private handlePointerMove(e: PointerEvent) {
    if (!this.dragging || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camYaw -= dx * 0.0065;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, -0.35, 0.72);
  }

  // Public API called from React Shell
  public startGame(withChantEffect = true) {
    if (withChantEffect) this.audio.unlock();
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.keys.clear();
    this.runStats = null;
    this.dialogueOpen = false;
    this.callbacks.onDialogueOpen(null);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (withChantEffect) {
      this.audio.playSpellById('gate_open', 'star');
      this.castFlashTimer = 0.65;
      this.castFlashColor = SPELLS.gate_open.color;
      this.castFlashSpellId = 'gate_open';
      this.triggerShockwave(0xffd27a, 0.65, 11.5);
      this.triggerShockwave2(0xfff4c2, 0.85, 14.0);
      this.spawnSpellEffect(this.playerPos.x, 0.35, this.playerPos.z, 0xffd27a, 28, 3.8, 'spiral');
      this.spawnSpellEffect(this.playerPos.x, 0.8, this.playerPos.z, 0xfff3b8, 16, 4.2, 'rise');
      this.showCastBanner('開門の詠唱', 'star', '星灯の門が開きました！');
      this.chantsCast += 1;
    }
    this.chantStep = 0;
    this.chantRatioSmooth = 0;
    this.activeSpellId = 'lumina';
    this.audio.setBgmZone(this.getBgmZoneForMap(this.mapId));
    this.updateCamera(0.05);
    this.renderer.render(this.scene, this.camera);
    this.pushHudSnapshot(true);
  }

  public setPaused(paused: boolean) {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.phase = paused ? 'paused' : 'playing';
    document.body.dataset.state = this.phase;
    this.keys.clear();
    this.pushHudSnapshot(true);
  }

  public returnToTitle() {
    this.phase = 'title';
    document.body.dataset.state = 'title';
    this.dialogueOpen = false;
    this.callbacks.onDialogueOpen(null);
    this.keys.clear();
    this.loadMap('courtyard', true);
    this.chantStep = 0;
    this.chantRatioSmooth = 0;
    this.circleFlash = 0;
    this.activeSpellId = 'gate_open';
    this.pushHudSnapshot(true);
  }

  public restartRun() {
    this.hp = MAX_HP;
    this.mp = MAX_MP;
    this.shieldCharges = 0;
    this.shieldTimer = 0;
    this.justGuardTimer = 0;
    this.regenTimer = 0;
    this.dodgeCooldown = 0;
    this.dodgeIframeTimer = 0;
    this.damageTaken = 0;
    this.chantsCast = 0;
    this.enemiesDefeated = 0;
    this.runElapsedSec = 0;
    this.runStats = null;
    this.chantStep = 0;
    this.chantRatioSmooth = 0;
    this.circleFlash = 0;
    this.usedShrinesThisRun.clear();
    this.damagePopups = [];
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.keys.clear();
    const reloadMap = this.mapId === 'dungeon' || this.mapId === 'sanctum' ? this.mapId : 'courtyard';
    if (reloadMap === 'dungeon') {
      this.dungeonFloor = 1;
      this.dungeonSeed = Math.floor(Math.random() * 90000) + 100;
      this.dungeonFloorCleared = false;
    } else {
      this.dungeonFloorCleared = reloadMap === 'sanctum';
    }
    this.loadMap(reloadMap, true);
    this.pushHudSnapshot(true);
  }

  private getBgmZoneForMap(mapId: MapId): BgmZone {
    if (mapId === 'sanctum') return 'boss';
    if (mapId === 'dungeon') return 'dungeon';
    if (mapId === 'library') return 'library';
    if (mapId === 'hall') return 'hall';
    return 'campus';
  }

  public joinFaction(factionId: FactionId): boolean {
    const f = FACTIONS[factionId];
    if (!f) return false;
    if (!canJoinFaction(this.progress.factionId)) {
      const current = this.progress.factionId ? FACTIONS[this.progress.factionId].shortName : '';
      this.showNotice(`一度誓った派閥（${current}）は変更できません`);
      return false;
    }
    this.audio.unlock();
    this.audio.playQuestComplete();
    this.progress.factionId = factionId;
    const res = advanceQuest(this.progress, 'q_join_faction', 1);
    this.progress = res.next;
    this.spawnSpellEffect(this.playerPos.x, 1.0, this.playerPos.z, f.emissiveHex, 24, 4.2, 'spiral');
    this.triggerShockwave(f.emissiveHex, 0.55, 7.2);
    if (res.leveledUp) {
      this.audio.playLevelUp();
      this.showCastBanner(`Lv.${this.progress.level} アップ！`, 'star', `${f.shortName}に所属しました！`);
    } else if (res.justCompleted && res.quest) {
      this.showCastBanner(`${f.shortName}に誓いました！`, 'star', `${f.bonusLabel} · SP+${res.quest.rewardSp}`);
    } else {
      this.showNotice(`派閥「${f.shortName}」に所属しました（変更不可）`);
    }
    this.saveState();
    this.pushHudSnapshot(true);
    return true;
  }

  public useHpPotion(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.hpPotions <= 0) {
      this.showNotice('回復薬がありません（温室の調合台や宝箱で入手）');
      return false;
    }
    if (this.hp >= MAX_HP) {
      this.showNotice('体力は満タンです');
      return false;
    }
    this.audio.unlock();
    this.audio.playPotion();
    this.hpPotions -= 1;
    const heal = Math.round(55 * getFactionHealMultiplier(this.progress.factionId));
    this.hp = Math.min(MAX_HP, this.hp + heal);
    this.spawnSpellEffect(this.playerPos.x, 0.8, this.playerPos.z, 0x6ce8b2, 18, 3.0, 'rise');
    this.showNotice(`回復薬を使用！ HP+${heal}（残り${this.hpPotions}個）`);
    this.saveState();
    this.pushHudSnapshot(true);
    return true;
  }

  public useMpPotion(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.mpPotions <= 0) {
      this.showNotice('魔力薬がありません（温室の調合台や宝箱で入手）');
      return false;
    }
    if (this.mp >= MAX_MP) {
      this.showNotice('魔力は満タンです');
      return false;
    }
    this.audio.unlock();
    this.audio.playPotion();
    this.mpPotions -= 1;
    const gain = Math.round(55 * getFactionManaMultiplier(this.progress.factionId));
    this.mp = Math.min(MAX_MP, this.mp + gain);
    this.spawnSpellEffect(this.playerPos.x, 0.8, this.playerPos.z, 0xa78bfa, 18, 3.2, 'spiral');
    this.showNotice(`魔力薬を使用！ MP+${gain}（残り${this.mpPotions}個）`);
    this.saveState();
    this.pushHudSnapshot(true);
    return true;
  }

  public setDialogueOpen(open: boolean) {
    this.dialogueOpen = open;
    if (open) this.keys.clear();
  }

  public setInputLocked(locked: boolean) {
    this.inputLocked = locked;
    if (locked) {
      this.keys.clear();
      this.dragging = false;
    }
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.pushHudSnapshot(true);
    return next;
  }

  public setActiveSpell(spellId: SpellId) {
    // Prevent switching spells mid-chant unless the chant is reset first
    if (this.chantStep > 0 && spellId !== this.activeSpellId) {
      return;
    }
    if (this.activeSpellId !== spellId) {
      this.activeSpellId = spellId;
      this.chantStep = 0;
    }
    this.pushHudSnapshot(true);
  }

  public setChantStep(step: number, playAudio = true) {
    const spell = SPELLS[this.activeSpellId] ?? SPELLS.gate_open;
    const total = Math.max(1, spell.phrases.length);
    const clamped = Math.max(0, Math.min(total, step));
    if (clamped > this.chantStep) {
      if (playAudio) {
        this.audio.unlock();
        this.audio.playChantStep(clamped - 1);
      }
      this.wandRecoil = 0.45;
      this.spawnBurst(
        this.playerPos.x,
        1.15 + clamped * 0.2,
        this.playerPos.z,
        spell.emissiveHex,
        10,
        3.0,
      );
      const wMat = this.wizard.wandOrb.material as THREE.MeshStandardMaterial;
      wMat.emissive.setHex(spell.emissiveHex);
      wMat.emissiveIntensity = 1.4 + (clamped / total) * 1.4;
      const fpMat = this.fpWand.orb.material as THREE.MeshStandardMaterial;
      fpMat.emissive.setHex(spell.emissiveHex);
      fpMat.emissiveIntensity = 1.4 + (clamped / total) * 1.4;
    }
    this.chantStep = clamped;
    this.pushHudSnapshot(true);
  }

  public resetChantStep() {
    this.chantStep = 0;
    this.pushHudSnapshot(true);
  }

  public travelToMap(targetMap: MapId) {
    const prevMap = this.mapId;
    const aliveEnemies = this.currentMap ? this.currentMap.enemies.filter((e) => e.alive).length : 0;

    if (!canAdvanceFloor(prevMap, targetMap, aliveEnemies)) {
      this.showNotice(`まだ魔物が${aliveEnemies}体残っています。すべて倒してから次の階層へ進もう！`);
      this.pushHudSnapshot(true);
      return;
    }

    if (prevMap === 'dungeon' && targetMap === 'sanctum' && aliveEnemies === 0) {
      if (this.dungeonFloor < MAX_DUNGEON_FLOOR) {
        this.showNotice(`先に階段を降りて B${MAX_DUNGEON_FLOOR}F まで到達しよう！（現在 B${this.dungeonFloor}F）`);
        this.pushHudSnapshot(true);
        return;
      }
      this.dungeonFloorCleared = true;
    }

    if (!isMapUnlocked(targetMap, this.dungeonFloorCleared)) {
      this.showNotice('先に不思議な地下迷宮（B4F）の魔物をすべて倒してください！');
      this.pushHudSnapshot(true);
      return;
    }

    const prevInDungeon = prevMap === 'dungeon' || prevMap === 'sanctum';
    const nextInDungeon = targetMap === 'dungeon' || targetMap === 'sanctum';
    if (!nextInDungeon) {
      // Leaving the dungeon ends the current challenge
      this.usedShrinesThisRun.clear();
      this.dungeonFloorCleared = false;
      this.dungeonFloor = 1;
    } else if (!prevInDungeon && targetMap === 'dungeon') {
      // Starting a fresh Mystery Dungeon challenge from campus
      this.usedShrinesThisRun.clear();
      this.dungeonFloorCleared = false;
      this.dungeonFloor = 1;
      this.dungeonSeed = Math.floor(Math.random() * 90000) + 100;
      this.hp = MAX_HP;
      this.mp = MAX_MP;
    } else if (prevMap === 'sanctum' && targetMap === 'dungeon') {
      this.dungeonFloor = MAX_DUNGEON_FLOOR;
    }

    this.audio.unlock();
    this.audio.playPortal();
    this.dialogueOpen = false;
    this.callbacks.onDialogueOpen(null);
    this.castBanner = null;
    this.castBannerTimer = 0;
    this.loadMap(targetMap, false);
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    const floorTag = targetMap === 'dungeon' ? ` (B${this.dungeonFloor}F)` : '';
    this.showNotice(`${MAPS[targetMap].name}${floorTag}へ移動しました`);
    this.updateCamera(0.05);
    this.renderer.render(this.scene, this.camera);
    this.pushHudSnapshot(true);
  }

  public loadMap(mapId: MapId, resetPlayerOnly = false) {
    if (this.currentMap) {
      this.scene.remove(this.currentMap.group);
    }
    // Clear any floating pickups and damage popups when switching maps
    for (const pk of this.pickups) {
      this.scene.remove(pk.mesh);
    }
    this.pickups = [];
    this.damagePopups = [];

    // Hide projectiles on transition
    for (const p of this.projectiles) {
      p.active = false;
      p.mesh.visible = false;
    }

    this.mapId = mapId;
    const def = MAPS[mapId];
    this.scene.background = new THREE.Color(def.skyColor);
    this.scene.fog = new THREE.Fog(def.fogColor, def.fogNear, def.fogFar);

    this.currentMap = buildMap(
      mapId,
      this.textures,
      this.completedEntityIds,
      this.isSoftwareGl,
      this.dungeonSeed,
      this.dungeonFloor,
    );
    this.scene.add(this.currentMap.group);

    // Update per-zone procedural Web Audio BGM
    this.audio.setBgmZone(this.getBgmZoneForMap(mapId));

    // Keep cleared floor enemies defeated when returning from Sanctum in the same challenge
    if (mapId === 'dungeon' && this.dungeonFloorCleared && !resetPlayerOnly) {
      for (const e of this.currentMap.enemies) {
        e.alive = false;
        e.koTimer = 0;
        e.visual.group.visible = false;
      }
    }

    // Keep shrines dimmed if already consumed during this challenge
    for (const ent of this.currentMap.entities) {
      if (ent.kind === 'shrine' && this.usedShrinesThisRun.has(ent.id)) {
        ent.completed = true;
        ent.onCompleteVisual?.();
      }
    }

    const layout = this.currentMap.dungeonLayout;
    const spawnX = layout ? layout.spawn.x : def.spawn.x;
    const spawnZ = layout ? layout.spawn.z : def.spawn.z;
    const bounds = layout ? layout.bounds : def.bounds;

    // In procedural Mystery Dungeon, face down the longest open sightline instead of a wall
    let spawnYaw = def.spawn.yaw;
    if (layout) {
      const { cols, rows, cellSize, grid } = layout;
      const sc = Math.max(0, Math.min(cols - 1, Math.floor(spawnX / cellSize + cols / 2)));
      const sr = Math.max(0, Math.min(rows - 1, Math.floor(spawnZ / cellSize + rows / 2)));
      const candidates: Array<{ dc: number; dr: number; yaw: number }> = [
        { dc: 0, dr: -1, yaw: 0 }, // north (-Z)
        { dc: 1, dr: 0, yaw: -Math.PI / 2 }, // east (+X)
        { dc: -1, dr: 0, yaw: Math.PI / 2 }, // west (-X)
        { dc: 0, dr: 1, yaw: Math.PI }, // south (+Z)
      ];
      let bestOpen = -1;
      for (const cand of candidates) {
        let open = 0;
        for (let step = 1; step <= 8; step++) {
          const nc = sc + cand.dc * step;
          const nr = sr + cand.dr * step;
          if (nc < 0 || nc >= cols || nr < 0 || nr >= rows || grid[nr][nc] !== 1) break;
          open += 1;
        }
        if (open > bestOpen) {
          bestOpen = open;
          spawnYaw = cand.yaw;
        }
      }
    }

    this.playerPos.set(spawnX, 0, spawnZ);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = spawnYaw;
    this.camYaw = spawnYaw;
    this.camPitch = 0.08;
    this.wizard.root.position.copy(this.playerPos);
    this.wizard.root.rotation.y = this.playerYaw;

    // Reset snap camera strictly inside map bounds so indoor walls never block view
    const camBack = def.isIndoor ? 4.8 : 7.0;
    const snapZ = THREE.MathUtils.clamp(this.playerPos.z + camBack, bounds.minZ + 1.0, bounds.maxZ - 1.0);
    this.camPosCurrent.set(this.playerPos.x, this.playerPos.y + (def.isIndoor ? 3.2 : 4.2), snapZ);
    this.camLookCurrent.set(this.playerPos.x, this.playerPos.y + 1.6, this.playerPos.z - 2.5);
  }

  public triggerEverydayAction() {
    if (this.phase !== 'playing' || !this.currentMap) return;
    const nearby = this.findNearestEntity();
    if (!nearby) return;

    this.audio.unlock();
    if (nearby.kind === 'board' && nearby.id === 'hall_ranking_board') {
      this.audio.playInteract();
      this.keys.clear();
      this.callbacks.onOpenRanking?.();
      return;
    }

    if (nearby.kind === 'faction_altar' && nearby.factionId) {
      this.joinFaction(nearby.factionId);
      return;
    }

    if (nearby.kind === 'alembic' && nearby.id === 'gh_potion_bench') {
      this.audio.playPotion();
      this.hpPotions += 1;
      this.mpPotions += 1;
      const res = advanceQuest(this.progress, 'q_craft_potion', 1);
      this.progress = res.next;
      this.spawnSpellEffect(nearby.position.x, 1.0, nearby.position.z, 0x62d98e, 18, 3.0, 'rise');
      if (res.leveledUp) {
        this.audio.playLevelUp();
      } else if (res.justCompleted) {
        this.audio.playQuestComplete();
      }
      this.showNotice(`回復薬+1・魔力薬+1を調合した！（回復薬${this.hpPotions} / 魔力薬${this.mpPotions}）`);
      this.saveState();
      this.pushHudSnapshot(true);
      return;
    }

    if (nearby.kind === 'chest') {
      if (nearby.completed) return;
      nearby.completed = true;
      this.completedEntityIds.add(nearby.id);
      nearby.onCompleteVisual?.();
      this.audio.playChest();
      const gotHp = Math.random() >= 0.45;
      if (gotHp) this.hpPotions += 1;
      else this.mpPotions += 1;
      this.progress.rankPoints += 40;
      const res = advanceQuest(this.progress, 'q_mystery_chest', 1);
      this.progress = res.next;
      this.spawnSpellEffect(nearby.position.x, 0.9, nearby.position.z, 0xffe484, 24, 3.8, 'spiral');
      if (res.leveledUp) {
        this.audio.playLevelUp();
      } else if (res.justCompleted) {
        this.audio.playQuestComplete();
      }
      this.showNotice(
        gotHp
          ? `宝箱から「回復薬」と星冠SP+40を発見！`
          : `宝箱から「魔力薬」と星冠SP+40を発見！`,
      );
      this.saveState();
      this.pushHudSnapshot(true);
      return;
    }

    if (nearby.kind === 'stairs') {
      const aliveEnemies = this.currentMap ? this.currentMap.enemies.filter((e) => e.alive).length : 0;
      if (aliveEnemies > 0) {
        this.showNotice(`まだこの階の魔物が${aliveEnemies}体残っています。すべて倒してから降りよう！`);
        this.pushHudSnapshot(true);
        return;
      }
      this.audio.playStairs();
      if (this.dungeonFloor >= MAX_DUNGEON_FLOOR) {
        this.dungeonFloorCleared = true;
        this.deepestFloor = Math.max(this.deepestFloor, 5);
        this.saveState();
        this.travelToMap('sanctum');
      } else {
        this.dungeonFloor += 1;
        this.deepestFloor = Math.max(this.deepestFloor, this.dungeonFloor);
        this.progress.rankPoints += 50;
        this.saveState();
        this.loadMap('dungeon', false);
        this.showNotice(`不思議な地下迷宮 B${this.dungeonFloor}F へ降りた！（到達SP+50）`);
        this.updateCamera(0.05);
        this.renderer.render(this.scene, this.camera);
        this.pushHudSnapshot(true);
      }
      return;
    }

    if (nearby.kind === 'npc' || nearby.kind === 'board') {
      if (nearby.leaderId && !this.progress.talkedLeaders.includes(nearby.leaderId)) {
        this.progress.talkedLeaders = [...this.progress.talkedLeaders, nearby.leaderId];
        const res = advanceQuest(this.progress, 'q_talk_factions', 1);
        this.progress = res.next;
        if (res.leveledUp) this.audio.playLevelUp();
        else if (res.justCompleted) this.audio.playQuestComplete();
        this.saveState();
      }
      if (nearby.dialogue) {
        this.audio.playInteract();
        this.dialogueOpen = true;
        this.keys.clear();
        this.callbacks.onDialogueOpen({
          speaker: nearby.dialogue.speaker,
          role: nearby.dialogue.role,
          faction: nearby.dialogue.faction,
          lines: nearby.dialogue.lines,
          lineIndex: 0,
          questHint: nearby.dialogue.questHint,
        });
      }
      return;
    }

    if (nearby.kind === 'bench') {
      this.audio.playInteract();
      this.hp = MAX_HP;
      this.mp = MAX_MP;
      this.regenTimer = 0;
      this.spawnSpellEffect(this.playerPos.x, 0.4, this.playerPos.z, 0x62f2d2, 22, 3.0, 'rise');
      this.triggerShockwave(0x62f2d2, 0.55, 6.2);
      this.showNotice('ベンチでひと休みしました（体力・魔力全回復）');
      this.pushHudSnapshot(true);
      return;
    }

    if (nearby.kind === 'shrine') {
      if (!canUseShrine(nearby.id, this.usedShrinesThisRun)) {
        this.showNotice('この恵みの星泉はこの挑戦ではすでに使用済みです（再挑戦で復活）');
        this.pushHudSnapshot(true);
        return;
      }
      this.usedShrinesThisRun.add(nearby.id);
      nearby.completed = true;
      nearby.onCompleteVisual?.();
      this.audio.playInteract();
      this.hp = MAX_HP;
      this.mp = MAX_MP;
      this.regenTimer = REGEN_DURATION_SEC;
      this.spawnSpellEffect(this.playerPos.x, 0.4, this.playerPos.z, 0x62f2d2, 22, 3.0, 'rise');
      this.triggerShockwave(0x62f2d2, 0.55, 6.2);
      this.showNotice('恵みの星泉で全回復し、継続治癒が宿った！（この挑戦では残り0回）');
      this.pushHudSnapshot(true);
      return;
    }

    if (nearby.kind === 'portal' && nearby.targetMap) {
      this.travelToMap(nearby.targetMap);
      return;
    }
  }

  public dodge() {
    if (this.phase !== 'playing' || this.dialogueOpen) return;
    if (this.dodgeCooldown > 0) return;

    this.audio.unlock();
    this.audio.playDodge();
    this.dodgeCooldown = DODGE_COOLDOWN_SEC;
    this.dodgeIframeTimer = DODGE_IFRAME_SEC;

    // Dash along movement input or backward/forward facing
    let moveFwd = 0;
    let moveStrafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveFwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveFwd -= 1;
    if (this.keys.has('KeyD')) moveStrafe += 1;
    if (this.keys.has('KeyA')) moveStrafe -= 1;
    if (moveFwd === 0 && moveStrafe === 0) moveFwd = 1;

    const len = Math.hypot(moveFwd, moveStrafe) || 1;
    const sin = Math.sin(this.camYaw);
    const cos = Math.cos(this.camYaw);
    const dx = -sin * (moveFwd / len) + cos * (moveStrafe / len);
    const dz = -cos * (moveFwd / len) - sin * (moveStrafe / len);

    this.playerVel.x = dx * 21;
    this.playerVel.z = dz * 21;
    this.fovPulse = Math.max(this.fovPulse, 0.65);
    this.spawnSpellEffect(this.playerPos.x, 0.5, this.playerPos.z, 0xc9ecff, 14, 4.2, 'ring');
    this.showNotice('回避ステップ！（一瞬無敵）');
    this.pushHudSnapshot(true);
  }

  public castSpell(spellId: SpellId): boolean {
    this.audio.unlock();
    if (this.phase === 'title' && spellId === 'gate_open') {
      this.startGame(true);
      return true;
    }
    if (this.phase !== 'playing' || !this.currentMap) return false;

    const spell = SPELLS[spellId];
    if (!spell) return false;
    if ((this.spellCooldowns[spellId] ?? 0) > 0) {
      this.showNotice('詠唱を整えています…少しお待ちください');
      return false;
    }
    if (!canAffordSpell(this.mp, spellId)) {
      this.showNotice('魔力が足りません！「アストラ・魔泉」を詠唱して回復しよう');
      return false;
    }

    this.mp = Math.max(0, this.mp - spell.mpCost);
    this.spellCooldowns[spellId] =
      spell.cooldownSec * getFactionCooldownMultiplier(this.progress.factionId);
    this.chantsCast += 1;
    this.chantStep = 0;
    this.circleFlash = 1.0;
    this.fovPulse = spellId === 'radiance' ? 1.35 : spellId === 'ignis' ? 0.95 : 0.75;
    this.castFlashTimer = spellId === 'radiance' ? 0.62 : 0.48;
    this.castFlashColor = spell.color;
    this.castFlashSpellId = spellId;
    this.wandRecoil = 1.0;
    this.audio.playSpellById(spellId, spell.element);

    // Distinct per-spell 3D choreography at caster position
    this.playSpellVfx(spellId, this.playerPos.x, this.playerPos.z, spell.emissiveHex);

    // Match wand glow color
    const wMat = this.wizard.wandOrb.material as THREE.MeshStandardMaterial;
    wMat.emissive.setHex(spell.emissiveHex);
    wMat.emissiveIntensity = 2.6;
    const fpMat = this.fpWand.orb.material as THREE.MeshStandardMaterial;
    fpMat.emissive.setHex(spell.emissiveHex);
    fpMat.emissiveIntensity = 2.6;

    // Handle combat spells — all 3 attack spells visibly launch projectiles from the wand tip!
    if (spellId === 'ignis') {
      this.launchSpellProjectile('fireball');
      this.trauma = Math.min(1, this.trauma + 0.18);
      this.showCastBanner(spell.name, spell.element, '爆炎火球を放った！');
      this.pushHudSnapshot(true);
      return true;
    }

    if (spellId === 'tempest') {
      this.launchSpellProjectile('lightning_lance');
      this.trauma = Math.min(1, this.trauma + 0.24);
      this.showCastBanner(spell.name, spell.element, '連鎖する雷槍を放った！');
      this.pushHudSnapshot(true);
      return true;
    }

    if (spellId === 'radiance') {
      this.launchSpellProjectile('light_nova');
      this.trauma = Math.min(1, this.trauma + 0.28);
      this.showCastBanner(spell.name, spell.element, '星光の閃光弾を放った！');
      this.pushHudSnapshot(true);
      return true;
    }

    if (spellId === 'heal') {
      const amt = Math.round(
        computeHealAmount(this.progress.level) * getFactionHealMultiplier(this.progress.factionId),
      );
      this.hp = Math.min(MAX_HP, this.hp + amt);
      this.regenTimer = REGEN_DURATION_SEC;
      this.showCastBanner(spell.name, spell.element, `HP+${amt}＆継続治癒(6秒)`);
      this.pushHudSnapshot(true);
      return true;
    }

    if (spellId === 'shield') {
      this.shieldCharges = SHIELD_MAX_CHARGES;
      this.shieldTimer = SHIELD_DURATION_SEC;
      this.justGuardTimer = JUST_GUARD_WINDOW_SEC;
      this.wizard.shieldDome.visible = true;
      this.showCastBanner(spell.name, spell.element, '護壁(3回)＋ジャストガード待機！');
      this.pushHudSnapshot(true);
      return true;
    }

    if (spellId === 'mana_surge') {
      const gain = Math.round(
        computeManaSurgeAmount(this.progress.level) *
          getFactionManaMultiplier(this.progress.factionId),
      );
      this.mp = Math.min(MAX_MP, this.mp + gain);
      this.showCastBanner(spell.name, spell.element, `魔力が+${gain}回復した！`);
      this.pushHudSnapshot(true);
      return true;
    }

    // Context world interaction spells
    const target = this.findNearestEntityForSpell(spellId);
    if (target) {
      if (target.kind === 'crystal_seal') {
        const aliveEnemies = this.currentMap.enemies.filter((e) => e.alive).length;
        if (aliveEnemies > 0) {
          this.showNotice(`まだ魔物が${aliveEnemies}体残っています。先に退けよう！`);
          this.pushHudSnapshot(true);
          return false;
        }
      }

      target.completed = true;
      this.completedEntityIds.add(target.id);
      target.onCompleteVisual?.();
      this.playSpellVfx(spellId, target.position.x, target.position.z, spell.emissiveHex);
      this.trauma = Math.min(1, this.trauma + 0.2);

      let bannerMsg = `${target.name}に魔法が宿った！`;
      if (target.questId) {
        const res = advanceQuest(this.progress, target.questId, 1);
        this.progress = res.next;
        if (res.leveledUp) {
          this.audio.playLevelUp();
          bannerMsg = `Lv.${this.progress.level} アップ！${res.quest?.title ?? ''}`;
        } else if (res.justCompleted && res.quest) {
          this.audio.playQuestComplete();
          bannerMsg = `クエスト完了「${res.quest.title}」SP+${res.quest.rewardSp}`;
        }
      }

      if (target.kind === 'crystal_seal') {
        const bossRes = advanceQuest(this.progress, 'q_sanctum_boss', 1);
        this.progress = bossRes.next;
        this.triggerVictory();
      } else {
        this.saveState();
      }
      this.showCastBanner(spell.name, spell.element, bannerMsg);
      this.pushHudSnapshot(true);
      return true;
    }

    // Harmless celebratory cast when no matching object is right nearby
    this.playSpellVfx(
      spellId,
      this.playerPos.x - Math.sin(this.playerYaw) * 1.4,
      this.playerPos.z - Math.cos(this.playerYaw) * 1.4,
      spell.emissiveHex,
    );
    this.showCastBanner(spell.name, spell.element, '魔力の光が宙に舞った');
    this.pushHudSnapshot(true);
    return true;
  }

  private playSpellVfx(spellId: SpellId, x: number, z: number, colorHex: number) {
    switch (spellId) {
      case 'gate_open':
        this.triggerShockwave(0xffd27a, 0.6, 10.5, x, z);
        this.triggerShockwave2(0xfff4c2, 0.85, 13.0, x, z);
        this.spawnSpellEffect(x, 0.4, z, 0xffd27a, 24, 3.6, 'spiral');
        this.spawnSpellEffect(x, 0.8, z, 0xfff3b8, 14, 4.0, 'rise');
        break;
      case 'lumina':
        // Soft floating golden starlight orbs rising slowly
        this.triggerShockwave(0xffe082, 0.48, 5.2, x, z);
        this.spawnSpellEffect(x, 0.9, z, 0xffdc6b, 18, 2.8, 'rise');
        this.spawnSpellEffect(x, 1.35, z, 0xfff8d6, 10, 2.2, 'spiral');
        break;
      case 'flora':
        // Swirling emerald petal spiral + soft moss ring
        this.triggerShockwave(0x52c778, 0.58, 6.8, x, z);
        this.spawnSpellEffect(x, 0.3, z, 0x62d987, 22, 3.2, 'spiral');
        this.spawnSpellEffect(x, 0.6, z, 0xb8f2a2, 12, 2.4, 'rise');
        break;
      case 'levi':
        // Fast upward cyclone wind vortex
        this.triggerShockwave(0x8bd1f2, 0.42, 7.2, x, z);
        this.spawnSpellEffect(x, 0.25, z, 0x76b8dc, 24, 5.6, 'spiral');
        this.spawnSpellEffect(x, 1.0, z, 0xe8f7ff, 12, 4.8, 'ring');
        break;
      case 'unlock':
        // Crisp amber rune shard ring + golden lock wave
        this.triggerShockwave(0xe2b36a, 0.5, 7.8, x, z);
        this.triggerShockwave2(0xfff0c4, 0.65, 5.4, x, z);
        this.spawnSpellEffect(x, 1.25, z, 0xffcc6e, 22, 5.2, 'ring');
        this.spawnSpellEffect(x, 1.4, z, 0xfff4c9, 10, 3.0, 'rise');
        break;
      case 'aqua':
        // Twin azure water ripples + fountain droplets
        this.triggerShockwave(0x46b8e0, 0.56, 7.4, x, z);
        this.triggerShockwave2(0xa5e8ff, 0.72, 10.2, x, z);
        this.spawnSpellEffect(x, 0.8, z, 0x5cc3e0, 22, 4.8, 'fountain');
        break;
      case 'ignis':
        // Fiery red-orange blast ring + embers
        this.triggerShockwave(0xff6b35, 0.34, 5.8, x, z);
        this.spawnSpellEffect(x, 1.2, z, 0xff7b4d, 22, 5.8, 'burst');
        this.spawnSpellEffect(x, 1.1, z, 0xffd166, 12, 4.0, 'ring');
        break;
      case 'tempest':
        // High-voltage electric cyan-gold lance shockwave
        this.triggerShockwave(0x56c8e8, 0.3, 8.2, x, z);
        this.triggerShockwave2(0xe6fbff, 0.42, 11.4, x, z);
        this.spawnSpellEffect(x, 1.35, z, 0x74e5ff, 26, 7.2, 'ring');
        this.spawnSpellEffect(x, 1.0, z, 0xfff59e, 14, 5.6, 'burst');
        break;
      case 'radiance':
        // Grand dual celestial nova wave
        this.triggerShockwave(0xffe484, 0.5, 12.5, x, z);
        this.triggerShockwave2(0xffffff, 0.68, 15.5, x, z);
        this.spawnSpellEffect(x, 1.0, z, 0xffe484, 28, 7.2, 'ring');
        this.spawnSpellEffect(x, 0.5, z, 0xfff7cc, 18, 5.4, 'rise');
        break;
      case 'heal':
        // Soothing double seafoam dome rise
        this.triggerShockwave(0x70dfc4, 0.62, 6.2, x, z);
        this.triggerShockwave2(0xc4ffee, 0.82, 4.6, x, z);
        this.spawnSpellEffect(x, 0.35, z, 0x70dfc4, 22, 2.8, 'rise');
        this.spawnSpellEffect(x, 0.6, z, 0xd1fff2, 14, 2.6, 'spiral');
        break;
      case 'shield':
        // Crisp geometric sapphire ward snap
        this.triggerShockwave(0x7ca2f2, 0.38, 4.8, x, z);
        this.spawnSpellEffect(x, 1.15, z, 0x7ca2f2, 20, 3.0, 'ring');
        this.spawnSpellEffect(x, 0.8, z, 0xc9dcff, 12, 2.2, 'spiral');
        break;
      case 'mana_surge':
        // Ascending indigo-gold starlight mana fountain
        this.triggerShockwave(0xa78bfa, 0.55, 7.0, x, z);
        this.triggerShockwave2(0xffea9e, 0.72, 9.2, x, z);
        this.spawnSpellEffect(x, 0.25, z, 0xbda4ff, 26, 3.8, 'spiral');
        this.spawnSpellEffect(x, 0.6, z, 0xffe89e, 14, 3.2, 'rise');
        break;
      default:
        this.spawnSpellEffect(x, 1.25, z, colorHex, 18, 4.2, 'burst');
    }
  }

  private launchSpellProjectile(kind: 'fireball' | 'lightning_lance' | 'light_nova') {
    const proj = this.projectiles.find((p) => !p.active);
    if (!proj) return;
    const spellId: SpellId =
      kind === 'fireball' ? 'ignis' : kind === 'lightning_lance' ? 'tempest' : 'radiance';
    proj.active = true;
    proj.isEnemy = false;
    proj.kind = kind;
    proj.spellId = spellId;
    proj.trailTimer = 0;
    proj.life = kind === 'light_nova' ? 0.72 : kind === 'lightning_lance' ? 1.8 : 2.6;
    proj.damage = Math.round(
      computeSpellDamage(spellId, this.progress.level) *
        getFactionDamageMultiplier(this.progress.factionId),
    );

    // Spawn cleanly in front of the player's right-hand wand tip
    const fwdX = -Math.sin(this.camYaw) * Math.cos(this.camPitch);
    const fwdY = -Math.sin(this.camPitch);
    const fwdZ = -Math.cos(this.camYaw) * Math.cos(this.camPitch);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);
    proj.pos.set(
      this.playerPos.x + fwdX * 0.95 + rightX * 0.24,
      this.playerPos.y + 1.48 + fwdY * 0.5,
      this.playerPos.z + fwdZ * 0.95 + rightZ * 0.24,
    );

    let dirX = fwdX;
    let dirY = fwdY;
    let dirZ = fwdZ;

    // Gentle auto-aim toward closest living enemy or unhit training dummy within 22m
    if (this.currentMap) {
      let bestDist = 22;
      for (const e of this.currentMap.enemies) {
        if (!e.alive) continue;
        const d = e.position.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          const targetY = e.archetype === 'boss' ? 2.4 : e.archetype === 'wisp' ? 1.65 : 1.15;
          dirX = e.position.x - proj.pos.x;
          dirY = targetY - proj.pos.y;
          dirZ = e.position.z - proj.pos.z;
          const len = Math.hypot(dirX, dirY, dirZ) || 1;
          dirX /= len;
          dirY /= len;
          dirZ /= len;
        }
      }
      if (bestDist === 22) {
        for (const ent of this.currentMap.entities) {
          if (ent.kind !== 'dummy' || ent.completed) continue;
          const d = ent.position.distanceTo(this.playerPos);
          if (d < bestDist) {
            bestDist = d;
            dirX = ent.position.x - proj.pos.x;
            dirY = 1.45 - proj.pos.y;
            dirZ = ent.position.z - proj.pos.z;
            const len = Math.hypot(dirX, dirY, dirZ) || 1;
            dirX /= len;
            dirY /= len;
            dirZ /= len;
          }
        }
      }
    }

    const speed = kind === 'lightning_lance' ? 29 : kind === 'light_nova' ? 16 : 21;
    proj.vel.set(dirX * speed, dirY * speed, dirZ * speed);

    const mat = proj.mesh.material as THREE.MeshBasicMaterial;
    if (kind === 'fireball') {
      mat.color.setHex(0xff7838);
      proj.mesh.scale.set(1.25, 1.25, 1.25);
      proj.mesh.rotation.set(0, 0, 0);
    } else if (kind === 'lightning_lance') {
      mat.color.setHex(0x6ce8ff);
      proj.mesh.scale.set(0.65, 0.65, 3.0);
      _v2.copy(proj.pos).add(proj.vel);
      proj.mesh.position.copy(proj.pos);
      proj.mesh.lookAt(_v2);
    } else {
      mat.color.setHex(0xffe885);
      proj.mesh.scale.set(1.65, 1.65, 1.65);
      proj.mesh.rotation.set(0, 0, 0);
    }

    proj.mesh.position.copy(proj.pos);
    proj.mesh.visible = true;
  }

  private detonateLightNova(x: number, y: number, z: number, baseDamage: number) {
    if (!this.currentMap) return;
    let hits = 0;
    for (const e of this.currentMap.enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.position.x - x, e.position.z - z) <= 8.8) {
        this.damageEnemy(e, baseDamage, 4.8, 'radiance');
        e.stunTimer = 2.0;
        hits++;
      }
    }
    let cleared = 0;
    for (const ep of this.projectiles) {
      if (ep.active && ep.isEnemy && Math.hypot(ep.pos.x - x, ep.pos.z - z) <= 11.5) {
        ep.active = false;
        ep.mesh.visible = false;
        cleared++;
      }
    }
    this.triggerShockwave(0xffe484, 0.45, 12.0, x, z);
    this.triggerShockwave2(0xffffff, 0.62, 15.0, x, z);
    this.spawnSpellEffect(x, Math.max(0.8, y), z, 0xffe484, 24, 6.8, 'ring');
    this.trauma = Math.min(1, this.trauma + 0.4);
    if (hits > 0 || cleared > 0) {
      this.showNotice(
        cleared > 0
          ? `閃光弾炸裂！${hits}体を怯ませ敵弾${cleared}発を消去`
          : `閃光弾炸裂！${hits}体の魔物を怯ませた`,
      );
    }
  }

  private launchEnemyOrb(enemy: EnemyEntity) {
    const proj = this.projectiles.find((p) => !p.active);
    if (!proj) return;
    proj.active = true;
    proj.isEnemy = true;
    proj.kind = 'enemy_orb';
    proj.trailTimer = 0;
    proj.life = 3.2;
    proj.damage = enemy.attackDamage;
    proj.pos.set(enemy.position.x, 1.5, enemy.position.z);
    _v1.set(this.playerPos.x - proj.pos.x, 1.15 - proj.pos.y, this.playerPos.z - proj.pos.z).normalize();
    proj.vel.copy(_v1).multiplyScalar(10.5);
    (proj.mesh.material as THREE.MeshBasicMaterial).color.setHex(0x4cf0dc);
    proj.mesh.scale.setScalar(0.9);
    proj.mesh.rotation.set(0, 0, 0);
    proj.mesh.position.copy(proj.pos);
    proj.mesh.visible = true;
  }

  private triggerShockwave(
    colorHex: number,
    duration = 0.45,
    maxScale = 8.5,
    x = this.playerPos.x,
    z = this.playerPos.z,
  ) {
    const mat = this.shockwaveRing.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex);
    mat.opacity = 0.88;
    this.shockwaveRing.position.set(x, 0.25, z);
    this.shockwaveRing.scale.setScalar(0.8);
    this.shockwaveMaxTimer = duration;
    this.shockwaveMaxScale = maxScale;
    this.shockwaveTimer = duration;
  }

  private triggerShockwave2(
    colorHex: number,
    duration = 0.6,
    maxScale = 10.5,
    x = this.playerPos.x,
    z = this.playerPos.z,
  ) {
    const mat = this.shockwaveRing2.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex);
    mat.opacity = 0.72;
    this.shockwaveRing2.position.set(x, 0.42, z);
    this.shockwaveRing2.scale.setScalar(0.6);
    this.shockwaveMaxTimer2 = duration;
    this.shockwaveMaxScale2 = maxScale;
    this.shockwaveTimer2 = duration;
  }

  private spawnDamagePopup(worldX: number, worldY: number, worldZ: number, text: string, color: string, weak = false) {
    this.popupSeq += 1;
    const worldPos = new THREE.Vector3(worldX, worldY, worldZ);
    const proj = worldPos.clone().project(this.camera);
    const x = Math.max(8, Math.min(92, (proj.x * 0.5 + 0.5) * 100));
    const y = Math.max(10, Math.min(88, (-proj.y * 0.5 + 0.5) * 100));
    this.damagePopups.push({
      id: this.popupSeq,
      text,
      x,
      y,
      color,
      weak,
      ttl: 0.85,
      worldPos,
    });
    if (this.damagePopups.length > 10) this.damagePopups.shift();
  }

  private damageEnemy(enemy: EnemyEntity, rawDmg: number, knockForce = 2.6, spellId?: SpellId) {
    const weakInfo = spellId
      ? getEnemyWeaknessMultiplier(spellId, enemy.archetype)
      : { multiplier: 1.0, isWeak: false };
    const dmg = Math.max(1, Math.round(rawDmg * weakInfo.multiplier));
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.hitFlashTimer = 0.08;
    enemy.visual.hitMat.emissive.setHex(0xffffff);
    enemy.visual.hitMat.emissiveIntensity = 1.6;
    const dx = enemy.position.x - this.playerPos.x;
    const dz = enemy.position.z - this.playerPos.z;
    const len = Math.hypot(dx, dz) || 1;
    enemy.velocity.x += (dx / len) * knockForce;
    enemy.velocity.z += (dz / len) * knockForce;
    this.spawnBurst(enemy.position.x, 1.1, enemy.position.z, weakInfo.isWeak ? 0xffe46b : 0xff9452, 12, 4.2);
    this.spawnDamagePopup(
      enemy.position.x + (Math.random() - 0.5) * 0.6,
      enemy.archetype === 'boss' ? 3.2 : 1.9,
      enemy.position.z,
      weakInfo.isWeak ? `弱点! -${dmg}` : `-${dmg}`,
      weakInfo.isWeak ? '#FFE875' : '#FFD4B8',
      weakInfo.isWeak,
    );
    this.hitstop = 0.045;
    this.trauma = Math.min(1, this.trauma + 0.28);
    this.audio.playHit(enemy.hp <= 0);

    // Boss Phase 2 transformation at <= 50% HP
    if (enemy.archetype === 'boss' && !enemy.bossPhase2 && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.bossPhase2 = true;
      enemy.visual.hitMat.color.setHex(0xff3b5c);
      enemy.visual.hitMat.emissive.setHex(0xff5a2e);
      enemy.visual.hitMat.emissiveIntensity = 1.15;
      this.audio.playBossPhase2();
      this.triggerShockwave(0xff4f6d, 0.72, 14.5, enemy.position.x, enemy.position.z);
      this.triggerShockwave2(0xffd26b, 0.9, 17.5, enemy.position.x, enemy.position.z);
      this.showCastBanner('星喰らいの巨像・第二形態！', 'fire', '攻撃速度が上昇した！護壁と回避を駆使しよう');
    }

    if (enemy.hp <= 0 && enemy.alive) {
      enemy.alive = false;
      enemy.koTimer = 0.42;
      enemy.telegraphActive = false;
      (enemy.visual.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
      this.enemiesDefeated += 1;
      this.progress.rankPoints += enemy.archetype === 'boss' ? 120 : 25;
      const questId = enemy.archetype === 'boss' ? 'q_sanctum_boss' : 'q_dungeon_trial';
      const res = advanceQuest(this.progress, questId, 1);
      this.progress = res.next;
      const aliveAfter = this.currentMap ? this.currentMap.enemies.filter((e) => e.alive).length : 0;
      if (this.mapId === 'dungeon' && aliveAfter === 0 && this.dungeonFloor >= MAX_DUNGEON_FLOOR) {
        this.dungeonFloorCleared = true;
      }
      if (res.leveledUp) {
        this.audio.playLevelUp();
        this.showCastBanner(`Lv.${this.progress.level} アップ！`, 'star', '攻撃・回復魔法の威力が増した！');
      }
      if (res.justCompleted) {
        this.audio.playQuestComplete();
        const stairsStatus =
          aliveAfter === 0
            ? this.dungeonFloor >= MAX_DUNGEON_FLOOR
              ? 'B5F・星廟への下り階段が開いた！'
              : `B${this.dungeonFloor + 1}Fへの下り階段が開いた！`
            : `この階の残り魔物${aliveAfter}体を倒して階段を開放しよう！`;
        this.showNotice(
          enemy.archetype === 'boss'
            ? '星喰らいの巨像を撃破！深層の大結晶を解錠して学園1位を掴もう！'
            : `依頼「不思議な地下迷宮の掃討」達成！${stairsStatus}`,
        );
      } else if (this.mapId === 'dungeon' && aliveAfter === 0) {
        this.audio.playQuestComplete();
        this.showNotice(
          this.dungeonFloor >= MAX_DUNGEON_FLOOR
            ? 'B4F制覇！下り階段から最下層 B5F「深層の星廟」へ進もう！'
            : `B${this.dungeonFloor}Fの魔物を全滅させた！下り階段で B${this.dungeonFloor + 1}F へ降りよう！`,
        );
      }
      // Drop glowing HP/MP starlight orb
      const dropKind: 'hp' | 'mp' = this.hp < 65 ? 'hp' : 'mp';
      const orbMesh = createStarlightPickup(dropKind);
      orbMesh.position.set(enemy.position.x, 0, enemy.position.z);
      this.scene.add(orbMesh);
      this.pickups.push({
        kind: dropKind,
        pos: new THREE.Vector3(enemy.position.x, 0, enemy.position.z),
        mesh: orbMesh,
        life: 18,
      });
      this.saveState();
    }
  }

  private hurtPlayer(rawDmg: number, attacker?: EnemyEntity) {
    if (this.phase !== 'playing') return;
    if (this.dodgeIframeTimer > 0) {
      this.showNotice('回避成功！');
      return;
    }
    const res = computeIncomingDamage(
      rawDmg,
      this.shieldCharges,
      this.shieldTimer,
      this.justGuardTimer,
    );
    this.shieldCharges = res.nextShieldCharges;
    this.wizard.shieldDome.visible = this.shieldCharges > 0 && this.shieldTimer > 0;
    if (res.blocked) {
      if (res.justGuard) {
        this.justGuardTimer = 0;
        this.mp = Math.min(MAX_MP, this.mp + res.mpBonus);
        this.audio.playJustGuard();
        this.triggerShockwave(0xffe89e, 0.42, 7.6);
        this.spawnSpellEffect(this.playerPos.x, 1.2, this.playerPos.z, 0xffe89e, 24, 5.0, 'ring');
        this.showCastBanner('ジャストガード！', 'ward', `反射ダメージ＆MP+${res.mpBonus}！`);
        if (attacker && attacker.alive) {
          this.damageEnemy(attacker, res.reflectedDamage, 5.5);
          attacker.stunTimer = 1.6;
        } else if (this.currentMap) {
          for (const e of this.currentMap.enemies) {
            if (e.alive && e.position.distanceTo(this.playerPos) <= 6.5) {
              this.damageEnemy(e, Math.round(res.reflectedDamage * 0.7), 4.0);
            }
          }
        }
      } else {
        this.audio.playSpell('ward');
        this.spawnBurst(this.playerPos.x, 1.2, this.playerPos.z, 0x7ca2f2, 14, 3.6);
        this.showNotice(`護壁が攻撃を防いだ！（残り${this.shieldCharges}回）`);
      }
      this.pushHudSnapshot(true);
      return;
    }

    this.hp = Math.max(0, this.hp - res.hpDamage);
    this.damageTaken += res.hpDamage;
    this.trauma = Math.min(1, this.trauma + 0.5);
    this.hitstop = 0.04;
    this.audio.playHit(true);
    this.spawnBurst(this.playerPos.x, 1.0, this.playerPos.z, 0xff5a4a, 14, 3.8);

    if (checkDungeonOutcome(this.hp, false) === 'defeat') {
      this.triggerDefeat();
    } else {
      this.pushHudSnapshot(true);
    }
  }

  private triggerVictory() {
    this.audio.playVictory();
    const clearTime = Math.max(1, Math.round(this.runElapsedSec));
    if (this.bestTimeSec === null || clearTime < this.bestTimeSec) {
      this.bestTimeSec = clearTime;
    }
    const ranking = computeAcademyRanking(this.progress.rankPoints, this.progress.factionId);
    this.runStats = {
      outcome: 'victory',
      clearTimeSec: clearTime,
      questsCompleted: this.progress.completedQuests.length,
      totalQuests: QUESTS.length,
      enemiesDefeated: this.enemiesDefeated,
      chantsCast: this.chantsCast,
      damageTaken: this.damageTaken,
      bestTimeSec: this.bestTimeSec,
      deepestFloor: this.deepestFloor,
      rank: ranking.playerRank,
      rankPoints: this.progress.rankPoints,
    };
    this.saveState();
    this.phase = 'gameover';
    document.body.dataset.state = 'gameover';
    this.keys.clear();
  }

  private triggerDefeat() {
    this.audio.playDefeat();
    const ranking = computeAcademyRanking(this.progress.rankPoints, this.progress.factionId);
    this.runStats = {
      outcome: 'defeat',
      clearTimeSec: Math.round(this.runElapsedSec),
      questsCompleted: this.progress.completedQuests.length,
      totalQuests: QUESTS.length,
      enemiesDefeated: this.enemiesDefeated,
      chantsCast: this.chantsCast,
      damageTaken: this.damageTaken,
      bestTimeSec: this.bestTimeSec,
      deepestFloor: this.deepestFloor,
      rank: ranking.playerRank,
      rankPoints: this.progress.rankPoints,
    };
    this.phase = 'gameover';
    document.body.dataset.state = 'gameover';
    this.keys.clear();
    this.pushHudSnapshot(true);
  }

  private showCastBanner(spellName: string, element: SpellElement, effectText: string) {
    this.castBannerSeq += 1;
    this.castBanner = { spellName, element, effectText, id: this.castBannerSeq };
    this.castBannerTimer = 2.1;
  }

  private showNotice(text: string) {
    this.noticeText = text;
    this.noticeTimer = 2.6;
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number, speed: number) {
    this.spawnSpellEffect(x, y, z, colorHex, count, speed, 'burst');
  }

  private spawnSpellEffect(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
    mode: ParticleMode,
  ) {
    const col = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_COUNT;
      p.active = true;
      p.mode = mode;
      p.originX = x;
      p.originZ = z;
      const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4;
      p.angle = a;
      p.radius = mode === 'spiral' ? 0.55 + Math.random() * 0.9 : 0.2 + Math.random() * 0.4;
      p.color.copy(col);

      if (mode === 'rise') {
        p.pos.set(x + Math.cos(a) * (0.4 + Math.random() * 1.1), y + Math.random() * 0.4, z + Math.sin(a) * (0.4 + Math.random() * 1.1));
        p.vel.set((Math.random() - 0.5) * 0.5, speed * (0.65 + Math.random() * 0.5), (Math.random() - 0.5) * 0.5);
        p.life = 0.75 + Math.random() * 0.45;
        p.scale = 0.26 + Math.random() * 0.28;
      } else if (mode === 'spiral') {
        p.pos.set(x + Math.cos(a) * p.radius, y + Math.random() * 0.5, z + Math.sin(a) * p.radius);
        p.vel.set(0, speed * (0.55 + Math.random() * 0.35), 0);
        p.life = 0.8 + Math.random() * 0.35;
        p.scale = 0.28 + Math.random() * 0.26;
      } else if (mode === 'fountain') {
        p.pos.set(x, y, z);
        const sp = speed * (0.35 + Math.random() * 0.4);
        p.vel.set(Math.cos(a) * sp, speed * (0.95 + Math.random() * 0.45), Math.sin(a) * sp);
        p.life = 0.7 + Math.random() * 0.35;
        p.scale = 0.26 + Math.random() * 0.26;
      } else if (mode === 'ring') {
        p.pos.set(x + Math.cos(a) * 0.4, y, z + Math.sin(a) * 0.4);
        const sp = speed * (0.75 + Math.random() * 0.3);
        p.vel.set(Math.cos(a) * sp, (Math.random() - 0.5) * 0.6, Math.sin(a) * sp);
        p.life = 0.5 + Math.random() * 0.3;
        p.scale = 0.32 + Math.random() * 0.3;
      } else {
        p.pos.set(x, y, z);
        const elev = Math.random() * 0.8 + 0.2;
        const sp = speed * (0.45 + Math.random() * 0.65);
        p.vel.set(Math.cos(a) * sp, elev * sp, Math.sin(a) * sp);
        p.life = 0.55 + Math.random() * 0.4;
        p.scale = 0.28 + Math.random() * 0.34;
      }
      p.maxLife = p.life;
    }
  }

  private saveState() {
    try {
      localStorage.setItem(
        SAVE_STORAGE_KEY,
        serializeSave({
          completedQuests: this.progress.completedQuests,
          questsProgress: this.progress.questsProgress,
          level: this.progress.level,
          xp: this.progress.xp,
          rankPoints: this.progress.rankPoints,
          factionId: this.progress.factionId,
          factionRep: this.progress.factionRep,
          talkedLeaders: this.progress.talkedLeaders,
          hpPotions: this.hpPotions,
          mpPotions: this.mpPotions,
          deepestFloor: this.deepestFloor,
          bestTimeSec: this.bestTimeSec,
          cameraMode: this.cameraMode,
        }),
      );
    } catch {
      // ignore storage quota errors
    }
  }

  private findNearestEntity(): WorldEntity | null {
    if (!this.currentMap) return null;
    let best: WorldEntity | null = null;
    let bestDist = Infinity;
    for (const ent of this.currentMap.entities) {
      const d = ent.position.distanceTo(this.playerPos);
      if (d <= ent.radius && d < bestDist) {
        bestDist = d;
        best = ent;
      }
    }
    return best;
  }

  private findNearestEntityForSpell(spellId: SpellId): WorldEntity | null {
    if (!this.currentMap) return null;
    let best: WorldEntity | null = null;
    let bestDist = Infinity;
    for (const ent of this.currentMap.entities) {
      if (ent.completed || !ent.spellIds.includes(spellId)) continue;
      const d = ent.position.distanceTo(this.playerPos);
      if (d <= ent.radius + 1.2 && d < bestDist) {
        bestDist = d;
        best = ent;
      }
    }
    return best;
  }

  public getContextualSpellIds(): SpellId[] {
    if (this.phase === 'title') return ['gate_open'];
    const nearby = this.findNearestEntity();
    if (nearby && !nearby.completed && nearby.spellIds.length > 0) {
      if (this.mp < 30 && !nearby.spellIds.includes('mana_surge')) {
        return [...nearby.spellIds, 'mana_surge'];
      }
      return nearby.spellIds;
    }
    if (this.mapId === 'dungeon' || this.mapId === 'sanctum') {
      const alive = this.currentMap?.enemies.some((e) => e.alive);
      if (alive) return COMBAT_SPELL_IDS;
      return ['unlock', 'heal', 'mana_surge'];
    }
    let list: SpellId[];
    if (this.mapId === 'library') list = ['levi', 'unlock', 'lumina'];
    else if (this.mapId === 'greenhouse') list = ['aqua', 'lumina', 'flora'];
    else if (this.mapId === 'training') list = ['ignis', 'tempest', 'radiance'];
    else if (this.mapId === 'hall') list = ['lumina', 'flora'];
    else list = ['lumina', 'flora'];
    if (this.mp < 40 && !list.includes('mana_surge')) {
      return [...list, 'mana_surge'];
    }
    return list;
  }

  private resolveCollisions(pos: THREE.Vector3, colliders: BoxCollider[], radius: number) {
    const bounds = this.currentMap?.dungeonLayout?.bounds ?? MAPS[this.mapId].bounds;
    pos.x = THREE.MathUtils.clamp(pos.x, bounds.minX, bounds.maxX);
    pos.z = THREE.MathUtils.clamp(pos.z, bounds.minZ, bounds.maxZ);

    for (const c of colliders) {
      const closestX = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      }
    }
  }

  private tick() {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    const dt = Math.min(rawDt, 0.05);

    this.simElapsed += dt;

    // Real-time feedback timers always tick
    if (this.castBannerTimer > 0) {
      this.castBannerTimer -= dt;
      if (this.castBannerTimer <= 0) this.castBanner = null;
    }
    if (this.noticeTimer > 0) {
      this.noticeTimer -= dt;
      if (this.noticeTimer <= 0) this.noticeText = null;
    }
    for (let i = this.damagePopups.length - 1; i >= 0; i--) {
      const pop = this.damagePopups[i];
      pop.ttl -= dt;
      pop.worldPos.y += dt * 1.45;
      const pr = pop.worldPos.clone().project(this.camera);
      pop.x = Math.max(8, Math.min(92, (pr.x * 0.5 + 0.5) * 100));
      pop.y = Math.max(10, Math.min(88, (-pr.y * 0.5 + 0.5) * 100));
      if (pop.ttl <= 0) this.damagePopups.splice(i, 1);
    }
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 1.9);
    if (this.wandRecoil > 0) this.wandRecoil = Math.max(0, this.wandRecoil - dt * 3.8);
    if (this.circleFlash > 0) this.circleFlash = Math.max(0, this.circleFlash - dt * 1.65);
    if (this.fovPulse > 0) {
      this.fovPulse = Math.max(0, this.fovPulse - dt * 2.8);
      this.camera.fov = 58 + Math.sin(this.fovPulse * Math.PI) * 3.8;
      this.camera.updateProjectionMatrix();
    }
    if (this.castFlashTimer > 0) {
      this.castFlashTimer -= dt;
      if (this.castFlashTimer <= 0) {
        this.castFlashColor = null;
        this.castFlashSpellId = null;
      }
    }

    // Update progressive 3D magic circle following caster
    const activeSpell = SPELLS[this.activeSpellId] ?? SPELLS.gate_open;
    const targetRatio =
      activeSpell.phrases.length > 0
        ? this.chantStep / activeSpell.phrases.length
        : 0;
    const baseCircle = this.phase === 'title' ? Math.max(0.28, targetRatio) : targetRatio;
    this.chantRatioSmooth = THREE.MathUtils.damp(this.chantRatioSmooth, baseCircle, 9, dt);
    this.magicCircle.group.position.set(
      this.phase === 'title' ? 0 : this.playerPos.x,
      this.phase === 'title' ? 0 : this.playerPos.y,
      this.phase === 'title' ? 10.5 : this.playerPos.z,
    );
    this.magicCircle.setProgress(
      this.chantRatioSmooth,
      activeSpell.emissiveHex,
      this.simElapsed,
      this.circleFlash,
    );

    // Ambient dust drift
    this.ambientPoints.rotation.y = this.simElapsed * 0.02;

    if (this.currentMap) {
      for (const fn of this.currentMap.ambientUpdates) fn(this.simElapsed, dt);
      for (const ent of this.currentMap.entities) {
        ent.animUpdate?.(this.simElapsed, dt);
      }
    }

    if (this.phase === 'title') {
      // Live world orbital tour around the sunlit courtyard & clocktower
      const orbitA = this.simElapsed * 0.14;
      this.camera.position.set(
        Math.sin(orbitA) * 16.5,
        7.8 + Math.sin(this.simElapsed * 0.4) * 0.45,
        Math.cos(orbitA) * 14.5 + 3.0,
      );
      this.camera.lookAt(0, 6.2, -10.5);
      this.wizard.root.visible = true;
      this.fpWand.group.visible = false;
      this.wizard.root.position.set(0, 0, 10.5);
      this.wizard.root.rotation.y = Math.sin(this.simElapsed * 0.5) * 0.18;
    } else if (this.phase === 'playing') {
      this.runElapsedSec += dt;
      if (this.hitstop > 0) {
        this.hitstop -= dt;
      } else {
        this.updateSimulation(dt);
      }
      this.updateCamera(dt);
    }

    this.updateParticles(dt);
    this.updateShockwave(dt);
    this.updateWaypointBeacon();

    this.renderer.render(this.scene, this.camera);

    if (now - this.lastHudPush >= 110) {
      this.pushHudSnapshot(false);
    }

    this.scheduleNextTick();
  }

  private updateSimulation(dt: number) {
    // Cooldowns, shield, just guard, regen, and dodge timers (MP requires chanting to restore)
    for (const k of Object.keys(this.spellCooldowns) as SpellId[]) {
      const val = (this.spellCooldowns[k] ?? 0) - dt;
      if (val <= 0) delete this.spellCooldowns[k];
      else this.spellCooldowns[k] = val;
    }
    if (this.justGuardTimer > 0) this.justGuardTimer = Math.max(0, this.justGuardTimer - dt);
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.dodgeIframeTimer > 0) this.dodgeIframeTimer = Math.max(0, this.dodgeIframeTimer - dt);
    if (this.regenTimer > 0) {
      this.regenTimer = Math.max(0, this.regenTimer - dt);
      this.hp = Math.min(MAX_HP, this.hp + REGEN_HP_PER_SEC * dt);
    }
    if (this.shieldTimer > 0) {
      this.shieldTimer -= dt;
      if (this.shieldTimer <= 0) {
        this.shieldCharges = 0;
        this.justGuardTimer = 0;
        this.wizard.shieldDome.visible = false;
      } else {
        this.wizard.shieldDome.rotation.y += dt * (this.justGuardTimer > 0 ? 3.2 : 1.4);
      }
    }

    // Turning via ArrowLeft / ArrowRight / Q
    const turnSpeed = 2.0;
    const controlsBlocked = this.dialogueOpen || this.inputLocked;
    if (!controlsBlocked) {
      if (this.keys.has('ArrowLeft') || this.keys.has('KeyQ')) this.camYaw += turnSpeed * dt;
      if (this.keys.has('ArrowRight')) this.camYaw -= turnSpeed * dt;
    }

    // Movement input relative to camera yaw
    let moveFwd = 0;
    let moveStrafe = 0;
    if (!controlsBlocked) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveFwd += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveFwd -= 1;
      if (this.keys.has('KeyD')) moveStrafe += 1;
      if (this.keys.has('KeyA')) moveStrafe -= 1;
    }

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const moveSpeed = sprinting ? 9.6 : 6.4;

    let moving = false;
    if (moveFwd !== 0 || moveStrafe !== 0) {
      moving = true;
      const len = Math.hypot(moveFwd, moveStrafe) || 1;
      const nf = moveFwd / len;
      const ns = moveStrafe / len;
      const sin = Math.sin(this.camYaw);
      const cos = Math.cos(this.camYaw);
      const vx = (-sin * nf + cos * ns) * moveSpeed;
      const vz = (-cos * nf - sin * ns) * moveSpeed;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, vx, 14, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, vz, 14, dt);

      this.playerYaw = this.camYaw;
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 12, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 12, dt);
      this.playerYaw = this.camYaw;
    }

    // Coyote time + jump buffering
    if (this.grounded) this.coyoteTimer = 0.1;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
      if (this.coyoteTimer > 0) {
        this.playerVel.y = 7.4;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.squashY = 1.18;
        this.audio.playJump();
      }
    }

    // Gravity
    this.playerVel.y -= 19.5 * dt;

    // Integrate position
    const prevX = this.playerPos.x;
    const prevZ = this.playerPos.z;
    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.y += this.playerVel.y * dt;
    this.playerPos.z += this.playerVel.z * dt;

    if (this.playerPos.y <= 0) {
      if (!this.grounded && this.playerVel.y < -4) {
        this.squashY = 0.8;
      }
      this.playerPos.y = 0;
      this.playerVel.y = 0;
      this.grounded = true;
    }

    if (this.currentMap) {
      this.resolveCollisions(this.playerPos, this.currentMap.colliders, 0.58);
    }

    const distMoved = Math.hypot(this.playerPos.x - prevX, this.playerPos.z - prevZ);
    this.walkPhase += distMoved * 2.8;
    this.stepDist += distMoved;
    if (this.grounded && this.stepDist > 1.85 && moving) {
      this.stepDist = 0;
      this.audio.playFootstep(MAPS[this.mapId].isIndoor);
    }

    // Squash & stretch recovery + wizard gait
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 10, dt);
    const invSq = 1 / Math.sqrt(Math.max(0.6, this.squashY));
    this.wizard.root.position.copy(this.playerPos);
    this.wizard.root.rotation.y = this.playerYaw;
    this.wizard.body.scale.set(invSq, this.squashY, invSq);

    const swing = moving && this.grounded ? Math.sin(this.walkPhase) * 0.55 : 0;
    this.wizard.leftLeg.rotation.x = swing;
    this.wizard.rightLeg.rotation.x = -swing;
    this.wizard.leftArm.rotation.x = -swing * 0.6;
    this.wizard.rightArm.rotation.x = swing * 0.45 - this.wandRecoil * 0.7;

    // Update projectiles, pickups & enemies
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateEnemies(dt);
  }

  private updatePickups(dt: number) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      pk.mesh.rotation.y += dt * 2.2;
      pk.mesh.position.y = Math.sin(this.simElapsed * 3.8 + i) * 0.14;
      if (pk.pos.distanceTo(this.playerPos) <= 2.15) {
        if (pk.kind === 'hp') {
          this.hp = Math.min(MAX_HP, this.hp + 26);
          this.showNotice('星光の雫でHPが+26回復！');
        } else {
          this.mp = Math.min(MAX_MP, this.mp + 28);
          this.showNotice('魔力の雫でMPが+28回復！');
        }
        this.audio.playPickup();
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
        continue;
      }
      if (pk.life <= 0) {
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number) {
    if (!this.currentMap) return;
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      // Visible spell particle trails as projectiles fly through the air
      if (!p.isEnemy) {
        p.trailTimer -= dt;
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.045;
          const trailHex =
            p.kind === 'fireball'
              ? 0xff9248
              : p.kind === 'lightning_lance'
                ? 0x74e5ff
                : 0xffe885;
          this.spawnSpellEffect(p.pos.x, p.pos.y, p.pos.z, trailHex, 3, 1.6, 'burst');
        }
        // Light nova clears enemy orbs in flight along its path
        if (p.kind === 'light_nova') {
          for (const ep of this.projectiles) {
            if (ep.active && ep.isEnemy && ep.pos.distanceTo(p.pos) <= 2.4) {
              ep.active = false;
              ep.mesh.visible = false;
            }
          }
        }
      }

      if (p.life <= 0) {
        if (p.kind === 'light_nova') {
          this.detonateLightNova(p.pos.x, p.pos.y, p.pos.z, p.damage);
        }
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      if (p.isEnemy) {
        if (p.pos.distanceTo(this.playerPos) < 1.25 && Math.abs(p.pos.y - (this.playerPos.y + 1)) < 1.25) {
          p.active = false;
          p.mesh.visible = false;
          this.hurtPlayer(p.damage);
        }
      } else {
        // Check training dummies first (so shooting targets in star-dust training works!)
        let hitDummy = false;
        for (const ent of this.currentMap.entities) {
          if (ent.kind !== 'dummy' || ent.completed) continue;
          if (p.pos.distanceTo(ent.position) < 1.55 && Math.abs(p.pos.y - 1.45) < 1.9) {
            p.active = false;
            p.mesh.visible = false;
            ent.completed = true;
            this.completedEntityIds.add(ent.id);
            ent.onCompleteVisual?.();
            this.audio.playHit(true);
            this.spawnBurst(ent.position.x, 1.45, ent.position.z, 0x6bd490, 16, 4.2);
            this.spawnDamagePopup(ent.position.x, 2.2, ent.position.z, `HIT!`, '#7EF2A6', true);
            const res = advanceQuest(this.progress, 'q_training_dummies', 1);
            this.progress = res.next;
            if (res.leveledUp) {
              this.audio.playLevelUp();
              this.showCastBanner(`Lv.${this.progress.level} アップ！`, 'star', '実技試験で成長した！');
            } else if (res.justCompleted && res.quest) {
              this.audio.playQuestComplete();
              this.showCastBanner('実技試験クリア！', 'star', `${res.quest.title} · SP+${res.quest.rewardSp}`);
            } else {
              this.showNotice(`${ent.name}に命中！`);
            }
            this.saveState();
            this.pushHudSnapshot(true);
            hitDummy = true;
            break;
          }
        }
        if (hitDummy) continue;

        for (const e of this.currentMap.enemies) {
          if (!e.alive) continue;
          const hitRad = e.archetype === 'boss' ? 2.4 : e.archetype === 'golem' ? 1.65 : 1.15;
          if (p.pos.distanceTo(e.position) < hitRad + 0.55 && Math.abs(p.pos.y - (e.position.y + 1.4)) < 2.3) {
            p.active = false;
            p.mesh.visible = false;

            if (p.kind === 'lightning_lance') {
              const chain: EnemyEntity[] = [e];
              for (const other of this.currentMap.enemies) {
                if (other === e || !other.alive || chain.length >= 3) continue;
                if (other.position.distanceTo(e.position) <= 8.5) chain.push(other);
              }
              let interrupted = 0;
              chain.forEach((enemy, idx) => {
                const hitDmg = idx === 0 ? p.damage : Math.round(p.damage * 0.72);
                this.damageEnemy(enemy, hitDmg, 2.8, 'tempest');
                this.spawnSpellEffect(enemy.position.x, 1.35, enemy.position.z, 0x74e5ff, 14, 4.8, 'burst');
                if (enemy.telegraphActive) {
                  enemy.telegraphActive = false;
                  (enemy.visual.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
                  enemy.stunTimer = 1.6;
                  interrupted++;
                }
              });
              this.triggerShockwave(0x56c8e8, 0.3, 8.0, e.position.x, e.position.z);
              this.showNotice(
                interrupted > 0
                  ? `雷槍命中！${chain.length}連鎖＋詠唱中断！`
                  : `雷槍が${chain.length}体に連鎖！`,
              );
            } else if (p.kind === 'light_nova') {
              this.detonateLightNova(p.pos.x, p.pos.y, p.pos.z, p.damage);
            } else {
              // Fireball direct + burning splash
              this.damageEnemy(e, p.damage, 3.2, 'ignis');
              for (const other of this.currentMap.enemies) {
                if (other === e || !other.alive) continue;
                if (other.position.distanceTo(p.pos) <= 3.6) {
                  this.damageEnemy(other, Math.round(p.damage * 0.55), 1.8, 'ignis');
                }
              }
              this.triggerShockwave(0xff7838, 0.25, 4.4, p.pos.x, p.pos.z);
            }
            break;
          }
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    if (!this.currentMap) return;
    let activeAttackers = 0;
    const maxAttackers = 2;

    for (const e of this.currentMap.enemies) {
      if (!e.alive) {
        if (e.koTimer > 0) {
          e.koTimer -= dt;
          const t = Math.max(0, e.koTimer / 0.42);
          e.visual.group.scale.setScalar(t);
          e.visual.group.rotation.x = (1 - t) * 1.2;
          if (e.koTimer <= 0) e.visual.group.visible = false;
        }
        continue;
      }

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        if (e.hitFlashTimer <= 0) {
          e.visual.hitMat.emissive.setHex(e.archetype === 'slime' ? 0x1b1442 : 0x000000);
          e.visual.hitMat.emissiveIntensity = e.archetype === 'slime' ? 0.45 : 0;
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        e.visual.group.position.copy(e.position);
        continue;
      }

      // Apply knockback decay
      e.position.addScaledVector(e.velocity, dt);
      e.velocity.multiplyScalar(Math.exp(-8 * dt));

      const toPlayerX = this.playerPos.x - e.position.x;
      const toPlayerZ = this.playerPos.z - e.position.z;
      const dist = Math.hypot(toPlayerX, toPlayerZ) || 0.001;
      const nx = toPlayerX / dist;
      const nz = toPlayerZ / dist;

      // Rotate toward player
      e.visual.group.rotation.y = Math.atan2(nx, nz);

      if (e.telegraphActive) {
        activeAttackers++;
        e.telegraphTimer -= dt;
        const ringMat = e.visual.telegraphRing.material as THREE.MeshBasicMaterial;
        ringMat.opacity = 0.45 + Math.sin(this.simElapsed * 22) * 0.25;
        e.visual.telegraphRing.scale.setScalar(1.0 + (1 - Math.max(0, e.telegraphTimer / 0.6)) * 0.28);

        if (e.telegraphTimer <= 0) {
          e.telegraphActive = false;
          ringMat.opacity = 0;
            if (e.archetype === 'boss') {
              if (dist <= 6.2) {
                this.hurtPlayer(e.attackDamage, e);
                this.triggerShockwave(e.bossPhase2 ? 0xff4f6d : 0xe848ff, 0.45, 7.2, e.position.x, e.position.z);
              } else {
                // Dual astral orb volley (triple in Phase 2)
                this.launchEnemyOrb(e);
                this.launchEnemyOrb(e);
                if (e.bossPhase2) this.launchEnemyOrb(e);
              }
              e.attackCooldown = e.bossPhase2 ? 1.55 : 2.4;
            } else if (e.archetype === 'wisp') {
            this.launchEnemyOrb(e);
            e.attackCooldown = 2.6;
          } else {
            if (dist <= e.attackRange + 0.9) {
              this.hurtPlayer(e.attackDamage, e);
            }
            e.attackCooldown = e.archetype === 'golem' ? 2.8 : 1.7;
          }
        }
        e.visual.group.position.copy(e.position);
        continue;
      }

      e.attackCooldown -= dt;

      // Distinct movement policies per archetype
      if (e.archetype === 'slime') {
        // Chaser/Swarmer: hops steadily toward player
        if (dist > 1.7 && dist < 18) {
          e.position.x += nx * e.speed * dt;
          e.position.z += nz * e.speed * dt;
        }
        e.visual.group.position.set(
          e.position.x,
          Math.abs(Math.sin(this.simElapsed * 5.2)) * 0.36,
          e.position.z,
        );
      } else if (e.archetype === 'wisp') {
        // Kiter/Ranged: maintains 7-9m orbit ring around player
        const desired = 8.2;
        const radial = dist > desired + 1 ? 0.8 : dist < desired - 1 ? -0.75 : 0;
        e.position.x += (nx * radial - nz * e.orbitDir * 0.7) * e.speed * dt;
        e.position.z += (nz * radial + nx * e.orbitDir * 0.7) * e.speed * dt;
        e.visual.core.rotation.y += dt * 2.2;
        e.visual.group.position.set(
          e.position.x,
          Math.sin(this.simElapsed * 3.1) * 0.25,
          e.position.z,
        );
      } else if (e.archetype === 'boss') {
        // Astral Colossus boss: stately march + rotating halo
        if (dist > 5.0 && dist < 24) {
          e.position.x += nx * e.speed * dt;
          e.position.z += nz * e.speed * dt;
        }
        e.visual.core.rotation.y += dt * 1.9;
        if (e.visual.orbitRing) {
          e.visual.orbitRing.rotation.z += dt * 0.75;
        }
        e.visual.group.position.set(e.position.x, Math.sin(this.simElapsed * 1.8) * 0.08, e.position.z);
      } else {
        // Rune Golem: steady heavy march
        if (dist > 2.8 && dist < 20) {
          e.position.x += nx * e.speed * dt;
          e.position.z += nz * e.speed * dt;
        }
        e.visual.core.rotation.z += dt * 1.6;
        e.visual.group.position.set(e.position.x, 0, e.position.z);
      }

      const enemyRad = e.archetype === 'boss' ? 1.9 : e.archetype === 'golem' ? 1.1 : 0.7;
      this.resolveCollisions(e.position, this.currentMap.colliders, enemyRad);

      // Start telegraphed attack when allowed by token pool
      if (e.attackCooldown <= 0 && dist <= e.attackRange && activeAttackers < maxAttackers) {
        activeAttackers++;
        e.telegraphActive = true;
        e.telegraphTimer = e.archetype === 'boss' ? 0.85 : e.archetype === 'golem' ? 0.7 : 0.55;
        this.audio.playEnemyTelegraph();
      }
    }
  }

  private updateCamera(_dt: number) {
    const shake = this.trauma * this.trauma;
    const shakeX = (Math.random() - 0.5) * shake * 0.45;
    const shakeY = (Math.random() - 0.5) * shake * 0.35;

    this.wizard.root.visible = false;
    this.fpWand.group.visible = true;
    const bob = Math.sin(this.walkPhase) * (this.grounded ? 0.015 : 0);
    this.fpWand.group.position.set(0.36, -0.42 + bob, -0.68 - this.wandRecoil * 0.08);
    this.fpWand.group.rotation.set(-0.34 - this.wandRecoil * 0.22, -0.2, 0.14);

    this.camera.position.set(
      this.playerPos.x + shakeX,
      this.playerPos.y + 1.66 + shakeY,
      this.playerPos.z,
    );
    _v2.set(
      this.camera.position.x - Math.sin(this.camYaw) * Math.cos(this.camPitch) * 6,
      this.camera.position.y - Math.sin(this.camPitch) * 6,
      this.camera.position.z - Math.cos(this.camYaw) * Math.cos(this.camPitch) * 6,
    );
    this.camera.lookAt(_v2);
  }

  private updateParticles(dt: number) {
    let dirty = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      if (p.mode === 'rise') {
        p.pos.addScaledVector(p.vel, dt);
        p.pos.x += Math.sin(this.simElapsed * 3 + i) * 0.25 * dt;
      } else if (p.mode === 'spiral') {
        p.angle += dt * 4.8;
        p.radius += dt * 1.1;
        p.pos.x = p.originX + Math.cos(p.angle) * p.radius;
        p.pos.z = p.originZ + Math.sin(p.angle) * p.radius;
        p.pos.y += p.vel.y * dt;
      } else if (p.mode === 'fountain') {
        p.vel.y -= 9.5 * dt;
        p.pos.addScaledVector(p.vel, dt);
      } else if (p.mode === 'ring') {
        p.vel.multiplyScalar(Math.max(0.88, 1 - dt * 1.5));
        p.pos.addScaledVector(p.vel, dt);
      } else {
        p.vel.y -= 5.8 * dt;
        p.pos.addScaledVector(p.vel, dt);
      }
      const t = p.life / p.maxLife;
      _dummy.position.copy(p.pos);
      _dummy.rotation.set(this.simElapsed * 4 + i, this.simElapsed * 3, 0);
      _dummy.scale.setScalar(p.scale * t);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateShockwave(dt: number) {
    if (this.shockwaveTimer > 0) {
      this.shockwaveTimer -= dt;
      const mat = this.shockwaveRing.material as THREE.MeshBasicMaterial;
      const prog = 1 - Math.max(0, this.shockwaveTimer / Math.max(0.01, this.shockwaveMaxTimer));
      this.shockwaveRing.scale.setScalar(0.8 + prog * this.shockwaveMaxScale);
      mat.opacity = (1 - prog) * 0.85;
      if (this.shockwaveTimer <= 0) mat.opacity = 0;
    }
    if (this.shockwaveTimer2 > 0) {
      this.shockwaveTimer2 -= dt;
      const mat = this.shockwaveRing2.material as THREE.MeshBasicMaterial;
      const prog = 1 - Math.max(0, this.shockwaveTimer2 / Math.max(0.01, this.shockwaveMaxTimer2));
      this.shockwaveRing2.scale.setScalar(0.6 + prog * this.shockwaveMaxScale2);
      mat.opacity = (1 - prog) * 0.72;
      if (this.shockwaveTimer2 <= 0) mat.opacity = 0;
    }
  }

  private resolveStoryBeaconTarget(
    guidance: StoryGuidance,
    remainingEnemies: number,
  ): { pos: THREE.Vector3; label: string } | null {
    if (!this.currentMap || this.phase !== 'playing' || !this.progress.factionId) return null;

    // Inside procedural dungeon, point to nearest living enemy until stairs unlock
    if (this.mapId === 'dungeon' && remainingEnemies > 0) {
      let bestPos: THREE.Vector3 | null = null;
      let bestDist = Infinity;
      let bestName = '魔物';
      for (const e of this.currentMap.enemies) {
        if (!e.alive) continue;
        const d = e.position.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestPos = e.position;
          bestName = e.name;
        }
      }
      if (bestPos) return { pos: bestPos.clone(), label: bestName };
    }

    // On the target map: guide to closest incomplete target entity
    if (this.mapId === guidance.targetMap && guidance.targetEntityIds.length > 0) {
      let bestPos: THREE.Vector3 | null = null;
      let bestDist = Infinity;
      let bestLabel = guidance.targetHint;
      for (const ent of this.currentMap.entities) {
        if (!guidance.targetEntityIds.includes(ent.id)) continue;
        if (ent.completed && ent.kind !== 'board' && ent.kind !== 'stairs') continue;
        const d = ent.position.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestPos = ent.position;
          bestLabel = ent.name;
        }
      }
      if (bestPos) return { pos: bestPos.clone(), label: bestLabel };
    }

    // On a different map: point to direct portal or hub return portal
    if (this.mapId !== guidance.targetMap) {
      const directPortal = this.currentMap.entities.find(
        (ent) => (ent.kind === 'portal' || ent.kind === 'stairs') && ent.targetMap === guidance.targetMap,
      );
      if (directPortal) {
        return {
          pos: directPortal.position.clone(),
          label: `${MAPS[guidance.targetMap].shortName}へ`,
        };
      }
      const hubPortal = this.currentMap.entities.find(
        (ent) => ent.kind === 'portal' && ent.targetMap === 'courtyard',
      );
      if (hubPortal) {
        return {
          pos: hubPortal.position.clone(),
          label: `中庭経由→${MAPS[guidance.targetMap].shortName}`,
        };
      }
    }
    return null;
  }

  private updateWaypointBeacon() {
    if (!this.waypointTargetPos || this.phase !== 'playing') {
      this.waypointGroup.visible = false;
      return;
    }
    this.waypointGroup.visible = true;
    const t = this.simElapsed;
    this.waypointGroup.position.set(this.waypointTargetPos.x, 0, this.waypointTargetPos.z);
    this.waypointDiamond.position.y = 3.25 + Math.sin(t * 3.2) * 0.25;
    this.waypointDiamond.rotation.y = t * 2.1;
    const pulse = 0.92 + Math.sin(t * 3.8) * 0.12;
    this.waypointRing.scale.setScalar(pulse);
    (this.waypointRing.material as THREE.MeshBasicMaterial).opacity =
      0.38 + Math.sin(t * 3.8) * 0.16;
  }

  private projectStoryBeacon(): StoryBeaconHud | null {
    if (!this.waypointTargetPos || this.phase !== 'playing') return null;
    const distance = Math.hypot(
      this.waypointTargetPos.x - this.playerPos.x,
      this.waypointTargetPos.z - this.playerPos.z,
    );
    const v = new THREE.Vector3(
      this.waypointTargetPos.x,
      2.9,
      this.waypointTargetPos.z,
    );
    v.project(this.camera);
    const behind = v.z > 1;
    const xPct = (behind ? -v.x : v.x) * 50 + 50;
    const yPct = (behind ? 1 : -v.y) * 50 + 50;
    const onScreen = !behind && xPct >= 10 && xPct <= 90 && yPct >= 10 && yPct <= 88;
    const direction: StoryBeaconHud['direction'] =
      xPct < 36 ? 'left' : xPct > 64 ? 'right' : 'center';
    return {
      label: this.waypointTargetLabel,
      distance: Math.round(distance),
      x: Math.max(8, Math.min(92, xPct)),
      y: Math.max(12, Math.min(82, yPct)),
      onScreen,
      direction,
    };
  }

  private buildMinimapDots(): MinimapDot[] {
    const dots: MinimapDot[] = [
      { x: this.playerPos.x, z: this.playerPos.z, kind: 'player' },
    ];
    if (!this.currentMap) return dots;
    for (const ent of this.currentMap.entities) {
      if (ent.kind === 'stairs') {
        dots.push({ x: ent.position.x, z: ent.position.z, kind: 'stairs' });
      } else if (ent.kind === 'chest' && !ent.completed) {
        dots.push({ x: ent.position.x, z: ent.position.z, kind: 'chest' });
      } else if (ent.kind === 'portal') {
        dots.push({ x: ent.position.x, z: ent.position.z, kind: 'portal' });
      } else if (ent.kind === 'npc' || ent.kind === 'faction_altar') {
        dots.push({ x: ent.position.x, z: ent.position.z, kind: 'npc' });
      } else if (ent.spellIds.length > 0 && !ent.completed) {
        dots.push({ x: ent.position.x, z: ent.position.z, kind: 'target' });
      } else if (ent.completed) {
        dots.push({ x: ent.position.x, z: ent.position.z, kind: 'done' });
      }
    }
    for (const e of this.currentMap.enemies) {
      if (e.alive) dots.push({ x: e.position.x, z: e.position.z, kind: 'enemy' });
    }
    if (this.waypointTargetPos) {
      dots.push({ x: this.waypointTargetPos.x, z: this.waypointTargetPos.z, kind: 'guide' });
    }
    return dots;
  }

  private pushHudSnapshot(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 100) return;
    this.lastHudPush = now;

    const ctxSpells = this.getContextualSpellIds();
    if (this.chantStep === 0 && !ctxSpells.includes(this.activeSpellId) && ctxSpells.length > 0) {
      this.activeSpellId = ctxSpells[0];
    }

    let nearestEnemy: EnemyHudInfo | null = null;
    let sanctumBossInfo: EnemyHudInfo | null = null;
    let remainingEnemies = 0;
    if (this.currentMap) {
      let bestDist = Infinity;
      for (const e of this.currentMap.enemies) {
        if (!e.alive) continue;
        remainingEnemies++;
        const d = e.position.distanceTo(this.playerPos);
        const info: EnemyHudInfo = {
          id: e.id,
          name: e.name,
          archetype: e.archetype,
          hp: e.hp,
          maxHp: e.maxHp,
          distance: d,
          telegraphing: e.telegraphActive,
          phase2: Boolean(e.bossPhase2),
        };
        if (e.archetype === 'boss') sanctumBossInfo = info;
        if (d < bestDist) {
          bestDist = d;
          nearestEnemy = info;
        }
      }
    }

    const nearbyEntity = this.phase === 'playing' ? this.findNearestEntity() : null;
    let nearby: NearbyPrompt | null = null;
    if (nearbyEntity) {
      let description = nearbyEntity.description;
      let everydayActionLabel = nearbyEntity.everydayActionLabel;
      if (
        (nearbyEntity.kind === 'stairs' ||
          (nearbyEntity.kind === 'portal' &&
            nearbyEntity.targetMap &&
            !canAdvanceFloor(this.mapId, nearbyEntity.targetMap, remainingEnemies))) &&
        remainingEnemies > 0
      ) {
        description = `この階の魔物が残り${remainingEnemies}体います。すべて倒すと階段が開く`;
        everydayActionLabel = `封印中（残り${remainingEnemies}体）`;
      } else if (
        nearbyEntity.kind === 'shrine' &&
        !canUseShrine(nearbyEntity.id, this.usedShrinesThisRun)
      ) {
        description = 'この挑戦ではすでに使用済みです（再挑戦で復活）';
        everydayActionLabel = '使用済み';
      } else if (nearbyEntity.kind === 'faction_altar' && this.progress.factionId !== null) {
        const currentName = FACTIONS[this.progress.factionId].shortName;
        everydayActionLabel = undefined;
        description =
          nearbyEntity.factionId === this.progress.factionId
            ? `すでに「${currentName}」に誓いを立てています（変更不可）`
            : `すでに「${currentName}」に所属済みのため変更できません`;
      }
      nearby = {
        id: nearbyEntity.id,
        kind: nearbyEntity.kind,
        name: nearbyEntity.name,
        description,
        everydayActionLabel,
        spellIds: nearbyEntity.spellIds,
        completed: nearbyEntity.completed,
        targetMap: nearbyEntity.targetMap,
        factionId: nearbyEntity.factionId,
      };
    }

    const combatActive =
      (this.mapId === 'dungeon' || this.mapId === 'sanctum') && remainingEnemies > 0;
    this.callbacks.onContextSpellsChange?.(ctxSpells);

    const unlockedMaps = MAP_ORDER.filter((id) => isMapUnlocked(id, this.dungeonFloorCleared));
    const ranking = computeAcademyRanking(this.progress.rankPoints, this.progress.factionId);
    const sanctumConquered = this.completedEntityIds.has('sanctum_seal');
    const storyChapter = getCurrentStoryChapter(
      ranking.playerRank,
      this.progress.factionId,
      this.deepestFloor,
      sanctumConquered,
    );
    const storyGuidance = getStoryGuidance({
      factionId: this.progress.factionId,
      completedQuests: this.progress.completedQuests,
      deepestFloor: this.deepestFloor,
      dungeonFloorCleared: this.dungeonFloorCleared,
      sanctumConquered,
      rank: ranking.playerRank,
    });
    const beaconTarget = this.resolveStoryBeaconTarget(storyGuidance, remainingEnemies);
    this.waypointTargetPos = beaconTarget ? beaconTarget.pos : null;
    this.waypointTargetLabel = beaconTarget ? beaconTarget.label : '';
    const storyBeacon = this.projectStoryBeacon();
    const layout = this.currentMap?.dungeonLayout;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      cameraMode: this.cameraMode,
      mapId: this.mapId,
      hp: Math.round(this.hp),
      maxHp: MAX_HP,
      mp: Math.round(this.mp),
      maxMp: MAX_MP,
      hpPotions: this.hpPotions,
      mpPotions: this.mpPotions,
      shieldCharges: this.shieldCharges,
      shieldTimer: Math.max(0, this.shieldTimer),
      justGuardTimer: Math.max(0, this.justGuardTimer),
      regenTimer: Math.max(0, this.regenTimer),
      dodgeCooldown: Math.max(0, this.dodgeCooldown),
      xp: this.progress.xp,
      level: this.progress.level,
      rankPoints: this.progress.rankPoints,
      academyRank: ranking.playerRank,
      totalRankedStudents: ranking.total,
      factionId: this.progress.factionId,
      factionRep: { ...this.progress.factionRep },
      storyChapter,
      storyGuidance,
      storyBeacon,
      storyCleared: sanctumConquered || ranking.playerRank === 1,
      dungeonFloor: this.dungeonFloor,
      deepestFloor: this.deepestFloor,
      dungeonCellMap: layout
        ? { cols: layout.cols, rows: layout.rows, cellSize: layout.cellSize, grid: layout.grid }
        : null,
      chantsCast: this.chantsCast,
      enemiesDefeated: this.enemiesDefeated,
      questsProgress: { ...this.progress.questsProgress },
      completedQuests: [...this.progress.completedQuests],
      unlockedMaps,
      nearby,
      activeSpellId: this.activeSpellId,
      chantStep: this.chantStep,
      chantTotalSteps: SPELLS[this.activeSpellId]?.phrases.length ?? 3,
      castFlashColor: this.castFlashColor,
      castFlashSpellId: this.castFlashSpellId,
      combatActive,
      nearestEnemy,
      sanctumBossInfo,
      remainingEnemies,
      dungeonSealActive: false,
      sanctumSealActive: this.mapId === 'sanctum' && !sanctumConquered,
      sanctumConquered,
      damagePopups: this.damagePopups.map((p) => ({
        id: p.id,
        text: p.text,
        x: p.x,
        y: p.y,
        color: p.color,
        weak: p.weak,
      })),
      spellCooldowns: { ...this.spellCooldowns },
      castBanner: this.castBanner,
      noticeText: this.noticeText,
      playerYaw: this.playerYaw,
      minimapDots: this.buildMinimapDots(),
      runStats: this.runStats,
      muted: this.audio.isMuted(),
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    document.removeEventListener('visibilitychange', this.boundVisibility);
    window.removeEventListener('resize', this.boundResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);

    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
