import type {
  FactionDef,
  FactionId,
  MapDef,
  MapId,
  QuestDef,
  RankingEntry,
  RankingRival,
  SpellDef,
  SpellId,
  StoryChapterDef,
  StoryGuidance,
} from './types';

export const SPELLS: Record<SpellId, SpellDef> = {
  gate_open: {
    id: 'gate_open',
    name: '開門の詠唱',
    subtitle: '学院の星灯門を開く',
    element: 'star',
    mpCost: 0,
    chant: '星灯の鐘よ、眠りし扉を呼び覚まし、我が道を開かれよ！',
    reading: 'ほしあかりのかねよ、ねむりしとびらをよびさまし、わがみちをひらかれよ',
    phrases: [
      { text: '星灯の鐘よ', reading: 'ほしあかりのかねよ', keywords: ['星灯', 'ほしあかり', 'かねよ', '鐘', '星'] },
      { text: '眠りし扉を呼び覚まし', reading: 'ねむりしとびらをよびさまし', keywords: ['ねむりし', 'とびら', '扉', 'よびさまし', '目覚め'] },
      { text: '我が道を開かれよ！', reading: 'わがみちをひらかれよ', keywords: ['ひらかれよ', 'ひらけ', '開け', 'みち', '道', 'スタート', 'はじめ'] },
    ],
    keywords: ['ひらかれよ', 'ひらけ', '開け', 'スタート', 'はじめ', '始める', 'かいもん'],
    color: '#D8A944',
    emissiveHex: 0xffd27a,
    contexts: ['title'],
    cooldownSec: 0,
  },
  lumina: {
    id: 'lumina',
    name: 'ルミナ・灯火',
    subtitle: '燭台や蒸留器に星灯を宿す',
    element: 'light',
    mpCost: 8,
    chant: '夜空に瞬く星屑よ、静かなる闇を照らし、この器に灯りを宿せ！',
    reading: 'よぞらにまたたくほしくずよ、しずかなるやみをてらし、このうつわにあかりをやどせ',
    phrases: [
      { text: '夜空に瞬く星屑よ', reading: 'よぞらにまたたくほしくずよ', keywords: ['よぞら', '夜空', 'またたく', 'ほしくず', '星', '星屑'] },
      { text: '静かなる闇を照らし', reading: 'しずかなるやみをてらし', keywords: ['しずか', 'やみ', '闇', 'てらし', '照らし'] },
      { text: 'この器に灯りを宿せ！', reading: 'このうつわにあかりをやどせ', keywords: ['うつわ', '器', 'あかり', '灯り', 'やどせ', 'ともしび', '灯火'] },
    ],
    keywords: ['ルミナ', '灯火', 'ともしび', 'あかり', '灯り', '点灯'],
    color: '#F2C14E',
    emissiveHex: 0xffd46a,
    contexts: ['lantern', 'alembic'],
    cooldownSec: 0.6,
  },
  flora: {
    id: 'flora',
    name: 'フロラ・芽吹',
    subtitle: '月花や星草を瑞々しく咲かせる',
    element: 'flora',
    mpCost: 10,
    chant: '大地に眠る緑の息吹よ、朝露を受けて目覚め、蒼き花よ咲き誇れ！',
    reading: 'だいちにねむるみどりのいぶきよ、あさつゆをうけてめざめ、あおきはなよさきほこれ',
    phrases: [
      { text: '大地に眠る緑の息吹よ', reading: 'だいちにねむるみどりのいぶきよ', keywords: ['だいち', '大地', 'みどり', '緑', 'いぶき', '息吹'] },
      { text: '朝露を受けて目覚め', reading: 'あさつゆをうけてめざめ', keywords: ['あさつゆ', '朝露', 'うけて', 'めざめ', '目覚め'] },
      { text: '蒼き花よ、咲き誇れ！', reading: 'あおきはなよさきほこれ', keywords: ['はな', '花', 'さきほこれ', '咲き誇れ', 'さけ', '咲け'] },
    ],
    keywords: ['フロラ', '芽吹', 'めぶき', 'さきほこれ', '咲け', '花'],
    color: '#4F9E68',
    emissiveHex: 0x62c782,
    contexts: ['herb'],
    cooldownSec: 0.7,
  },
  levi: {
    id: 'levi',
    name: 'レヴィ・整列',
    subtitle: '浮遊する魔導書を書架へ戻す',
    element: 'wind',
    mpCost: 9,
    chant: '書庫を渡る穏やかな風よ、迷える叡智を抱き寄せ、あるべき書架へと導け！',
    reading: 'しょこをわたるおだやかなかぜよ、まよえるえいちをだきよせ、あるべきしょかへとみちびけ',
    phrases: [
      { text: '書庫を渡る穏やかな風よ', reading: 'しょこをわたるおだやかなかぜよ', keywords: ['しょこ', '書庫', 'おだやか', 'かぜ', '風'] },
      { text: '迷える叡智を抱き寄せ', reading: 'まよえるえいちをだきよせ', keywords: ['まよえる', 'えいち', '叡智', 'だきよせ', '本'] },
      { text: 'あるべき書架へと導け！', reading: 'あるべきしょかへとみちびけ', keywords: ['しょか', '書架', 'みちびけ', '導け', 'もどせ', '整列'] },
    ],
    keywords: ['レヴィ', '整列', 'せいれつ', '書架', '片付け', 'もどせ'],
    color: '#5C98B8',
    emissiveHex: 0x76b8dc,
    contexts: ['book'],
    cooldownSec: 0.6,
  },
  unlock: {
    id: 'unlock',
    name: 'クラウ・解錠',
    subtitle: '封印のルーン扉を解き放つ',
    element: 'key',
    mpCost: 14,
    chant: '古き誓いのルーンよ、時を縛りし鎖を解き、封じられし門を解き放て！',
    reading: 'ふるきちかいのるーんよ、ときをしばりしくさりをとき、ふうじられしもんをときはなて',
    phrases: [
      { text: '古き誓いのルーンよ', reading: 'ふるきちかいのるーんよ', keywords: ['ふるき', 'ちかい', 'るーん', 'ルーン', '誓い'] },
      { text: '時を縛りし鎖を解き', reading: 'ときをしばりしくさりをとき', keywords: ['とき', 'しばり', 'くさり', '鎖', 'とき'] },
      { text: '封じられし門を解き放て！', reading: 'ふうじられしもんをときはなて', keywords: ['ふうじ', 'もん', '門', 'ときはなて', 'とけよ', '開け'] },
    ],
    keywords: ['クラウ', '解錠', 'かいじょう', 'ときはなて', '開け', '封印'],
    color: '#B8894B',
    emissiveHex: 0xe2b36a,
    contexts: ['sealed_door', 'crystal_seal'],
    cooldownSec: 0.8,
  },
  aqua: {
    id: 'aqua',
    name: 'アクア・湧水',
    subtitle: '清らかな泉水を大釜へ満たす',
    element: 'water',
    mpCost: 10,
    chant: '澄み渡る泉の精霊よ、清らかなる波を集め、この大釜に水を満たせ！',
    reading: 'すみわたるいずみのせいれいよ、きよらかなるなみをあつめ、このおおがまにみずをみたせ',
    phrases: [
      { text: '澄み渡る泉の精霊よ', reading: 'すみわたるいずみのせいれいよ', keywords: ['すみわたる', 'いずみ', '泉', 'せいれい', '精霊'] },
      { text: '清らかなる波を集め', reading: 'きよらかなるなみをあつめ', keywords: ['きよらか', 'なみ', '波', 'あつめ', '清らか'] },
      { text: 'この大釜に水を満たせ！', reading: 'このおおがまにみずをみたせ', keywords: ['おおがま', '大釜', 'みず', '水', 'みたせ', '満たせ'] },
    ],
    keywords: ['アクア', '湧水', 'ゆうすい', 'みず', '満たせ', '水'],
    color: '#3F8EA8',
    emissiveHex: 0x5cc3e0,
    contexts: ['cauldron'],
    cooldownSec: 0.7,
  },
  ignis: {
    id: 'ignis',
    name: 'イグニス・火球',
    subtitle: '魔力の火球を放ち敵を撃退する',
    element: 'fire',
    mpCost: 10,
    chant: '紅蓮に燃ゆる炎よ、我が杖の先に集い、目の前の闇を貫け！',
    reading: 'ぐれんにもゆるほのおよ、わがつえのさきにつどい、めのまえのやみをつらぬけ',
    phrases: [
      { text: '紅蓮に燃ゆる炎よ', reading: 'ぐれんにもゆるほのおよ', keywords: ['ぐれん', '紅蓮', 'もゆる', 'ほのお', '炎', '火'] },
      { text: '我が杖の先に集い', reading: 'わがつえのさきにつどい', keywords: ['つえ', '杖', 'さき', 'つどい', '集い'] },
      { text: '目の前の闇を貫け！', reading: 'めのまえのやみをつらぬけ', keywords: ['めのまえ', 'やみ', '闇', 'つらぬけ', 'とべ', '撃て'] },
    ],
    keywords: ['イグニス', '火球', 'かきゅう', 'ファイヤー', 'つらぬけ'],
    color: '#D45D3A',
    emissiveHex: 0xff7b4d,
    contexts: ['combat'],
    isCombat: true,
    cooldownSec: 0.55,
  },
  tempest: {
    id: 'tempest',
    name: 'フルグル・雷槍',
    subtitle: '敵を連鎖貫通し詠唱を中断する雷槍',
    element: 'lightning',
    mpCost: 14,
    chant: '白銀の雲を引き裂け、轟く稲妻の槍よ、闇の群れを一閃で穿て！',
    reading: 'はくぎんのくもをひきさけ、とどろくいなずまのやりよ、やみのむれをいっせんでうがて',
    phrases: [
      { text: '白銀の雲を引き裂け', reading: 'はくぎんのくもをひきさけ', keywords: ['はくぎん', 'くも', 'ひきさけ'] },
      { text: '轟く稲妻の槍よ', reading: 'とどろくいなずまのやりよ', keywords: ['とどろく', 'いなずま', 'やり', 'いかずち'] },
      { text: '闇の群れを一閃で穿て！', reading: 'やみのむれをいっせんでうがて', keywords: ['いっせん', 'うがて', 'やみ'] },
    ],
    keywords: ['フルグル', '雷槍', 'らいそう', 'サンダー', 'らいこう'],
    color: '#56C8E8',
    emissiveHex: 0x74e5ff,
    contexts: ['combat'],
    isCombat: true,
    cooldownSec: 1.35,
  },
  radiance: {
    id: 'radiance',
    name: 'ルミナ・閃光',
    subtitle: '周囲を怯ませ敵弾を消す光の波',
    element: 'light',
    mpCost: 18,
    chant: '天より降り注ぐ星光よ、まばゆき環となりて、すべての影を払い除け！',
    reading: 'てんよりふりそそぐせいこうよ、まばゆきわとなりて、すべてのかげをはらいのけ',
    phrases: [
      { text: '天より降り注ぐ星光よ', reading: 'てんよりふりそそぐせいこうよ', keywords: ['てんより', 'ふりそそぐ', 'せいこう', '星光', '光'] },
      { text: 'まばゆき環となりて', reading: 'まばゆきわとなりて', keywords: ['まばゆき', 'わとなり', '輪', '環'] },
      { text: 'すべての影を払い除け！', reading: 'すべてのかげをはらいのけ', keywords: ['すべて', 'かげ', '影', 'はらい', '払え'] },
    ],
    keywords: ['閃光', 'せんこう', 'はらいのけ', 'フラッシュ', 'せいこう'],
    color: '#F2C14E',
    emissiveHex: 0xffe484,
    contexts: ['combat'],
    isCombat: true,
    cooldownSec: 1.85,
  },
  heal: {
    id: 'heal',
    name: 'アクア・治癒',
    subtitle: '即時回復と6秒間の継続治癒を付与',
    element: 'water',
    mpCost: 16,
    chant: '優しき雨露の調べよ、痛める身をそっと包み、癒やしの光を届けよ！',
    reading: 'やさしきあまつゆのしらべよ、いためるみをそっとつつみ、いやしのひかりをとどけよ',
    phrases: [
      { text: '優しき雨露の調べよ', reading: 'やさしきあまつゆのしらべよ', keywords: ['やさしき', 'あまつゆ', '雨露', 'しらべ'] },
      { text: '痛める身をそっと包み', reading: 'いためるみをそっとつつみ', keywords: ['いためる', 'そっと', 'つつみ', '包み'] },
      { text: '癒やしの光を届けよ！', reading: 'いやしのひかりをとどけよ', keywords: ['いやし', '癒やし', 'ひかり', 'とどけよ', '回復'] },
    ],
    keywords: ['治癒', 'ちゆ', 'ヒール', 'いやし', '回復', 'かいふく', 'しずく'],
    color: '#4CA892',
    emissiveHex: 0x70dfc4,
    contexts: ['combat'],
    isCombat: true,
    cooldownSec: 2.2,
  },
  shield: {
    id: 'shield',
    name: 'シールド・護壁',
    subtitle: '3回防御＋開始1.5秒は反射ジャストガード',
    element: 'ward',
    mpCost: 14,
    chant: '透き通る蒼穹の盾よ、星々の絆で組み上がり、我が身を固く守り抜け！',
    reading: 'すきとおるそうきゅうのたてよ、ほしぼしのきずなでくみあがり、わがみをかたくまもりぬけ',
    phrases: [
      { text: '透き通る蒼穹の盾よ', reading: 'すきとおるそうきゅうのたてよ', keywords: ['すきとおる', 'そうきゅう', 'たて', '盾'] },
      { text: '星々の絆で組み上がり', reading: 'ほしぼしのきずなでくみあがり', keywords: ['ほしぼし', 'きずな', 'くみあがり', '星'] },
      { text: '我が身を固く守り抜け！', reading: 'わがみをかたくまもりぬけ', keywords: ['わがみ', 'かたく', 'まもりぬけ', '守れ', 'バリア'] },
    ],
    keywords: ['シールド', '護壁', 'ごへき', 'まもれ', 'バリア', 'けっかい', '結界'],
    color: '#5D7EC4',
    emissiveHex: 0x7ca2f2,
    contexts: ['combat'],
    isCombat: true,
    cooldownSec: 2.6,
  },
  mana_surge: {
    id: 'mana_surge',
    name: 'アストラ・魔泉',
    subtitle: '消費MP0で魔力を+45回復する星泉',
    element: 'star',
    mpCost: 0,
    chant: '夜空より湧き出でよ、清き星々の魔力よ、我が胸の泉に満ちよ！',
    reading: 'よぞらよりわきいでよ、きよきほしぼしのまりょくよ、わがむねのいずみにみちよ',
    phrases: [
      { text: '夜空より湧き出でよ', reading: 'よぞらよりわきいでよ', keywords: ['よぞら', 'わきいでよ'] },
      { text: '清き星々の魔力よ', reading: 'きよきほしぼしのまりょくよ', keywords: ['きよき', 'まりょく', 'ほしぼし'] },
      { text: '我が胸の泉に満ちよ！', reading: 'わがむねのいずみにみちよ', keywords: ['むね', 'いずみ', 'みちよ'] },
    ],
    keywords: ['アストラ', '魔泉', 'ません', 'まりょくかいふく', 'マナ'],
    color: '#A78BFA',
    emissiveHex: 0xbda4ff,
    contexts: ['combat'],
    isCombat: true,
    cooldownSec: 3.4,
  },
};

