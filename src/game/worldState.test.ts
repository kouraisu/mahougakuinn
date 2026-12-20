import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceQuest,
  canAffordSpell,
  canAdvanceFloor,
  canJoinFaction,
  canUseShrine,
  checkDungeonOutcome,
  computeAcademyRanking,
  computeHealAmount,
  computeIncomingDamage,
  computeManaSurgeAmount,
  computeSpellDamage,
  createInitialProgress,
  getCurrentStoryChapter,
  getEnemyWeaknessMultiplier,
  getFactionCooldownMultiplier,
  getFactionDamageMultiplier,
  getFactionHealMultiplier,
  getFactionManaMultiplier,
  getStoryGuidance,
  isMapUnlocked,
  parseSave,
  serializeSave,
} from './worldState';

test('advanceQuest increments progress, completes at target, and grants XP/level', () => {
  let state = createInitialProgress();
  const step1 = advanceQuest(state, 'q_courtyard_lanterns', 1);
  assert.equal(step1.justCompleted, false);
  assert.equal(step1.next.questsProgress.q_courtyard_lanterns, 1);

  const step2 = advanceQuest(step1.next, 'q_courtyard_lanterns', 1);
  assert.equal(step2.justCompleted, false);

  const step3 = advanceQuest(step2.next, 'q_courtyard_lanterns', 1);
  assert.equal(step3.justCompleted, true);
  assert.equal(step3.next.questsProgress.q_courtyard_lanterns, 3);
  assert.ok(step3.next.completedQuests.includes('q_courtyard_lanterns'));
  assert.ok(step3.next.level >= 2);
});

test('computeIncomingDamage supports normal shield charges and just guard parry', () => {
  const blocked = computeIncomingDamage(25, 3, 5, 0);
  assert.equal(blocked.blocked, true);
  assert.equal(blocked.justGuard, false);
  assert.equal(blocked.hpDamage, 0);
  assert.equal(blocked.nextShieldCharges, 2);

  const parry = computeIncomingDamage(20, 3, 12, 1.0);
  assert.equal(parry.blocked, true);
  assert.equal(parry.justGuard, true);
  assert.equal(parry.hpDamage, 0);
  assert.equal(parry.nextShieldCharges, 3);
  assert.ok(parry.reflectedDamage >= 25);
  assert.equal(parry.mpBonus, 20);

  const expired = computeIncomingDamage(25, 2, 0, 0);
  assert.equal(expired.blocked, false);
  assert.equal(expired.hpDamage, 25);
});

test('spell damage, healing, mana surge, and MP affordability scale accurately', () => {
  assert.ok(computeSpellDamage('ignis', 3) > computeSpellDamage('ignis', 1));
  assert.ok(computeSpellDamage('tempest', 2) > computeSpellDamage('tempest', 1));
  assert.ok(computeHealAmount(2) > computeHealAmount(1));
  assert.ok(computeManaSurgeAmount(2) > computeManaSurgeAmount(1));
  assert.equal(canAffordSpell(5, 'ignis'), false);
  assert.equal(canAffordSpell(20, 'ignis'), true);
  assert.equal(canAffordSpell(0, 'mana_surge'), true);
  assert.equal(canAffordSpell(0, 'gate_open'), true);
});

test('checkDungeonOutcome detects victory, defeat, and ongoing states', () => {
  assert.equal(checkDungeonOutcome(100, false), 'playing');
  assert.equal(checkDungeonOutcome(0, false), 'defeat');
  assert.equal(checkDungeonOutcome(40, true), 'victory');
});

test('save serialization round-trips safely and rejects corrupt JSON', () => {
  const raw = serializeSave({
    completedQuests: ['q_courtyard_lanterns'],
    questsProgress: { q_courtyard_lanterns: 3 },
    level: 2,
    xp: 64,
    rankPoints: 180,
    factionId: 'dawn',
    factionRep: { dawn: 30, verdant: 0, astral: 0 },
    talkedLeaders: ['shion'],
    hpPotions: 2,
    mpPotions: 1,
    deepestFloor: 2,
    bestTimeSec: 88,
    cameraMode: 'first',
  });
  const parsed = parseSave(raw);
  assert.equal(parsed?.level, 2);
  assert.equal(parsed?.rankPoints, 180);
  assert.equal(parsed?.factionId, 'dawn');
  assert.equal(parsed?.deepestFloor, 2);
  assert.equal(parsed?.cameraMode, 'first');
  assert.equal(parseSave('{broken'), null);
  assert.equal(parseSave(null), null);
});

