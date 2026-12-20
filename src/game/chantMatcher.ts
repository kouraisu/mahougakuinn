import type { ChantPhrase, SpellDef, SpellId } from './types';

/**
 * Converts Katakana characters to Hiragana for accent/script-insensitive matching.
 */
export function katakanaToHiragana(input: string): string {
  return input.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );
}

/**
 * Longest-first kanji-to-hiragana reading dictionary covering academy chants
 * and common Japanese speech-recognition kanji variants.
 */
const KANJI_READING_PAIRS: Array<[string, string]> = [
  // Multi-word / full compound phrases first
  ['呼び覚まし', 'よびさまし'],
  ['呼び覚ます', 'よびさます'],
  ['解き放て', 'ときはなて'],
  ['解き放つ', 'ときはなつ'],
  ['払い除け', 'はらいのけ'],
  ['咲き誇れ', 'さきほこれ'],
  ['降り注ぐ', 'ふりそそぐ'],
  ['組み上がり', 'くみあがり'],
  ['守り抜け', 'まもりぬけ'],
  ['澄み渡る', 'すみわたる'],
  ['抱き寄せ', 'だきよせ'],
  ['封じられし', 'ふうじられし'],
  ['眠りし扉', 'ねむりしとびら'],
  ['開かれよ', 'ひらかれよ'],
  ['星明かり', 'ほしあかり'],
  ['星灯り', 'ほしあかり'],
  ['星の灯り', 'ほしのあかり'],
  ['目の前', 'めのまえ'],
  ['我が道', 'わがみち'],
  ['我が杖', 'わがつえ'],
  ['我が身', 'わがみ'],
  ['我が胸', 'わがむね'],
  ['雷の槍', 'いかずちのやり'],
  ['魔力の泉', 'まりょくのいずみ'],
  ['星の泉', 'ほしのいずみ'],
  ['回復して', 'かいふくして'],
  ['解き放て', 'ときはなて'],
  // 2-3 char compounds
  ['星灯', 'ほしあかり'],
  ['星屑', 'ほしくず'],
  ['星光', 'せいこう'],
  ['星々', 'ほしぼし'],
  ['星空', 'ほしぞら'],
  ['夜空', 'よぞら'],
  ['静か', 'しずか'],
  ['大地', 'だいち'],
  ['朝露', 'あさつゆ'],
  ['雨露', 'あまつゆ'],
  ['芽吹', 'めぶき'],
  ['目覚め', 'めざめ'],
  ['書庫', 'しょこ'],
  ['書架', 'しょか'],
  ['叡智', 'えいち'],
  ['穏やか', 'おだやか'],
  ['整列', 'せいれつ'],
  ['片付け', 'かたづけ'],
  ['導け', 'みちびけ'],
  ['誓い', 'ちかい'],
  ['縛りし', 'しばりし'],
  ['封印', 'ふういん'],
  ['解錠', 'かいじょう'],
  ['湧水', 'ゆうすい'],
  ['精霊', 'せいれい'],
  ['清らか', 'きよらか'],
  ['大釜', 'おおがま'],
  ['満たせ', 'みたせ'],
  ['紅蓮', 'ぐれん'],
  ['燃ゆる', 'もゆる'],
  ['火球', 'かきゅう'],
  ['貫け', 'つらぬけ'],
  ['蒼穹', 'そうきゅう'],
  ['蒼き', 'あおき'],
  ['透き通る', 'すきとおる'],
  ['まばゆき', 'まばゆき'],
  ['閃光', 'せんこう'],
  ['治癒', 'ちゆ'],
  ['癒やし', 'いやし'],
  ['癒し', 'いやし'],
  ['痛める', 'いためる'],
  ['包み', 'つつみ'],
  ['届けよ', 'とどけよ'],
  ['回復', 'かいふく'],
  ['優しき', 'やさしき'],
  ['調べ', 'しらべ'],
  ['護壁', 'ごへき'],
  ['結界', 'けっかい'],
  ['絆', 'きずな'],
  ['固く', 'かたく'],
  ['守れ', 'まもれ'],
  ['雷槍', 'らいそう'],
  ['稲妻', 'いなずま'],
  ['疾風', 'しっぷう'],
  ['轟け', 'とどろけ'],
  ['穿て', 'うがて'],
  ['引き裂け', 'ひきさけ'],
  ['白銀', 'はくぎん'],
  ['紫電', 'しでん'],
  ['雷光', 'らいこう'],
  ['魔泉', 'ません'],
  ['魔力', 'まりょく'],
  ['湧き出でよ', 'わきいでよ'],
  ['満ちよ', 'みちよ'],
  ['巡れ', 'めぐれ'],
  ['清き', 'きよき'],
  ['溢れ', 'あふれ'],
  ['宿せ', 'やどせ'],
  ['照らし', 'てらし'],
  ['灯火', 'ともしび'],
  ['灯り', 'あかり'],
  ['明かり', 'あかり'],
  ['点灯', 'てんとう'],
  ['瞬く', 'またたく'],
  ['開門', 'かいもん'],
  ['開け', 'ひらけ'],
  ['始め', 'はじめ'],
  ['迷える', 'まよえる'],
  ['受けて', 'うけて'],
  ['集め', 'あつめ'],
  ['集い', 'つどい'],
  ['撃て', 'うて'],
  ['払え', 'はらえ'],
  ['古き', 'ふるき'],
  ['眠る', 'ねむる'],
  ['渡る', 'わたる'],
  // Single kanji fallbacks
  ['星', 'ほし'],
  ['鐘', 'かね'],
  ['扉', 'とびら'],
  ['道', 'みち'],
  ['闇', 'やみ'],
  ['器', 'うつわ'],
  ['灯', 'あかり'],
  ['緑', 'みどり'],
  ['息', 'いき'],
  ['吹', 'ぶき'],
  ['花', 'はな'],
  ['咲', 'さ'],
  ['風', 'かぜ'],
  ['本', 'ほん'],
  ['時', 'とき'],
  ['鎖', 'くさり'],
  ['門', 'もん'],
  ['泉', 'いずみ'],
  ['波', 'なみ'],
  ['水', 'みず'],
  ['炎', 'ほのお'],
  ['火', 'ひ'],
  ['杖', 'つえ'],
  ['天', 'てん'],
  ['環', 'わ'],
  ['輪', 'わ'],
  ['影', 'かげ'],
  ['光', 'ひかり'],
  ['身', 'み'],
  ['盾', 'たて'],
  ['雷', 'いかずち'],
  ['槍', 'やり'],
  ['雲', 'くも'],
  ['空', 'そら'],
  ['心', 'こころ'],
  ['魂', 'たましい'],
  ['魔', 'ま'],
  ['撃', 'う'],
  ['解', 'と'],
  ['開', 'ひら'],
  ['滴', 'しずく'],
  ['雫', 'しずく'],
  ['先', 'さき'],
];