export const COMBAT_SPELL_IDS: SpellId[] = [
  'ignis',
  'tempest',
  'radiance',
  'shield',
  'heal',
  'mana_surge',
];

export const MAX_DUNGEON_FLOOR = 4;

export const FACTIONS: Record<FactionId, FactionDef> = {
  dawn: {
    id: 'dawn',
    name: '暁星会（ぎょうせいかい）',
    shortName: '暁星会',
    leader: 'シオン会長',
    leaderVariant: 'shion',
    motto: '光と秩序で学院を導く王道派閥',
    bonusLabel: '攻撃魔法ダメージ +15%',
    color: '#D4A448',
    emissiveHex: 0xffc857,
    homeMap: 'hall',
    description: '生徒会長シオンが率いる誇り高き王道派閥。火球や閃光で敵を正面から圧倒する。',
  },
  verdant: {
    id: 'verdant',
    name: '翠葉寮（すいようりょう）',
    shortName: '翠葉寮',
    leader: 'セレス先輩',
    leaderVariant: 'ceres',
    motto: '薬草と癒しで命を繋ぐ実践派閥',
    bonusLabel: '治癒・回復薬の効果 +25%',
    color: '#4F9E68',
    emissiveHex: 0x62d98e,
    homeMap: 'greenhouse',
    description: '薬草の達人セレスが束ねる温かい寮派閥。ポーション調合と長期の迷宮攻略に強い。',
  },
  astral: {
    id: 'astral',
    name: '蒼月塔（そうげつとう）',
    shortName: '蒼月塔',
    leader: 'レイナ',
    leaderVariant: 'reina',
    motto: '星術と知識で真理を穿つ探求派閥',
    bonusLabel: '魔泉回復 +20% / CT -15%',
    color: '#6F86E8',
    emissiveHex: 0x809bff,
    homeMap: 'library',
    description: '学園首席レイナが率いる孤高の探求派閥。魔力循環と雷槍の精密戦術を極める。',
  },
};

