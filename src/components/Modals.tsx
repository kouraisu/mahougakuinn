import React from 'react';
import { Check, Crown, Lock, MapPin, Play, RotateCcw, Shield, X } from 'lucide-react';
import {
  computeAcademyRanking,
  FACTION_ORDER,
  FACTIONS,
  MAP_ORDER,
  MAPS,
  QUESTS,
} from '../game/worldState';
import type { FactionId, HudSnapshot, MapId } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onGoCourtyard: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onGoCourtyard,
  onTitle,
}) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
    <div className="parchment-panel w-full max-w-sm rounded-2xl p-6 text-center">
      <h2 className="font-display text-2xl font-bold text-[#2B2118]">一時停止</h2>
      <p className="mt-1 text-xs text-[#6E563B]">いつでも冒険の続きから再開できます</p>
      <p className="mt-2 text-[11px] text-[#7D6344]">
        回復薬 [H] / 魔力薬 [J] / 回避 [F] / 行動 [E]
      </p>
      <div className="mt-4 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="w-full py-2.5 rounded-lg bg-[#B8892B] hover:bg-[#9E7320] text-[#FFFDF7] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4" />
          <span>ゲームに戻る</span>
        </button>
        <button
          type="button"
          onClick={onGoCourtyard}
          className="w-full py-2.5 rounded-lg bg-[#2B2118] hover:bg-[#413226] text-[#F6EFE0] font-bold text-sm cursor-pointer"
        >
          星灯の中庭へ戻る
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="w-full py-2.5 rounded-lg border border-[#6E5434]/35 text-[#2B2118] hover:bg-[#E7DAC0] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>現在の区画をやり直す</span>
        </button>
        <button
          type="button"
          onClick={onTitle}
          className="w-full py-2 rounded-lg text-xs font-medium text-[#6B543B] hover:text-[#2B2118] cursor-pointer"
        >
          タイトル画面へ戻る
        </button>
      </div>
    </div>
  </div>
);

interface EndModalProps {
  hud: HudSnapshot;
  onRetry: () => void;
  onCourtyard: () => void;
}

export const EndModal: React.FC<EndModalProps> = ({ hud, onRetry, onCourtyard }) => {
  const stats = hud.runStats;
  if (!stats) return null;
  const victory = stats.outcome === 'victory';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
      <div className="parchment-panel w-full max-w-md rounded-2xl p-6 text-center">
        <p className="text-xs font-bold tracking-wide text-[#84622A]">
          {victory ? '試練クリア · 星冠の首席' : '力尽きました'}
        </p>
        <h2 className="font-display text-3xl font-bold text-[#2B2118] mt-1">
          {victory ? '深層の星廟を制覇しました' : 'もう一度、立ち上がろう'}
        </h2>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[#EAE0CA] p-3">
            <p className="text-[11px] text-[#6B543B]">学園順位</p>
            <p className="font-num text-lg font-bold text-[#2B2118] mt-0.5">
              {stats.rank}位
            </p>
          </div>
          <div className="rounded-xl bg-[#EAE0CA] p-3">
            <p className="text-[11px] text-[#6B543B]">到達階層</p>
            <p className="font-num text-lg font-bold text-[#2B2118] mt-0.5">
              B{stats.deepestFloor}F
            </p>
          </div>
          <div className="rounded-xl bg-[#EAE0CA] p-3">
            <p className="text-[11px] text-[#6B543B]">星冠SP</p>
            <p className="font-num text-lg font-bold text-[#2B2118] mt-0.5">
              {stats.rankPoints}
            </p>
          </div>
          <div className="rounded-xl bg-[#EAE0CA] p-2.5">
            <p className="text-[11px] text-[#6B543B]">クリア時間</p>
            <p className="font-num text-base font-bold text-[#2B2118] mt-0.5">
              {stats.clearTimeSec}s
            </p>
          </div>
          <div className="rounded-xl bg-[#EAE0CA] p-2.5">
            <p className="text-[11px] text-[#6B543B]">達成依頼</p>
            <p className="font-num text-base font-bold text-[#2B2118] mt-0.5">
              {stats.questsCompleted}/{stats.totalQuests}
            </p>
          </div>
          <div className="rounded-xl bg-[#EAE0CA] p-2.5">
            <p className="text-[11px] text-[#6B543B]">詠唱回数</p>
            <p className="font-num text-base font-bold text-[#2B2118] mt-0.5">
              {stats.chantsCast}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="w-full py-2.5 rounded-lg bg-[#B8892B] hover:bg-[#9E7320] text-[#FFFDF7] font-bold text-sm cursor-pointer"
          >
            {victory ? 'もう一度挑戦する' : '再挑戦する'}
          </button>
          <button
            type="button"
            onClick={onCourtyard}
            className="w-full py-2.5 rounded-lg bg-[#2B2118] hover:bg-[#413226] text-[#F6EFE0] font-bold text-sm cursor-pointer"
          >
            星灯の中庭へ戻る
          </button>
        </div>
      </div>
    </div>
  );
};

