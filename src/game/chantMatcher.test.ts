import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bigramSimilarity,
  evaluateProgressiveChant,
  katakanaToHiragana,
  matchChantAgainstSpells,
  normalizeChantText,
  scorePhraseMatch,
  scoreSpellMatch,
  toHiraganaReading,
} from './chantMatcher';
import { COMBAT_SPELL_IDS, SPELLS } from './worldState';

test('katakanaToHiragana converts standard katakana accurately', () => {
  assert.equal(katakanaToHiragana('ルミナ・イグニス'), 'るみな・いぐにす');
  assert.equal(katakanaToHiragana('星灯の扉'), '星灯の扉');
});

test('toHiraganaReading converts kanji and katakana into pure hiragana readings', () => {
  assert.equal(toHiraganaReading('星灯の鐘よ'), 'ほしあかりのかねよ');
  assert.equal(toHiraganaReading('白銀の雲を引き裂け'), 'はくぎんのくもをひきさけ');
  assert.equal(toHiraganaReading('イグニス'), 'いぐにす');
  assert.equal(toHiraganaReading('夜空に瞬く星屑よ'), 'よぞらにまたたくほしくずよ');
});

test('normalizeChantText converts kanji/katakana to hiragana, strips punctuation and relaxes small kana', () => {
  assert.equal(normalizeChantText('星よ、灯りを宿せ！'), 'ほしよあかりをやどせ');
  assert.equal(normalizeChantText('  ルミナ・灯火!  '), 'るみなともしび');
  assert.equal(normalizeChantText('ちょーっ'), 'ちよ');
});

test('bigramSimilarity returns 1 for identical and 0 for disjoint strings', () => {
  assert.equal(bigramSimilarity('ほしよあかりを', 'ほしよあかりを'), 1);
  assert.equal(bigramSimilarity('abc', 'xyz'), 0);
  assert.ok(bigramSimilarity('ほしよあかりをやどせ', 'ほしよあかりを') > 0.7);
});

test('scorePhraseMatch requires meaningful phrase spoken and rejects tiny single-kanji hits', () => {
  const firstClause = SPELLS.gate_open.phrases[0];
  assert.ok(scorePhraseMatch('ほしあかりのかねよ', firstClause) >= 0.9);
  assert.ok(scorePhraseMatch('星明かりの鐘よ', firstClause) >= 0.9);
  // Single kanji or vague fragment should NOT easily pass
  assert.ok(scorePhraseMatch('星', firstClause) < 0.56);
  assert.ok(scorePhraseMatch('のよ', firstClause) < 0.56);
});

test('evaluateProgressiveChant advances step-by-step and completes multi-clause chant', () => {
  const spell = SPELLS.lumina;
  const s1 = evaluateProgressiveChant('夜空の星屑', spell, 0);
  assert.equal(s1.nextStep, 1);
  assert.equal(s1.completed, false);

  const s2 = evaluateProgressiveChant('静かな闇を照らし', spell, s1.nextStep);
  assert.equal(s2.nextStep, 2);
  assert.equal(s2.completed, false);

  const s3 = evaluateProgressiveChant('この器にあかりをやどせ', spell, s2.nextStep);
  assert.equal(s3.nextStep, 3);
  assert.equal(s3.completed, true);
});

test('evaluateProgressiveChant supports single-breath full chant shortcut', () => {
  const s = evaluateProgressiveChant('ルミナ', SPELLS.lumina, 0);
  assert.equal(s.completed, true);
  assert.equal(s.nextStep, SPELLS.lumina.phrases.length);
});

test('matchChantAgainstSpells picks the correct combat spell from voice input', () => {
  const combatSpells = COMBAT_SPELL_IDS.map((id) => SPELLS[id]);

  const fire = matchChantAgainstSpells('イグニス', combatSpells);
  assert.equal(fire.isCastable, true);
  assert.equal(fire.spellId, 'ignis');

  const lightning = matchChantAgainstSpells('フルグル', combatSpells);
  assert.equal(lightning.isCastable, true);
  assert.equal(lightning.spellId, 'tempest');

  const mana = matchChantAgainstSpells('アストラ', combatSpells);
  assert.equal(mana.isCastable, true);
  assert.equal(mana.spellId, 'mana_surge');

  const heal = matchChantAgainstSpells('いやしの光', combatSpells);
  assert.equal(heal.isCastable, true);
  assert.equal(heal.spellId, 'heal');

  const shield = matchChantAgainstSpells('バリア', combatSpells);
  assert.equal(shield.isCastable, true);
  assert.equal(shield.spellId, 'shield');

  const miss = matchChantAgainstSpells('おはよう', combatSpells);
  assert.equal(miss.isCastable, false);
  assert.equal(miss.spellId, null);
});

test('scoreSpellMatch accepts full Japanese chant, reading, and short keywords', () => {
  assert.equal(scoreSpellMatch(SPELLS.gate_open.chant, SPELLS.gate_open), 1);
  assert.equal(scoreSpellMatch(SPELLS.gate_open.reading, SPELLS.gate_open), 1);
  assert.equal(scoreSpellMatch('ルミナ', SPELLS.lumina), 1);
  // Individual opening phrases (kanji or kana) advance strictly 0 -> 1 rather than skipping directly to cast
  const gateStep1 = evaluateProgressiveChant('星灯の鐘よ', SPELLS.gate_open, 0);
  assert.equal(gateStep1.nextStep, 1);
  assert.equal(gateStep1.completed, false);

  const gateStep1Kana = evaluateProgressiveChant('ほしあかりのかねよ', SPELLS.gate_open, 0);
  assert.equal(gateStep1Kana.nextStep, 1);
  assert.equal(gateStep1Kana.completed, false);

  const ignisStep1 = evaluateProgressiveChant('紅蓮のほのお', SPELLS.ignis, 0);
  assert.equal(ignisStep1.nextStep, 1);
  assert.equal(ignisStep1.completed, false);
});