export const FACTION_ORDER: FactionId[] = ['dawn', 'verdant', 'astral'];

export const RANK_RIVALS: RankingRival[] = [
  { id: 'r_reina', name: 'レイナ', faction: 'astral', points: 1180, title: '星冠の首席' },
  { id: 'r_shion', name: 'シオン会長', faction: 'dawn', points: 980, title: '暁星の剣筆' },
  { id: 'r_ceres', name: 'セレス先輩', faction: 'verdant', points: 860, title: '翠葉の賢手' },
  { id: 'r_mia', name: 'ミア先輩', faction: 'dawn', points: 720, title: '星灯の案内人' },
  { id: 'r_haru', name: '図書委員ハル', faction: 'astral', points: 610, title: '静寂の司書' },
  { id: 'r_victor', name: 'ヴィクター', faction: 'dawn', points: 500, title: '誓約の門番' },
  { id: 'r_nina', name: 'ニナ', faction: 'astral', points: 400, title: '学院の千里眼' },
  { id: 'r_peko', name: 'ペコ', faction: 'verdant', points: 310, title: '調合の達人' },
  { id: 'r_yuzu', name: 'ユズ', faction: 'verdant', points: 220, title: '癒しの芽' },
  { id: 'r_kai', name: 'カイ', faction: 'dawn', points: 140, title: '熱血の見習い' },
  { id: 'r_tom', name: 'トム', faction: 'astral', points: 60, title: '星読み一年生' },
];