const KANJI_READING_SORTED = [...KANJI_READING_PAIRS].sort((a, b) => b[0].length - a[0].length);

/**
 * Converts Japanese text (kanji + katakana + mixed) into readable hiragana
 * so both live UI subtitles and chant matching judge strictly in hiragana.
 */
export function toHiraganaReading(input: string): string {
  if (!input) return '';
  let out = input.normalize('NFKC').toLowerCase();
  for (const [src, reading] of KANJI_READING_SORTED) {
    if (out.includes(src)) {
      out = out.split(src).join(reading);
    }
  }
  return katakanaToHiragana(out);
}

/**
 * Balanced Japanese hiragana speech normalization:
 * - Converts kanji & katakana into hiragana reading
 * - Removes punctuation, spaces, prolonged sound marks, and softens small kana slightly
 */
export function normalizeChantText(input: string): string {
  const hira = toHiraganaReading(input);
  const stripped = hira.replace(/[\s\u3000、。・！!？?「」『』（）()〜~ー―\-_,.:;'"`]/g, '');
  return stripped
    .replace(/っ/g, '')
    .replace(/ゃ/g, 'や')
    .replace(/ゅ/g, 'ゆ')
    .replace(/ょ/g, 'よ')
    .replace(/ぁ/g, 'あ')
    .replace(/ぃ/g, 'い')
    .replace(/ぅ/g, 'う')
    .replace(/ぇ/g, 'え')
    .replace(/ぉ/g, 'お');
}

function buildBigrams(str: string): Map<string, number> {
  const map = new Map<string, number>();
  if (str.length < 2) {
    if (str.length === 1) map.set(str, 1);
    return map;
  }
  for (let i = 0; i < str.length - 1; i++) {
    const bg = str.slice(i, i + 2);
    map.set(bg, (map.get(bg) ?? 0) + 1);
  }
  return map;
}

/**
 * Computes Dice bigram similarity between two normalized strings in [0, 1].
 */
export function bigramSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const mapA = buildBigrams(a);
  const mapB = buildBigrams(b);
  let overlap = 0;
  let totalA = 0;
  let totalB = 0;
  for (const count of mapA.values()) totalA += count;
  for (const count of mapB.values()) totalB += count;
  for (const [bg, countA] of mapA.entries()) {
    const countB = mapB.get(bg);
    if (countB) overlap += Math.min(countA, countB);
  }
  return (2 * overlap) / Math.max(1, totalA + totalB);
}

/**
 * Measures how much of a target phrase appears in spoken text.
 * Uses bigram overlap with a modest character-overlap fallback for minor ASR variance.
 */
function containmentScore(spoken: string, target: string): number {
  if (!spoken || !target) return 0;
  if (spoken.includes(target)) return 1;

  const targetBigrams = buildBigrams(target);
  const spokenBigrams = buildBigrams(spoken);
  let bgHit = 0;
  let bgTotal = 0;
  for (const [bg, cnt] of targetBigrams.entries()) {
    bgTotal += cnt;
    bgHit += Math.min(cnt, spokenBigrams.get(bg) ?? 0);
  }
  const bgRatio = bgTotal === 0 ? 0 : bgHit / bgTotal;

  // Modest character-bag fallback so random shared hiragana cannot trigger a phrase
  const spokenChars = new Set(spoken.split(''));
  let charHit = 0;
  for (const ch of target) {
    if (spokenChars.has(ch)) charHit++;
  }
  const charRatio = target.length === 0 ? 0 : charHit / target.length;

  return Math.max(bgRatio, charRatio * 0.35);
}

export interface ChantMatchResult {
  spellId: SpellId | null;
  score: number;
  matchedPhrase: string | null;
  isCastable: boolean;
}

// Balanced thresholds: forgiving to minor ASR quirks without letting single syllables pass
export const CHANT_CAST_THRESHOLD = 0.58;
export const PHRASE_STEP_THRESHOLD = 0.56;

/**
 * Scores spoken Japanese text (converted to hiragana) against a single chant clause/phrase.
 */
export function scorePhraseMatch(rawInput: string, phrase: ChantPhrase): number {
  const spoken = normalizeChantText(rawInput);
  if (!spoken) return 0;

  // Prefer the canonical hiragana reading first, plus normalized keywords
  const candidates = [phrase.reading, phrase.text, ...phrase.keywords];
  let best = 0;

  for (const cand of candidates) {
    const isKeyword = cand !== phrase.text && cand !== phrase.reading;
    const norm = normalizeChantText(cand);
    const minLen = isKeyword ? 3 : 2;
    if (!norm || norm.length < minLen) continue;

    if (spoken.includes(norm)) {
      return 1;
    }

    // Require a meaningful portion of the phrase when spoken is shorter than the target
    if (norm.includes(spoken) && spoken.length >= 4 && spoken.length / norm.length >= 0.62) {
      best = Math.max(best, Math.max(0.68, spoken.length / norm.length));
      continue;
    }

    const dice = bigramSimilarity(spoken, norm);
    const contain = containmentScore(spoken, norm);
    const score = isKeyword
      ? Math.max(dice, norm.length >= 3 ? contain * 0.85 : dice)
      : Math.max(dice * 1.05, contain * 0.96);
    if (score > best) best = score;
  }

  return Math.min(1, best);
}

export interface ProgressiveChantEval {
  nextStep: number;
  advancedCount: number;
  completed: boolean;
  stepScore: number;
}

/**
 * Evaluates spoken input against the active spell's sequential phrases.
 * Rewards accurate clause-by-clause chanting while still allowing a clear full chant.
 */
export function evaluateProgressiveChant(
  rawInput: string,
  spell: SpellDef,
  currentStep: number,
  threshold = PHRASE_STEP_THRESHOLD,
): ProgressiveChantEval {
  const total = spell.phrases.length;
  if (total === 0) {
    const s = scoreSpellMatch(rawInput, spell);
    return {
      nextStep: s >= CHANT_CAST_THRESHOLD ? 1 : 0,
      advancedCount: s >= CHANT_CAST_THRESHOLD ? 1 : 0,
      completed: s >= CHANT_CAST_THRESHOLD,
      stepScore: s,
    };
  }

  if (currentStep >= total) {
    return { nextStep: total, advancedCount: 0, completed: true, stepScore: 1 };
  }

  // Full-spell shortcut requires high confidence (clear full chant or exact spell name)
  if (scoreSpellMatch(rawInput, spell) >= 0.9 && normalizeChantText(rawInput).length >= 3) {
    return {
      nextStep: total,
      advancedCount: total - currentStep,
      completed: true,
      stepScore: 1,
    };
  }

  let step = currentStep;
  let advanced = 0;
  let bestScore = 0;

  while (step < total) {
    const score = scorePhraseMatch(rawInput, spell.phrases[step]);
    const required = step === currentStep ? threshold : Math.max(0.88, threshold);
    if (step === currentStep) bestScore = score;
    if (score >= required) {
      step++;
      advanced++;
      bestScore = Math.max(bestScore, score);
    } else {
      break;
    }
  }

  return {
    nextStep: step,
    advancedCount: advanced,
    completed: step >= total,
    stepScore: bestScore,
  };
}

/**
 * Scores a raw voice input against a full spell definition (for spell switching & full chants).
 */
export function scoreSpellMatch(rawInput: string, spell: SpellDef): number {
  const spoken = normalizeChantText(rawInput);
  if (!spoken) return 0;

  const candidates = [spell.chant, spell.reading, spell.name, ...spell.keywords];
  let best = 0;

  for (const phrase of candidates) {
    const isKeyword = phrase !== spell.chant && phrase !== spell.reading;
    const norm = normalizeChantText(phrase);
    const minLen = isKeyword ? 3 : 2;
    if (!norm || norm.length < minLen) continue;

    if (spoken.includes(norm)) {
      return 1;
    }
    if (norm.includes(spoken) && spoken.length >= 4 && spoken.length / norm.length >= 0.62) {
      best = Math.max(best, Math.max(0.68, spoken.length / norm.length));
      continue;
    }

    const dice = bigramSimilarity(spoken, norm);
    const contain = containmentScore(spoken, norm);
    const score = isKeyword
      ? Math.max(dice, norm.length >= 3 ? contain * 0.85 : dice)
      : Math.max(dice * 1.05, contain * 0.96);
    if (score > best) best = score;
  }

  return Math.min(1, best);
}

/**
 * Finds the best matching spell among candidate spells for the current context.
 */
export function matchChantAgainstSpells(
  rawInput: string,
  candidates: SpellDef[],
  threshold = CHANT_CAST_THRESHOLD,
): ChantMatchResult {
  if (!rawInput.trim() || candidates.length === 0) {
    return { spellId: null, score: 0, matchedPhrase: null, isCastable: false };
  }

  let bestSpell: SpellDef | null = null;
  let bestScore = 0;

  for (const spell of candidates) {
    const score = scoreSpellMatch(rawInput, spell);
    if (score > bestScore) {
      bestScore = score;
      bestSpell = spell;
    }
  }

  return {
    spellId: bestSpell && bestScore >= threshold ? bestSpell.id : null,
    score: bestScore,
    matchedPhrase: bestSpell ? bestSpell.chant : null,
    isCastable: Boolean(bestSpell && bestScore >= threshold),
  };
}
