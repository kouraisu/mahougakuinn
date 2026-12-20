import React from 'react';
import {
  BookOpen,
  Compass,
  Crown,
  FlaskConical,
  Heart,
  Map as MapIcon,
  Pause,
  Shield,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { FACTIONS, MAPS, QUESTS } from '../game/worldState';
import type { DungeonCellMap, HudSnapshot, MapId } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  dialogueOpen: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenMaps: () => void;
  onOpenQuests: () => void;
  onOpenRanking: () => void;
  onTravelMap: (mapId: MapId) => void;
  onDodge: () => void;
  onUseHpPotion: () => void;
  onUseMpPotion: () => void;
}

const MINIMAP_SIZE = 112;

function projectMinimapPoint(
  x: number,
  z: number,
  mapId: MapId,
  dungeonCellMap: DungeonCellMap | null,
) {
  if (dungeonCellMap) {
    const halfW = (dungeonCellMap.cols * dungeonCellMap.cellSize) / 2;
    const halfH = (dungeonCellMap.rows * dungeonCellMap.cellSize) / 2;
    const nx = (x + halfW) / (halfW * 2);
    const nz = (z + halfH) / (halfH * 2);
    return {
      left: `${Math.max(4, Math.min(96, nx * 100))}%`,
      top: `${Math.max(4, Math.min(96, nz * 100))}%`,
    };
  }
  const b = MAPS[mapId].bounds;
  const spanX = b.maxX - b.minX;
  const spanZ = b.maxZ - b.minZ;
  const nx = (x - b.minX) / spanX;
  const nz = (z - b.minZ) / spanZ;
  return {
    left: `${Math.max(6, Math.min(94, nx * 100))}%`,
    top: `${Math.max(6, Math.min(94, nz * 100))}%`,
  };
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  dialogueOpen,
  onToggleMute,
  onPause,
  onOpenMaps,
  onOpenQuests,
  onOpenRanking,
  onTravelMap,
  onDodge,
  onUseHpPotion,
  onUseMpPotion,
}) => {
  const mapDef = MAPS[hud.mapId];
  const faction = hud.factionId ? FACTIONS[hud.factionId] : null;
  const mapQuest =
    QUESTS.find((q) => q.mapId === hud.mapId && !hud.completedQuests.includes(q.id)) ??
    QUESTS.find((q) => !hud.completedQuests.includes(q.id)) ??
    QUESTS[0];
  const questProgress = hud.questsProgress[mapQuest.id] ?? 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Subtle first-person center reticle */}
      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      >
        <div className="w-2 h-2 rounded-full border border-[#FFF6DE]/90 shadow-[0_0_4px_rgba(0,0,0,0.6)]" />
      </div>

      {/* Projected 3D floating damage popups */}
      {hud.damagePopups.length > 0 && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          {hud.damagePopups.map((p) => (
            <span
              key={p.id}
              className={`absolute -translate-x-1/2 -translate-y-1/2 font-num font-extrabold drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] ${
                p.weak ? 'text-base tracking-wide' : 'text-sm'
              }`}
              style={{ left: `${p.x}%`, top: `${p.y}%`, color: p.color }}
            >
              {p.text}
            </span>
          ))}
        </div>
      )}

      {/* Story Guidance 3D Beacon Indicator */}
      {hud.storyBeacon && !dialogueOpen && hud.factionId && (
        hud.storyBeacon.onScreen ? (
          <div
            className="fixed -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10 flex flex-col items-center"
            style={{ left: `${hud.storyBeacon.x}%`, top: `${hud.storyBeacon.y}%` }}
            aria-hidden="true"
          >
            <div className="px-2 py-0.5 rounded bg-[#1D1610]/85 border border-[#E8C060]/80 text-[10px] font-bold text-[#FFE28A] whitespace-nowrap">
              ◆ {hud.storyBeacon.label} ({hud.storyBeacon.distance}m)
            </div>
          </div>
        ) : (
          <div
            className={`fixed pointer-events-none z-10 ${
              hud.storyBeacon.direction === 'left'
                ? 'top-1/2 -translate-y-1/2 left-3'
                : hud.storyBeacon.direction === 'right'
                  ? 'top-1/2 -translate-y-1/2 right-3'
                  : 'left-1/2 -translate-x-1/2 top-24'
            }`}
            aria-hidden="true"
          >
            <div className="px-2.5 py-1 rounded-lg bg-[#1D1610]/85 border border-[#E8C060]/80 text-[10px] font-bold text-[#FFE28A] whitespace-nowrap">
              {hud.storyBeacon.direction === 'left' ? '◀ ' : ''}
              ◆ {hud.storyBeacon.label} ({hud.storyBeacon.distance}m)
              {hud.storyBeacon.direction === 'right' ? ' ▶' : ''}
            </div>
          </div>
        )
      )}

      {/* Top-Left Compact Status Cluster */}
      <div className="absolute top-4 left-4 flex flex-col gap-2 max-w-[268px]">
        <div className="parchment-dark rounded-xl px-3.5 py-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-display text-base font-bold text-[#F7EDD6] truncate">
              {mapDef.name}
              {hud.mapId === 'dungeon' ? ` B${hud.dungeonFloor}F` : ''}
            </span>
            <span className="font-num text-xs text-[#E4BE67] shrink-0">Lv.{hud.level}</span>
          </div>

          {/* Compact Academy Rank / Faction / Story line */}
          <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#E6D6B8]">
            <span className="font-bold flex items-center gap-1">
              <Crown className="w-3 h-3 text-[#E8C060]" />
              <span>
                順位 <span className="font-num text-[#FFF3CF]">{hud.academyRank}</span>/
                {hud.totalRankedStudents}位
              </span>
              <span className="text-[#C7B390] font-num">({hud.rankPoints}SP)</span>
            </span>
            {faction && (
              <span
                className="font-bold text-[10px] shrink-0"
                style={{ color: faction.color }}
              >
                {faction.shortName}
              </span>
            )}
          </div>

          {/* HP Bar */}
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-wider text-[#F0C2B8] w-6">HP</span>
            <div className="flex-1 h-2 rounded-full bg-[#3D2E27] overflow-hidden">
              <div
                className="h-full bg-[#C95848] transition-[width] duration-150"
                style={{ width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%` }}
              />
            </div>
            <span className="font-num text-xs text-[#F7EDD6] w-8 text-right">{hud.hp}</span>
          </div>

          {/* MP Bar */}
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-wider text-[#B6D9EE] w-6">MP</span>
            <div className="flex-1 h-2 rounded-full bg-[#24323D] overflow-hidden">
              <div
                className="h-full bg-[#5C9CC4] transition-[width] duration-150"
                style={{ width: `${Math.max(0, (hud.mp / hud.maxMp) * 100)}%` }}
              />
            </div>
            <span className="font-num text-xs text-[#F7EDD6] w-8 text-right">{hud.mp}</span>
          </div>

          {(hud.shieldCharges > 0 || hud.regenTimer > 0) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
              {hud.shieldCharges > 0 && (
                <div className="flex items-center gap-1 text-[#9DC1FF]">
                  <Shield className="w-3.5 h-3.5" />
                  <span>
                    {hud.justGuardTimer > 0
                      ? 'ジャストガード待機'
                      : `護壁 ${hud.shieldCharges}回`}
                  </span>
                </div>
              )}
              {hud.regenTimer > 0 && (
                <div className="flex items-center gap-1 text-[#78E5C0]">
                  <Heart className="w-3.5 h-3.5" />
                  <span>継続治癒 {hud.regenTimer.toFixed(0)}s</span>
                </div>
              )}
            </div>
          )}

          {/* Active Story Chapter + Next Guidance + Quest summary */}
          <div className="mt-2 pt-2 border-t border-[#C59B3B]/25 text-[11px] text-[#E9DFCA]">
            <p className="text-[10px] text-[#D8BE87] truncate">{hud.storyChapter.title}</p>
            <div className="mt-1 flex items-center justify-between gap-1.5 text-[10px] text-[#FFE28A]">
              <span className="truncate font-bold">◆ {hud.storyGuidance.stepLabel}</span>
              {hud.factionId &&
                hud.storyGuidance.targetMap !== hud.mapId &&
                hud.unlockedMaps.includes(hud.storyGuidance.targetMap) && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onTravelMap(hud.storyGuidance.targetMap);
                    }}
                    className="shrink-0 px-1.5 py-0.5 rounded bg-[#C59B3B]/30 hover:bg-[#C59B3B]/50 border border-[#E8C060]/70 text-[#FFF2C4] font-bold pointer-events-auto cursor-pointer"
                  >
                    {MAPS[hud.storyGuidance.targetMap].shortName}へ
                  </button>
                )}
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[#D9CEB8]">
              <span className="truncate font-medium">{mapQuest.title}</span>
              <span className="font-num text-[#E4BE67] shrink-0">
                {questProgress}/{mapQuest.targetCount}
              </span>
            </div>
          </div>
        </div>

        {/* Enemy target readout when in Dungeon combat (non-boss) */}
        {hud.nearestEnemy && hud.nearestEnemy.archetype !== 'boss' && (
          <div className="parchment-dark rounded-xl px-3.5 py-2 border-[#D46D57]/60">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#FBE9E5] truncate">
                {hud.nearestEnemy.name}
                {hud.nearestEnemy.telegraphing ? ' · 攻撃準備' : ''}
              </span>
              <span className="font-num text-[#F2B5A7] shrink-0">
                {Math.round(hud.nearestEnemy.hp)}/{hud.nearestEnemy.maxHp}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-[#3A2422] overflow-hidden">
              <div
                className="h-full bg-[#E06852] transition-[width] duration-150"
                style={{
                  width: `${Math.max(0, (hud.nearestEnemy.hp / hud.nearestEnemy.maxHp) * 100)}%`,
                }}
              />
            </div>
            <p className="mt-1 text-[10px] text-[#D9C7BC]">
              残り魔物 <span className="font-num">{hud.remainingEnemies}</span>体
              {hud.mapId === 'dungeon' && hud.remainingEnemies === 0
                ? ' · 下り階段が解放！'
                : ''}
            </p>
          </div>
        )}
      </div>

      {/* Grand Boss Health Bar (Astral Sanctum B5F) */}
      {hud.sanctumBossInfo && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 w-[min(390px,calc(100vw-260px))] hidden sm:block">
          <div
            className={`parchment-dark rounded-xl px-4 py-2 ${
              hud.sanctumBossInfo.phase2 ? 'border-[#FF607A]/80' : 'border-[#A78BFA]/70'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-display font-bold text-[#F2E9FF]">
                {hud.sanctumBossInfo.name}
                {hud.sanctumBossInfo.phase2 ? ' · 第二形態' : ''}
                {hud.sanctumBossInfo.telegraphing ? ' · 強攻撃準備！' : ''}
              </span>
              <span className="font-num text-[#D5C3FF]">
                {Math.round(hud.sanctumBossInfo.hp)}/{hud.sanctumBossInfo.maxHp}
              </span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-[#241D3B] overflow-hidden">
              <div
                className={`h-full transition-[width] duration-150 ${
                  hud.sanctumBossInfo.phase2 ? 'bg-[#FF4F6D]' : 'bg-[#A78BFA]'
                }`}
                style={{
                  width: `${Math.max(0, (hud.sanctumBossInfo.hp / hud.sanctumBossInfo.maxHp) * 100)}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Right Quick Potion & Dodge Cluster */}
      {!dialogueOpen && (
        <div className="fixed bottom-4 right-4 z-20 flex flex-wrap items-center justify-end gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onUseHpPotion();
            }}
            disabled={hud.hpPotions <= 0 || hud.hp >= hud.maxHp}
            className="parchment-dark h-9 px-2.5 rounded-lg flex items-center gap-1.5 text-[11px] font-bold hover:border-[#6CE8B2] transition-colors cursor-pointer disabled:opacity-45"
          >
            <FlaskConical className="w-3.5 h-3.5 text-[#6CE8B2]" />
            <span className="hidden sm:inline">回復薬</span>
            <span className="font-num text-[#BCEFDB]">[H]×{hud.hpPotions}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onUseMpPotion();
            }}
            disabled={hud.mpPotions <= 0 || hud.mp >= hud.maxMp}
            className="parchment-dark h-9 px-2.5 rounded-lg flex items-center gap-1.5 text-[11px] font-bold hover:border-[#A78BFA] transition-colors cursor-pointer disabled:opacity-45"
          >
            <FlaskConical className="w-3.5 h-3.5 text-[#A78BFA]" />
            <span className="hidden sm:inline">魔力薬</span>
            <span className="font-num text-[#E1D7FF]">[J]×{hud.mpPotions}</span>
          </button>

          {hud.combatActive && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onDodge();
              }}
              disabled={hud.dodgeCooldown > 0}
              className="parchment-dark h-9 px-3 rounded-lg flex items-center gap-1.5 text-[11px] font-bold hover:border-[#74E5FF] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Wind className="w-3.5 h-3.5 text-[#74E5FF]" />
              <span>{hud.dodgeCooldown > 0 ? `${hud.dodgeCooldown.toFixed(1)}s` : '回避 [F]'}</span>
            </button>
          )}
        </div>
      )}

      {/* Top-Right Compact Utility Buttons + Minimap */}
      <div className="absolute top-4 right-4 flex flex-col items-end gap-2.5">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenRanking();
            }}
            aria-label="派閥と順位表を開く"
            className="parchment-dark h-9 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-bold hover:border-[#E8C56E] transition-colors cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5 text-[#E8C060]" />
            <span className="hidden sm:inline">派閥・順位</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMaps();
            }}
            aria-label="マップ一覧を開く"
            className="parchment-dark h-9 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-bold hover:border-[#E8C56E] transition-colors cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5 text-[#E4BE67]" />
            <span className="hidden sm:inline">地図</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenQuests();
            }}
            aria-label="クエスト一覧を開く"
            className="parchment-dark h-9 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-bold hover:border-[#E8C56E] transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#E4BE67]" />
            <span className="hidden sm:inline">依頼</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.muted ? '音声をオンにする' : 'ミュートにする'}
            className="parchment-dark w-9 h-9 rounded-lg flex items-center justify-center hover:border-[#E8C56E] transition-colors cursor-pointer"
          >
            {hud.muted ? (
              <VolumeX className="w-4 h-4 text-[#D9B89C]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#E4BE67]" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="一時停止"
            className="parchment-dark w-9 h-9 rounded-lg flex items-center justify-center hover:border-[#E8C56E] transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4 text-[#F7EDD6]" />
          </button>
        </div>

        {/* Corner Minimap (renders procedural Mystery Dungeon floor grid when inside dungeon!) */}
        <div className="parchment-dark rounded-xl p-1.5 hidden sm:block" aria-hidden="true">
          <div
            className="relative rounded-lg bg-[#141112] border border-[#C59B3B]/25 overflow-hidden"
            style={{ width: MINIMAP_SIZE, height: MINIMAP_SIZE }}
          >
            {hud.dungeonCellMap && (
              <div
                className="absolute inset-0 grid"
                style={{
                  gridTemplateColumns: `repeat(${hud.dungeonCellMap.cols}, 1fr)`,
                  gridTemplateRows: `repeat(${hud.dungeonCellMap.rows}, 1fr)`,
                }}
              >
                {hud.dungeonCellMap.grid.flatMap((row, r) =>
                  row.map((cell, c) => (
                    <div
                      key={`${r}-${c}`}
                      className={cell === 1 ? 'bg-[#38465B]/90' : 'bg-transparent'}
                    />
                  )),
                )}
              </div>
            )}
            <Compass className="absolute top-1 right-1 w-3 h-3 text-[#C59B3B]/60 z-20" />
            {hud.minimapDots.map((dot, idx) => {
              const pos = projectMinimapPoint(dot.x, dot.z, hud.mapId, hud.dungeonCellMap);
              const color =
                dot.kind === 'player'
                  ? 'bg-[#FFF8E6] w-2.5 h-2.5 z-20 ring-1 ring-[#1F1A16] rounded-full'
                  : dot.kind === 'guide'
                    ? 'bg-[#FFE27A] w-2.5 h-2.5 rotate-45 z-20 ring-1 ring-[#1F1A16]'
                    : dot.kind === 'enemy'
                      ? 'bg-[#E2644F] w-2 h-2 z-10 rounded-full'
                      : dot.kind === 'stairs'
                        ? 'bg-[#C49BFF] w-2.5 h-2.5 rounded-sm z-10'
                        : dot.kind === 'chest'
                          ? 'bg-[#FFD66B] w-2 h-2 rounded-sm z-10'
                          : dot.kind === 'portal'
                            ? 'bg-[#6DBBE0] w-2 h-2 rounded-full'
                            : dot.kind === 'npc'
                              ? 'bg-[#F0C86B] w-2 h-2 rounded-full'
                              : dot.kind === 'target'
                                ? 'bg-[#73CC8A] w-2 h-2 rounded-full'
                                : 'bg-[#7A7165] w-1.5 h-1.5 rounded-full';
              return (
                <span
                  key={`${dot.kind}-${idx}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 ${color}`}
                  style={pos}
                />
              );
            })}
          </div>
          {hud.mapId === 'dungeon' && (
            <div className="mt-1 flex items-center justify-between text-[9px] text-[#C8BFA8] px-0.5">
              <span>B{hud.dungeonFloor}F</span>
              <span>■階段 □箱</span>
            </div>
          )}
        </div>
      </div>

      {/* Transient Spell Cast Banner / Notice */}
      {(hud.castBanner || hud.noticeText) && !dialogueOpen && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 max-w-[90vw]">
          {hud.castBanner && (
            <div className="parchment-dark rounded-lg px-4 py-2 text-center border-[#E6C068]">
              <p className="font-display text-base font-bold text-[#F8DF95]">
                {hud.castBanner.spellName}
              </p>
              <p className="text-xs text-[#F3ECE0]">{hud.castBanner.effectText}</p>
            </div>
          )}
          {hud.noticeText && (
            <div className="parchment-dark rounded-lg px-3.5 py-1.5 text-xs text-[#F3ECE0]">
              {hud.noticeText}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