export const STORY_CHAPTERS: StoryChapterDef[] = [
  {
    id: 1,
    title: '第一章「星灯の門と学園の困りごと」',
    summary: '星冠杯が始まった。学園の困りごとを解決して名を高めよう。',
    goalHint: '中庭・書庫・温室・大講堂・訓練場の人々を手伝う',
  },
  {
    id: 2,
    title: '第二章「三派閥と競い合う首席の座」',
    summary: '暁星会・翠葉寮・蒼月塔の三派閥が競い合う。誓った派閥と共に頂点を目指そう。',
    goalHint: '物語の導きに沿って学園の困りごとを解決し、地下迷宮へ備える',
  },
  {
    id: 3,
    title: '第三章「不思議な地下迷宮の階段」',
    summary: '入るたびに構造が変わる地下迷宮（B1F〜B4F）。階段で深層へ降りよう。',
    goalHint: '各階の魔物をすべて倒し、下り階段で最下層（B5F）を目指す',
  },
  {
    id: 4,
    title: '最終章「星喰らいの巨像と第一位」',
    summary: '深層の星廟で巨像を討ち倒し、学園順位一位「星冠の首席」を掴め！',
    goalHint: '最下層 B5F の星喰らいの巨像を倒し、大結晶を解錠する',
  },
];

export function computeAcademyRanking(
  playerPoints: number,
  playerFaction: FactionId | null,
  playerTitle = '星灯の見習い',
): { entries: RankingEntry[]; playerRank: number; total: number } {
  const playerRow: RankingRival = {
    id: 'player',
    name: 'あなた',
    faction: playerFaction ?? 'dawn',
    points: playerPoints,
    title: playerTitle,
    isPlayer: true,
  };
  const sorted = [...RANK_RIVALS, playerRow].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return a.isPlayer ? -1 : b.isPlayer ? 1 : 0;
  });
  const entries: RankingEntry[] = sorted.map((r, i) => ({ ...r, rank: i + 1 }));
  const playerEntry = entries.find((e) => e.isPlayer);
  return {
    entries,
    playerRank: playerEntry ? playerEntry.rank : entries.length,
    total: entries.length,
  };
}