interface MapDrawerProps {
  currentMap: MapId;
  recommendedMapId?: MapId;
  unlockedMaps: MapId[];
  onSelect: (mapId: MapId) => void;
  onClose: () => void;
}

export const MapModal: React.FC<MapDrawerProps> = ({
  currentMap,
  recommendedMapId,
  unlockedMaps,
  onSelect,
  onClose,
}) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
    <div className="parchment-panel w-full max-w-xl rounded-2xl p-5 max-h-[85vh] overflow-y-auto">
      <div className="flex items-center justify-between border-b border-[#6E5434]/20 pb-3">
        <h2 className="font-display text-xl font-bold text-[#2B2118]">学院マップ</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="閉じる"
          className="p-1.5 rounded-lg hover:bg-[#E7DAC0] cursor-pointer"
        >
          <X className="w-4 h-4 text-[#2B2118]" />
        </button>
      </div>
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {MAP_ORDER.map((id) => {
          const def = MAPS[id];
          const isCurrent = id === currentMap;
          const isRecommended = id === recommendedMapId;
          const unlocked = unlockedMaps.includes(id);
          return (
            <button
              key={id}
              type="button"
              disabled={!unlocked}
              onClick={() => unlocked && onSelect(id)}
              className={`text-left p-3.5 rounded-xl border transition-colors ${
                !unlocked
                  ? 'bg-[#E9DFCE]/65 text-[#7A6B57] border-[#6E5434]/15 opacity-80 cursor-not-allowed'
                  : isCurrent
                    ? 'bg-[#2B2118] text-[#F6EFE0] border-[#C59B3B] cursor-pointer'
                    : isRecommended
                      ? 'bg-[#FFF9E6] text-[#2B2118] border-[#D4A448] ring-1 ring-[#D4A448]/60 hover:bg-[#FFF0C8] cursor-pointer'
                      : 'bg-[#FFFDF7] text-[#2B2118] border-[#6E5434]/25 hover:bg-[#EFE5D0] cursor-pointer'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-base font-bold">{def.name}</span>
                {unlocked ? (
                  <MapPin className="w-4 h-4 shrink-0" style={{ color: def.accent }} />
                ) : (
                  <Lock className="w-4 h-4 shrink-0 text-[#8A755B]" />
                )}
              </div>
              {isRecommended && unlocked && (
                <p className="mt-0.5 text-[10px] font-bold text-[#B8892B]">
                  ★ 物語の目的地
                </p>
              )}
              <p className={`mt-1 text-xs ${isCurrent ? 'text-[#DDD2BE]' : 'text-[#6B543B]'}`}>
                {unlocked
                  ? def.subtitle
                  : '地下迷宮 B4F の魔物をすべて倒して階段を降りると解放'}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  </div>
);

interface QuestModalProps {
  hud: HudSnapshot;
  onTravel: (mapId: MapId) => void;
  onClose: () => void;
}

export const QuestModal: React.FC<QuestModalProps> = ({ hud, onTravel, onClose }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
    <div className="parchment-panel w-full max-w-lg rounded-2xl p-5 max-h-[82vh] overflow-y-auto">
      <div className="flex items-center justify-between border-b border-[#6E5434]/20 pb-3">
        <h2 className="font-display text-xl font-bold text-[#2B2118]">学院クエスト一覧</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="閉じる"
          className="p-1.5 rounded-lg hover:bg-[#E7DAC0] cursor-pointer"
        >
          <X className="w-4 h-4 text-[#2B2118]" />
        </button>
      </div>
      <div className="mt-4 flex flex-col gap-3">
        {QUESTS.map((q) => {
          const done = hud.completedQuests.includes(q.id);
          const count = hud.questsProgress[q.id] ?? 0;
          const qFaction = q.faction ? FACTIONS[q.faction] : null;
          return (
            <div
              key={q.id}
              className="rounded-xl border border-[#6E5434]/25 bg-[#FFFDF7] p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#72573A]">
                    <span>{MAPS[q.mapId].shortName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{q.giver}</span>
                    {qFaction && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold" style={{ color: qFaction.color }}>
                          {qFaction.shortName}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-num font-bold text-[#8B641E]">SP+{q.rewardSp}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#2B2118] mt-0.5 flex items-center gap-1.5">
                    {done && <Check className="w-4 h-4 text-[#3D7A50]" />}
                    <span>{q.title}</span>
                  </h3>
                </div>
                <span className="font-num text-xs font-bold text-[#7A5B26] shrink-0">
                  {count}/{q.targetCount}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#54402C] leading-relaxed">{q.summary}</p>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#7D6344]">
                  {done ? `達成称号: ${q.rewardTitle}` : q.objectiveLabel}
                </span>
                {(() => {
                  const unlocked = hud.unlockedMaps.includes(q.mapId);
                  return (
                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => unlocked && onTravel(q.mapId)}
                      className={`px-3 py-1 rounded-md text-xs font-bold ${
                        unlocked
                          ? 'bg-[#E7DAC0] hover:bg-[#D8C5A2] text-[#2B2118] cursor-pointer'
                          : 'bg-[#E9DFCE]/65 text-[#8A755B] cursor-not-allowed'
                      }`}
                    >
                      {unlocked ? `${MAPS[q.mapId].shortName}へ行く` : 'B4F制覇で解放'}
                    </button>
                  );
                })()}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </div>
);

interface RankingFactionModalProps {
  hud: HudSnapshot;
  onJoinFaction: (factionId: FactionId) => void;
  onClose: () => void;
}

export const RankingFactionModal: React.FC<RankingFactionModalProps> = ({
  hud,
  onJoinFaction,
  onClose,
}) => {
  const ranking = computeAcademyRanking(hud.rankPoints, hud.factionId);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
      <div className="parchment-panel w-full max-w-2xl rounded-2xl p-5 max-h-[86vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#6E5434]/20 pb-3">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-[#B8892B]" />
            <h2 className="font-display text-xl font-bold text-[#2B2118]">
              星冠杯・派閥と学園順位
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="p-1.5 rounded-lg hover:bg-[#E7DAC0] cursor-pointer"
          >
            <X className="w-4 h-4 text-[#2B2118]" />
          </button>
        </div>

        {/* Story chapter box */}
        <div className="mt-4 rounded-xl bg-[#2B2118] text-[#F6EFE0] p-4">
          <p className="text-[11px] font-bold text-[#E8C060]">現在の物語</p>
          <h3 className="font-display text-lg font-bold mt-0.5">{hud.storyChapter.title}</h3>
          <p className="mt-1 text-xs text-[#E4D9C4] leading-relaxed">{hud.storyChapter.summary}</p>
          <p className="mt-2 text-[11px] text-[#FFE082] font-bold">
            次の導き: {hud.storyGuidance.stepLabel}
          </p>
        </div>

        {/* Three Academy Factions */}
        <h3 className="mt-5 font-display text-base font-bold text-[#2B2118] flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-[#8B641E]" />
            <span>三派閥（所属で常時ボーナス）</span>
          </span>
          <span className="text-[11px] font-medium text-[#9A4E2A]">※決定後は変更不可</span>
        </h3>
        <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {FACTION_ORDER.map((fid) => {
            const f = FACTIONS[fid];
            const active = hud.factionId === fid;
            const lockedOut = hud.factionId !== null && !active;
            const rep = hud.factionRep[fid] ?? 0;
            return (
              <div
                key={fid}
                className={`rounded-xl border p-3 flex flex-col justify-between ${
                  active
                    ? 'bg-[#2B2118] text-[#F6EFE0] border-[#C59B3B]'
                    : lockedOut
                      ? 'bg-[#EFE7D8]/70 text-[#72624F] border-[#6E5434]/15 opacity-75'
                      : 'bg-[#FFFDF7] text-[#2B2118] border-[#6E5434]/25'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-display text-sm font-bold" style={{ color: f.color }}>
                      {f.shortName}
                    </span>
                    <span className={`font-num text-[10px] ${active ? 'text-[#E4D9C4]' : 'text-[#7A644A]'}`}>
                      信頼 {rep}
                    </span>
                  </div>
                  <p className={`text-[11px] mt-0.5 ${active ? 'text-[#DCD0B8]' : 'text-[#6B543B]'}`}>
                    指導者: {f.leader}
                  </p>
                  <p className={`text-[11px] font-bold mt-1.5 ${active ? 'text-[#FFE48E]' : 'text-[#845C1C]'}`}>
                    {f.bonusLabel}
                  </p>
                  <p className={`text-[10px] mt-1 leading-relaxed ${active ? 'text-[#CFC2A8]' : 'text-[#5A4632]'}`}>
                    {f.motto}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !active && !lockedOut && onJoinFaction(fid)}
                  disabled={active || lockedOut}
                  className={`mt-3 w-full py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#C59B3B]/30 text-[#FFE48E] cursor-default'
                      : lockedOut
                        ? 'bg-[#DDD3C0]/70 text-[#7D6C57] cursor-not-allowed'
                        : 'bg-[#E7DAC0] hover:bg-[#D8C5A2] text-[#2B2118] cursor-pointer'
                  }`}
                >
                  {active ? '所属中（変更不可）' : lockedOut ? '変更不可' : 'この派閥に所属'}
                </button>
              </div>
            );
          })}
        </div>

        {/* 12-Student Academy Leaderboard */}
        <h3 className="mt-5 font-display text-base font-bold text-[#2B2118]">
          学園順位表（現在 {ranking.playerRank}位 / {ranking.total}人）
        </h3>
        <div className="mt-2 rounded-xl border border-[#6E5434]/25 bg-[#FFFDF7] overflow-hidden">
          {ranking.entries.map((entry) => {
            const ef = FACTIONS[entry.faction];
            return (
              <div
                key={entry.id}
                className={`flex items-center justify-between gap-2 px-3.5 py-2 text-xs border-b last:border-b-0 border-[#6E5434]/12 ${
                  entry.isPlayer ? 'bg-[#FFF0C4] font-bold text-[#2B2118]' : 'text-[#423222]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`font-num w-7 text-right shrink-0 font-bold ${
                      entry.rank <= 3 ? 'text-[#B8892B]' : 'text-[#7A644A]'
                    }`}
                  >
                    {entry.rank}位
                  </span>
                  <span className="truncate">{entry.name}</span>
                  <span className="text-[10px] shrink-0" style={{ color: ef.color }}>
                    {ef.shortName}
                  </span>
                  <span className="hidden sm:inline text-[10px] text-[#7D664B] truncate">
                    {entry.title}
                  </span>
                </div>
                <span className="font-num font-bold text-[#6E4F1D] shrink-0">
                  {entry.points} SP
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface FactionSelectModalProps {
  onConfirm: (factionId: FactionId) => void;
}

export const FactionSelectModal: React.FC<FactionSelectModalProps> = ({ onConfirm }) => {
  const [selected, setSelected] = React.useState<FactionId>('dawn');
  const chosen = FACTIONS[selected];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="parchment-panel w-full max-w-2xl rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
        <div className="text-center border-b border-[#6E5434]/20 pb-3.5">
          <p className="text-[11px] font-bold tracking-wider text-[#9A4E2A]">
            入寮の誓い · 一度決めると変更できません
          </p>
          <h2 className="font-display text-2xl font-bold text-[#2B2118] mt-1 flex items-center justify-center gap-2">
            <Shield className="w-5 h-5 text-[#B8892B]" />
            <span>所属する派閥を選ぼう</span>
          </h2>
          <p className="mt-1.5 text-xs text-[#5E4932]">
            選んだ派閥に応じて戦闘・回復・魔力回復の加護が得られます。
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {FACTION_ORDER.map((fid) => {
            const f = FACTIONS[fid];
            const isSelected = selected === fid;
            return (
              <button
                key={fid}
                type="button"
                onClick={() => setSelected(fid)}
                className={`text-left rounded-xl border-2 p-4 transition-colors flex flex-col justify-between cursor-pointer ${
                  isSelected
                    ? 'bg-[#2B2118] text-[#F6EFE0] border-[#D4A448]'
                    : 'bg-[#FFFDF7] text-[#2B2118] border-[#6E5434]/20 hover:bg-[#F5EBD8]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-display text-base font-bold" style={{ color: f.color }}>
                      {f.shortName}
                    </span>
                    {isSelected && <Check className="w-4 h-4 text-[#FFE48E] shrink-0" />}
                  </div>
                  <p className={`text-[11px] mt-1 ${isSelected ? 'text-[#DCD0B8]' : 'text-[#6B543B]'}`}>
                    指導者: {f.leader}
                  </p>
                  <p
                    className={`text-xs font-bold mt-2 ${
                      isSelected ? 'text-[#FFE48E]' : 'text-[#845C1C]'
                    }`}
                  >
                    {f.bonusLabel}
                  </p>
                  <p
                    className={`text-[11px] mt-1.5 leading-relaxed ${
                      isSelected ? 'text-[#DDD2BE]' : 'text-[#5A4632]'
                    }`}
                  >
                    {f.description}
                  </p>
                </div>
                <p
                  className={`mt-3 text-[10px] pt-2 border-t ${
                    isSelected
                      ? 'border-[#C59B3B]/30 text-[#E8C060]'
                      : 'border-[#6E5434]/15 text-[#7A644A]'
                  }`}
                >
                  拠点: {MAPS[f.homeMap].name}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => onConfirm(selected)}
            className="w-full sm:w-auto px-8 py-3 rounded-xl bg-[#B8892B] hover:bg-[#9E7320] text-[#FFFDF7] font-display font-bold text-sm tracking-wide cursor-pointer"
          >
            「{chosen.shortName}」に誓う（変更不可）
          </button>
          <p className="text-[11px] text-[#8A4A28]">
            ※決定後の変更はできません。選んだ派閥で学園1位を目指しましょう！
          </p>
        </div>
      </div>
    </div>
  );
};