test('floor progression requires clearing all Floor-1 enemies and shrines are once per challenge', () => {
  assert.equal(canAdvanceFloor('dungeon', 'sanctum', 3), false);
  assert.equal(canAdvanceFloor('dungeon', 'sanctum', 1), false);
  assert.equal(canAdvanceFloor('dungeon', 'sanctum', 0), true);
  assert.equal(canAdvanceFloor('sanctum', 'dungeon', 2), true);
  assert.equal(canAdvanceFloor('dungeon', 'courtyard', 4), true);

  assert.equal(isMapUnlocked('sanctum', false), false);
  assert.equal(isMapUnlocked('sanctum', true), true);
  assert.equal(isMapUnlocked('dungeon', false), true);
  assert.equal(isMapUnlocked('courtyard', false), true);

  const used = new Set<string>();
  assert.equal(canUseShrine('sanctum_shrine', used), true);
  used.add('sanctum_shrine');
  assert.equal(canUseShrine('sanctum_shrine', used), false);
  used.clear();
  assert.equal(canUseShrine('sanctum_shrine', used), true);
});

test('academy ranking places player accurately from 12th up to 1st and story advances', () => {
  const start = computeAcademyRanking(0, null);
  assert.equal(start.total, 12);
  assert.equal(start.playerRank, 12);

  const mid = computeAcademyRanking(550, 'verdant');
  assert.ok(mid.playerRank < 12 && mid.playerRank > 1);

  const top = computeAcademyRanking(1300, 'dawn');
  assert.equal(top.playerRank, 1);

  assert.equal(getCurrentStoryChapter(12, null, 1, false).id, 1);
  assert.equal(getCurrentStoryChapter(10, 'dawn', 1, false).id, 2);
  assert.equal(getCurrentStoryChapter(5, 'astral', 2, false).id, 3);
  assert.equal(getCurrentStoryChapter(4, 'astral', 4, false).id, 4);
  assert.equal(getCurrentStoryChapter(1, 'dawn', 5, true).id, 5);
});

test('faction multipliers and enemy elemental weaknesses behave properly', () => {
  assert.equal(getFactionDamageMultiplier('dawn'), 1.15);
  assert.equal(getFactionDamageMultiplier('verdant'), 1.0);
  assert.equal(getFactionHealMultiplier('verdant'), 1.25);
  assert.equal(getFactionManaMultiplier('astral'), 1.2);
  assert.equal(getFactionCooldownMultiplier('astral'), 0.85);

  assert.equal(getEnemyWeaknessMultiplier('ignis', 'slime').isWeak, true);
  assert.equal(getEnemyWeaknessMultiplier('radiance', 'wisp').isWeak, true);
  assert.equal(getEnemyWeaknessMultiplier('tempest', 'golem').isWeak, true);
  assert.equal(getEnemyWeaknessMultiplier('ignis', 'golem').isWeak, false);
});

test('canJoinFaction locks once chosen and getStoryGuidance advances cleanly through maps', () => {
  assert.equal(canJoinFaction(null), true);
  assert.equal(canJoinFaction('dawn'), false);
  assert.equal(canJoinFaction('verdant'), false);
  assert.equal(canJoinFaction('astral'), false);

  const g0 = getStoryGuidance({
    factionId: null,
    completedQuests: [],
    deepestFloor: 1,
    dungeonFloorCleared: false,
    sanctumConquered: false,
    rank: 12,
  });
  assert.equal(g0.stepIndex, 0);

  const g1 = getStoryGuidance({
    factionId: 'astral',
    completedQuests: [],
    deepestFloor: 1,
    dungeonFloorCleared: false,
    sanctumConquered: false,
    rank: 12,
  });
  assert.equal(g1.targetMap, 'courtyard');
  assert.ok(g1.targetEntityIds.includes('lantern_1'));

  const gHall = getStoryGuidance({
    factionId: 'astral',
    completedQuests: ['q_courtyard_lanterns', 'q_courtyard_herbs'],
    deepestFloor: 1,
    dungeonFloorCleared: false,
    sanctumConquered: false,
    rank: 10,
  });
  assert.equal(gHall.targetMap, 'hall');

  const gDungeon = getStoryGuidance({
    factionId: 'dawn',
    completedQuests: [
      'q_courtyard_lanterns',
      'q_courtyard_herbs',
      'q_hall_banner',
      'q_training_dummies',
      'q_library_books',
      'q_craft_potion',
    ],
    deepestFloor: 2,
    dungeonFloorCleared: false,
    sanctumConquered: false,
    rank: 6,
  });
  assert.equal(gDungeon.targetMap, 'dungeon');

  const gSanctum = getStoryGuidance({
    factionId: 'verdant',
    completedQuests: [
      'q_courtyard_lanterns',
      'q_courtyard_herbs',
      'q_hall_banner',
      'q_training_dummies',
      'q_library_books',
      'q_craft_potion',
    ],
    deepestFloor: 4,
    dungeonFloorCleared: true,
    sanctumConquered: false,
    rank: 4,
  });
  assert.equal(gSanctum.targetMap, 'sanctum');

  const gDone = getStoryGuidance({
    factionId: 'dawn',
    completedQuests: [
      'q_courtyard_lanterns',
      'q_courtyard_herbs',
      'q_hall_banner',
      'q_training_dummies',
      'q_library_books',
      'q_craft_potion',
    ],
    deepestFloor: 4,
    dungeonFloorCleared: true,
    sanctumConquered: true,
    rank: 1,
  });
  assert.equal(gDone.stepIndex, 10);
});