export function getCurrentStoryChapter(
  rank: number,
  factionId: FactionId | null,
  deepestFloor: number,
  sanctumConquered: boolean,
): StoryChapterDef {
  if (sanctumConquered || rank === 1) {
    return {
      id: 5,
      title: 'エピローグ「星冠の首席」',
      summary: '星喰らいの巨像を退け、あなたは名実ともに学園の頂点に輝いた！',
      goalHint: '学園の仲間と語り合い、さらなる深層挑戦や全依頼制覇を楽しもう',
    };
  }
  if (deepestFloor >= 4) return STORY_CHAPTERS[3];
  if (deepestFloor >= 2 || rank <= 4) return STORY_CHAPTERS[2];
  if (factionId || rank <= 9) return STORY_CHAPTERS[1];
  return STORY_CHAPTERS[0];
}

export function canJoinFaction(currentFaction: FactionId | null): boolean {
  return currentFaction === null;
}

export function getStoryGuidance(params: {
  factionId: FactionId | null;
  completedQuests: readonly string[];
  deepestFloor: number;
  dungeonFloorCleared: boolean;
  sanctumConquered: boolean;
  rank: number;
}): StoryGuidance {
  const { factionId, completedQuests, deepestFloor, dungeonFloorCleared, sanctumConquered, rank } =
    params;
  const done = (id: string) => completedQuests.includes(id);

  if (!factionId) {
    return {
      stepIndex: 0,
      stepLabel: 'まずは所属する派閥を選ぼう（変更不可）',
      targetMap: 'courtyard',
      targetHint: '派閥選択',
      targetEntityIds: [],
    };
  }
  if (!done('q_courtyard_lanterns')) {
    return {
      stepIndex: 1,
      stepLabel: '中庭の燭台を「ルミナ・灯火」で3つ灯そう',
      targetMap: 'courtyard',
      targetHint: '中庭の燭台',
      targetEntityIds: ['lantern_1', 'lantern_2', 'lantern_3'],
    };
  }
  if (!done('q_courtyard_herbs')) {
    return {
      stepIndex: 2,
      stepLabel: '中庭の月花を「フロラ・芽吹」で2株咲かせよう',
      targetMap: 'courtyard',
      targetHint: '中庭の花壇',
      targetEntityIds: ['herb_1', 'herb_2'],
    };
  }
  if (!done('q_hall_banner')) {
    return {
      stepIndex: 3,
      stepLabel: '大講堂の聖火燭台2つを「ルミナ・灯火」で灯そう',
      targetMap: 'hall',
      targetHint: '星冠の大講堂',
      targetEntityIds: ['hall_brazier_l', 'hall_brazier_r'],
    };
  }
  if (!done('q_training_dummies')) {
    return {
      stepIndex: 4,
      stepLabel: '訓練場の標的3体に攻撃魔法を命中させよう',
      targetMap: 'training',
      targetHint: '星屑の訓練場',
      targetEntityIds: ['dummy_1', 'dummy_2', 'dummy_3'],
    };
  }
  if (!done('q_library_books')) {
    return {
      stepIndex: 5,
      stepLabel: '大書庫の魔導書3冊を「レヴィ・整列」で戻そう',
      targetMap: 'library',
      targetHint: '蒼月の大書庫',
      targetEntityIds: ['book_1', 'book_2', 'book_3'],
    };
  }
  if (!done('q_craft_potion')) {
    return {
      stepIndex: 6,
      stepLabel: '温室の調合台で回復薬・魔力薬を作ろう',
      targetMap: 'greenhouse',
      targetHint: '翠葉の温室',
      targetEntityIds: ['gh_potion_bench'],
    };
  }
  if (deepestFloor < 4 && !dungeonFloorCleared) {
    return {
      stepIndex: 7,
      stepLabel: '地下迷宮で魔物を倒し、階段でB4Fを目指そう',
      targetMap: 'dungeon',
      targetHint: '不思議な地下迷宮',
      targetEntityIds: ['dungeon_stairs_down'],
    };
  }
  if (!sanctumConquered) {
    return {
      stepIndex: 8,
      stepLabel: 'B5F「星廟」で巨像を倒し大結晶を解錠しよう',
      targetMap: 'sanctum',
      targetHint: '深層の星廟',
      targetEntityIds: ['sanctum_seal'],
    };
  }
  if (rank > 1) {
    return {
      stepIndex: 9,
      stepLabel: '残りの依頼や迷宮を攻略し学園1位を目指そう',
      targetMap: 'hall',
      targetHint: '星冠杯・順位碑',
      targetEntityIds: ['hall_ranking_board'],
    };
  }
  return {
    stepIndex: 10,
    stepLabel: '星冠の首席達成！学園散策と深層挑戦を楽しもう',
    targetMap: 'courtyard',
    targetHint: '星灯の中庭',
    targetEntityIds: [],
  };
}

export function getFactionDamageMultiplier(factionId: FactionId | null): number {
  return factionId === 'dawn' ? 1.15 : 1.0;
}

export function getFactionHealMultiplier(factionId: FactionId | null): number {
  return factionId === 'verdant' ? 1.25 : 1.0;
}

export function getFactionManaMultiplier(factionId: FactionId | null): number {
  return factionId === 'astral' ? 1.2 : 1.0;
}

export function getFactionCooldownMultiplier(factionId: FactionId | null): number {
  return factionId === 'astral' ? 0.85 : 1.0;
}

export function getEnemyWeaknessMultiplier(
  spellId: SpellId,
  archetype: 'slime' | 'wisp' | 'golem' | 'boss',
): { multiplier: number; isWeak: boolean } {
  if (archetype === 'slime' && spellId === 'ignis') return { multiplier: 1.35, isWeak: true };
  if (archetype === 'wisp' && spellId === 'radiance') return { multiplier: 1.35, isWeak: true };
  if (archetype === 'golem' && spellId === 'tempest') return { multiplier: 1.35, isWeak: true };
  return { multiplier: 1.0, isWeak: false };
}

export const MAPS: Record<MapId, MapDef> = {
  courtyard: {
    id: 'courtyard',
    name: '星灯の中庭',
    shortName: '中庭',
    subtitle: '朝の光が差し込む石畳の広場と時計塔',
    accent: '#C59B3B',
    skyColor: '#7FA9C9',
    fogColor: '#B8CFE0',
    fogNear: 30,
    fogFar: 96,
    isIndoor: false,
    spawn: { x: 0, z: 12.2, yaw: 0 },
    bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 },
  },
  hall: {
    id: 'hall',
    name: '星冠の大講堂',
    shortName: '大講堂',
    subtitle: '生徒会・三派閥の旗と順位碑が集う学園の中枢',
    accent: '#D4A448',
    skyColor: '#3A2D21',
    fogColor: '#4A3828',
    fogNear: 20,
    fogFar: 58,
    isIndoor: true,
    spawn: { x: 0, z: 13.0, yaw: 0 },
    bounds: { minX: -14.5, maxX: 14.5, minZ: -14.5, maxZ: 14.5 },
  },
  training: {
    id: 'training',
    name: '星屑の訓練場',
    shortName: '訓練場',
    subtitle: '攻撃魔法の的当てを行う屋外の訓練広場',
    accent: '#E07A5F',
    skyColor: '#8FB2CE',
    fogColor: '#C9D9E6',
    fogNear: 26,
    fogFar: 86,
    isIndoor: false,
    spawn: { x: 0, z: 12.5, yaw: 0 },
    bounds: { minX: -16.5, maxX: 16.5, minZ: -16.5, maxZ: 16.5 },
  },
  library: {
    id: 'library',
    name: '蒼月の大書庫',
    shortName: '大書庫',
    subtitle: '蝋燭の灯りと古い魔導書が並ぶ静かな書庫',
    accent: '#6F86E8',
    skyColor: '#2B221D',
    fogColor: '#362920',
    fogNear: 18,
    fogFar: 48,
    isIndoor: true,
    spawn: { x: 0, z: 7.5, yaw: 0 },
    bounds: { minX: -13.5, maxX: 13.5, minZ: -13.5, maxZ: 13.5 },
  },
  greenhouse: {
    id: 'greenhouse',
    name: '翠葉の温室',
    shortName: '温室',
    subtitle: '薬草と調合釜で回復薬・魔力薬を作れる実習室',
    accent: '#4F9E68',
    skyColor: '#9AC0B4',
    fogColor: '#B2CCC2',
    fogNear: 18,
    fogFar: 48,
    isIndoor: true,
    spawn: { x: 0, z: 7.2, yaw: 0 },
    bounds: { minX: -12.5, maxX: 12.5, minZ: -12.5, maxZ: 12.5 },
  },
  dungeon: {
    id: 'dungeon',
    name: '不思議な地下迷宮',
    shortName: '地下迷宮',
    subtitle: '入るたびに構造が変わる自動生成の迷宮（B1F〜B4F）',
    accent: '#5C98B8',
    skyColor: '#161D24',
    fogColor: '#1E2730',
    fogNear: 14,
    fogFar: 42,
    isIndoor: true,
    spawn: { x: 0, z: 0, yaw: 0 },
    bounds: { minX: -28, maxX: 28, minZ: -28, maxZ: 28 },
  },
  sanctum: {
    id: 'sanctum',
    name: '深層の星廟（B5F）',
    shortName: '星廟B5F',
    subtitle: '星喰らいの巨像と大結晶が待つ迷宮の最下層',
    accent: '#A78BFA',
    skyColor: '#0D1026',
    fogColor: '#131838',
    fogNear: 20,
    fogFar: 60,
    isIndoor: true,
    spawn: { x: 0, z: 16.0, yaw: 0 },
    bounds: { minX: -19.0, maxX: 19.0, minZ: -19.0, maxZ: 19.0 },
  },
};

export const MAP_ORDER: MapId[] = [
  'courtyard',
  'hall',
  'training',
  'library',
  'greenhouse',
  'dungeon',
  'sanctum',
];

export const QUESTS: QuestDef[] = [
  {
    id: 'q_courtyard_lanterns',
    title: '中庭の星灯を灯そう',
    mapId: 'courtyard',
    giver: 'ミア先輩',
    faction: 'dawn',
    summary: '消えてしまった中庭の燭台3つに「ルミナ・灯火」で光を宿そう。',
    objectiveLabel: '燭台を灯す',
    targetCount: 3,
    requiredSpell: 'lumina',
    rewardTitle: '朝の星灯当番',
    rewardSp: 110,
  },
  {
    id: 'q_courtyard_herbs',
    title: '月花の芽吹き',
    mapId: 'courtyard',
    giver: '猫のグリモ',
    faction: 'verdant',
    summary: 'しおれた中庭の月花2株を「フロラ・芽吹」で元気にしてあげよう。',
    objectiveLabel: '月花を咲かせる',
    targetCount: 2,
    requiredSpell: 'flora',
    rewardTitle: '庭いじりの心得',
    rewardSp: 100,
  },
  {
    id: 'q_hall_banner',
    title: '星冠の聖火',
    mapId: 'hall',
    giver: 'シオン会長',
    faction: 'dawn',
    summary: '大講堂の順位碑を囲む2つの燭台に「ルミナ・灯火」で灯りを掲げよう。',
    objectiveLabel: '講堂の燭台を灯す',
    targetCount: 2,
    requiredSpell: 'lumina',
    rewardTitle: '星冠の担い手',
    rewardSp: 110,
  },
  {
    id: 'q_talk_factions',
    title: '三派閥のリーダーへの挨拶',
    mapId: 'hall',
    giver: '新聞部ニナ',
    summary: 'シオン会長（大講堂）、セレス先輩（温室）、レイナ（大書庫）と話そう。',
    objectiveLabel: 'リーダーと会話',
    targetCount: 3,
    rewardTitle: '学園の顔役',
    rewardSp: 120,
  },
  {
    id: 'q_join_faction',
    title: '己の派閥を定めよう',
    mapId: 'hall',
    giver: '門番ヴィクター',
    summary: '暁星会・翠葉寮・蒼月塔のいずれかの派閥に所属して特権を得よう。',
    objectiveLabel: '派閥に所属',
    targetCount: 1,
    rewardTitle: '派閥の精鋭',
    rewardSp: 130,
  },
  {
    id: 'q_training_dummies',
    title: '魔導的当て実技試験',
    mapId: 'training',
    giver: 'ガレン教官',
    faction: 'dawn',
    summary: '訓練場のルーン標的3体に攻撃魔法（火球・雷槍・閃光）を命中させよう。',
    objectiveLabel: '標的を撃破',
    targetCount: 3,
    requiredSpell: 'ignis',
    rewardTitle: '実技の優等生',
    rewardSp: 140,
  },
  {
    id: 'q_library_books',
    title: '浮遊する魔導書の整列',
    mapId: 'library',
    giver: '図書委員ハル',
    faction: 'astral',
    summary: '大書庫を飛び回る3冊の魔導書を「レヴィ・整列」で書架へ戻そう。',
    objectiveLabel: '魔導書を整列',
    targetCount: 3,
    requiredSpell: 'levi',
    rewardTitle: '静寂の書庫係',
    rewardSp: 130,
  },
  {
    id: 'q_greenhouse_potion',
    title: '朝露ポーションの調合',
    mapId: 'greenhouse',
    giver: 'エレン先生',
    faction: 'verdant',
    summary: '大釜に「アクア・湧水」、蒸留器に「ルミナ・灯火」を使って調合を仕上げよう。',
    objectiveLabel: '調合工程を完了',
    targetCount: 2,
    rewardTitle: '見習い錬金術師',
    rewardSp: 130,
  },
  {
    id: 'q_craft_potion',
    title: '迷宮用の薬を仕込もう',
    mapId: 'greenhouse',
    giver: '錬金助手ペコ',
    faction: 'verdant',
    summary: '温室の調合台で回復薬または魔力薬を1回調合して迷宮へ備えよう。',
    objectiveLabel: '薬を調合',
    targetCount: 1,
    rewardTitle: '備えある旅人',
    rewardSp: 90,
  },
  {
    id: 'q_mystery_chest',
    title: '迷宮に眠る宝箱',
    mapId: 'dungeon',
    giver: '新入生カイ',
    faction: 'astral',
    summary: '不思議な地下迷宮の部屋に隠された宝箱を見つけて開けよう。',
    objectiveLabel: '宝箱を開ける',
    targetCount: 1,
    rewardTitle: '迷宮探索家',
    rewardSp: 130,
  },
  {
    id: 'q_dungeon_trial',
    title: '不思議な地下迷宮の掃討',
    mapId: 'dungeon',
    giver: '学院の試練',
    summary: '自動生成される迷宮で魔物を倒し、階段を降りて深層を目指そう。',
    objectiveLabel: '迷宮の魔物を撃退',
    targetCount: 6,
    requiredSpell: 'ignis',
    rewardTitle: '星灯の証',
    rewardSp: 180,
  },
  {
    id: 'q_sanctum_boss',
    title: '星廟の覇者と学園一位',
    mapId: 'sanctum',
    giver: '深層の導き',
    summary: 'B5F「深層の星廟」で星喰らいの巨像を討ち倒し、学園1位の座を掴もう！',
    objectiveLabel: '星喰らいの巨像を撃破',
    targetCount: 1,
    requiredSpell: 'tempest',
    rewardTitle: '星冠の首席',
    rewardSp: 380,
  },
];

export interface ProgressState {
  questsProgress: Record<string, number>;
  completedQuests: string[];
  level: number;
  xp: number;
  rankPoints: number;
  factionId: FactionId | null;
  factionRep: Record<FactionId, number>;
  talkedLeaders: string[];
}

export function createInitialProgress(): ProgressState {
  const questsProgress: Record<string, number> = {};
  for (const q of QUESTS) {
    questsProgress[q.id] = 0;
  }
  return {
    questsProgress,
    completedQuests: [],
    level: 1,
    xp: 0,
    rankPoints: 0,
    factionId: null,
    factionRep: { dawn: 0, verdant: 0, astral: 0 },
    talkedLeaders: [],
  };
}

export function advanceQuest(
  state: ProgressState,
  questId: string,
  amount = 1,
): { next: ProgressState; justCompleted: boolean; quest: QuestDef | null; leveledUp: boolean } {
  const quest = QUESTS.find((q) => q.id === questId) ?? null;
  if (!quest) return { next: state, justCompleted: false, quest: null, leveledUp: false };

  const prev = state.questsProgress[questId] ?? 0;
  const updated = Math.min(quest.targetCount, prev + amount);
  const alreadyDone = state.completedQuests.includes(questId);
  const justCompleted = !alreadyDone && updated >= quest.targetCount;

  const xpGain = justCompleted ? 40 : updated > prev ? 12 : 0;
  const nextXp = state.xp + xpGain;
  const nextLevel = 1 + Math.floor(nextXp / 60);
  const leveledUp = nextLevel > state.level;

  let spGain = justCompleted ? quest.rewardSp : updated > prev ? 15 : 0;
  if (justCompleted && quest.faction && quest.faction === state.factionId) {
    spGain = Math.round(spGain * 1.15);
  }
  const nextFactionRep = { ...state.factionRep };
  if (justCompleted && quest.faction) {
    nextFactionRep[quest.faction] = (nextFactionRep[quest.faction] ?? 0) + 30;
  }

  return {
    next: {
      ...state,
      questsProgress: {
        ...state.questsProgress,
        [questId]: updated,
      },
      completedQuests: justCompleted
        ? [...state.completedQuests, questId]
        : state.completedQuests,
      xp: nextXp,
      level: nextLevel,
      rankPoints: state.rankPoints + spGain,
      factionRep: nextFactionRep,
    },
    justCompleted,
    quest,
    leveledUp,
  };
}

export const SHIELD_MAX_CHARGES = 3;
export const SHIELD_DURATION_SEC = 14;
export const JUST_GUARD_WINDOW_SEC = 1.5;
export const REGEN_DURATION_SEC = 6.0;
export const REGEN_HP_PER_SEC = 4.5;
export const DODGE_COOLDOWN_SEC = 1.4;
export const DODGE_IFRAME_SEC = 0.38;

export function computeIncomingDamage(
  rawDamage: number,
  shieldCharges: number,
  shieldTimer: number,
  justGuardTimer = 0,
): {
  hpDamage: number;
  nextShieldCharges: number;
  blocked: boolean;
  justGuard: boolean;
  reflectedDamage: number;
  mpBonus: number;
} {
  if (shieldCharges > 0 && shieldTimer > 0) {
    if (justGuardTimer > 0) {
      return {
        hpDamage: 0,
        nextShieldCharges: shieldCharges,
        blocked: true,
        justGuard: true,
        reflectedDamage: Math.max(22, Math.round(rawDamage * 1.45)),
        mpBonus: 20,
      };
    }
    return {
      hpDamage: 0,
      nextShieldCharges: shieldCharges - 1,
      blocked: true,
      justGuard: false,
      reflectedDamage: 0,
      mpBonus: 0,
    };
  }
  return {
    hpDamage: Math.max(0, Math.round(rawDamage)),
    nextShieldCharges: 0,
    blocked: false,
    justGuard: false,
    reflectedDamage: 0,
    mpBonus: 0,
  };
}

export function computeSpellDamage(spellId: SpellId, playerLevel: number): number {
  const bonus = Math.max(0, playerLevel - 1) * 4;
  switch (spellId) {
    case 'ignis':
      return 34 + bonus;
    case 'tempest':
      return 30 + bonus;
    case 'radiance':
      return 28 + bonus;
    default:
      return 0;
  }
}

export function computeHealAmount(playerLevel: number): number {
  return 38 + Math.max(0, playerLevel - 1) * 6;
}

export function computeManaSurgeAmount(playerLevel: number): number {
  return 45 + Math.max(0, playerLevel - 1) * 4;
}

export function canAffordSpell(mp: number, spellId: SpellId): boolean {
  const spell = SPELLS[spellId];
  return Boolean(spell && mp >= spell.mpCost);
}

export function checkDungeonOutcome(
  playerHp: number,
  sealUnlocked: boolean,
): 'playing' | 'victory' | 'defeat' {
  if (playerHp <= 0) return 'defeat';
  if (sealUnlocked) return 'victory';
  return 'playing';
}

export function canAdvanceFloor(
  currentMap: MapId,
  targetMap: MapId,
  remainingEnemies: number,
): boolean {
  if (currentMap === 'dungeon' && targetMap === 'sanctum') {
    return remainingEnemies <= 0;
  }
  return true;
}

export function isMapUnlocked(mapId: MapId, dungeonFloorCleared: boolean): boolean {
  if (mapId === 'sanctum') {
    return dungeonFloorCleared;
  }
  return true;
}

export function canUseShrine(
  shrineId: string,
  usedShrinesThisRun: ReadonlySet<string>,
): boolean {
  return !usedShrinesThisRun.has(shrineId);
}

export interface SaveData {
  completedQuests: string[];
  questsProgress: Record<string, number>;
  level: number;
  xp: number;
  rankPoints: number;
  factionId: FactionId | null;
  factionRep: Record<FactionId, number>;
  talkedLeaders: string[];
  hpPotions: number;
  mpPotions: number;
  deepestFloor: number;
  bestTimeSec: number | null;
  cameraMode: 'first';
}

export const SAVE_STORAGE_KEY = 'seito_magic_academy_save_v3';

export function serializeSave(data: SaveData): string {
  return JSON.stringify(data);
}

export function parseSave(raw: string | null): Partial<SaveData> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}
