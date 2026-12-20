/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Hand } from 'lucide-react';
import { MagicAcademyEngine } from './game/engine';
import { VoiceChantController } from './game/voice';
import { evaluateProgressiveChant, matchChantAgainstSpells } from './game/chantMatcher';
import { COMBAT_SPELL_IDS, getStoryGuidance, SPELLS, STORY_CHAPTERS } from './game/worldState';
import type { DialogueState, HudSnapshot, MapId, SpellId, VoiceState } from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { HudOverlay } from './components/HudOverlay';
import { ChantCueCard } from './components/ChantCueCard';
import {
  EndModal,
  FactionSelectModal,
  MapModal,
  PauseModal,
  QuestModal,
  RankingFactionModal,
} from './components/Modals';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  cameraMode: 'first',
  mapId: 'courtyard',
  hp: 100,
  maxHp: 100,
  mp: 100,
  maxMp: 100,
  hpPotions: 2,
  mpPotions: 1,
  shieldCharges: 0,
  shieldTimer: 0,
  justGuardTimer: 0,
  regenTimer: 0,
  dodgeCooldown: 0,
  xp: 0,
  level: 1,
  rankPoints: 0,
  academyRank: 12,
  totalRankedStudents: 12,
  factionId: null,
  factionRep: { dawn: 0, verdant: 0, astral: 0 },
  storyChapter: STORY_CHAPTERS[0],
  storyGuidance: getStoryGuidance({
    factionId: null,
    completedQuests: [],
    deepestFloor: 1,
    dungeonFloorCleared: false,
    sanctumConquered: false,
    rank: 12,
  }),
  storyBeacon: null,
  storyCleared: false,
  dungeonFloor: 1,
  deepestFloor: 1,
  dungeonCellMap: null,
  chantsCast: 0,
  enemiesDefeated: 0,
  questsProgress: {},
  completedQuests: [],
  unlockedMaps: ['courtyard', 'hall', 'training', 'library', 'greenhouse', 'dungeon'],
  nearby: null,
  activeSpellId: 'gate_open',
  chantStep: 0,
  chantTotalSteps: 3,
  castFlashColor: null,
  castFlashSpellId: null,
  combatActive: false,
  nearestEnemy: null,
  sanctumBossInfo: null,
  remainingEnemies: 0,
  dungeonSealActive: false,
  sanctumSealActive: false,
  sanctumConquered: false,
  damagePopups: [],
  spellCooldowns: {},
  castBanner: null,
  noticeText: null,
  playerYaw: 0,
  minimapDots: [],
  runStats: null,
  muted: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MagicAcademyEngine | null>(null);
  const voiceRef = useRef<VoiceChantController | null>(null);
  const contextSpellIdsRef = useRef<SpellId[]>(['gate_open']);
  const activeSpellIdRef = useRef<SpellId>('gate_open');
  const chantStepRef = useRef<number>(0);
  const lastStepAdvanceAtRef = useRef<number>(0);
  const phaseRef = useRef<HudSnapshot['phase']>('title');

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [contextSpellIds, setContextSpellIds] = useState<SpellId[]>(['gate_open']);
  const [dialogue, setDialogue] = useState<DialogueState | null>(null);
  const [openModal, setOpenModal] = useState<'none' | 'maps' | 'quests' | 'ranking'>('none');
  const [engineError, setEngineError] = useState<string | null>(null);
  const [voice, setVoice] = useState<VoiceState>({
    supported: true,
    listening: false,
    permissionError: null,
    transcript: '',
    interim: '',
    lastMatchScore: 0,
  });

  // Mount Three.js engine and Web Speech API controller once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let engine: MagicAcademyEngine;
    try {
      engine = new MagicAcademyEngine(el, {
        onHudUpdate: (snapshot) => {
          phaseRef.current = snapshot.phase;
          activeSpellIdRef.current = snapshot.activeSpellId;
          chantStepRef.current = snapshot.chantStep;
          setHud(snapshot);
        },
        onDialogueOpen: (dlg) => {
          setDialogue(dlg);
        },
        onContextSpellsChange: (ids) => {
          contextSpellIdsRef.current = ids;
          setContextSpellIds(ids);
        },
        onOpenRanking: () => {
          setOpenModal('ranking');
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err ?? 'WebGL初期化エラー');
      setEngineError(msg);
      return;
    }
    engineRef.current = engine;

    const voiceCtrl = new VoiceChantController({
      onTranscript: (finalText, interimText, alternatives) => {
        const primary = (finalText || interimText).trim();
        if (!primary) return;
        const probes = [primary, ...(alternatives ?? []).filter((a) => a && a !== primary)];

        const isTitle = phaseRef.current === 'title';
        const currentIds = isTitle
          ? (['gate_open'] as SpellId[])
          : contextSpellIdsRef.current.length > 0
            ? contextSpellIdsRef.current
            : COMBAT_SPELL_IDS;
        const activeId = isTitle
          ? 'gate_open'
          : currentIds.includes(activeSpellIdRef.current)
            ? activeSpellIdRef.current
            : currentIds[0];
        const activeSpell = SPELLS[activeId] ?? SPELLS.lumina;
        const currentStep = chantStepRef.current;

        // Evaluate all ASR alternatives and pick the best progressive chant match
        let bestEval = evaluateProgressiveChant(primary, activeSpell, currentStep);
        for (let i = 1; i < probes.length; i++) {
          const cand = evaluateProgressiveChant(probes[i], activeSpell, currentStep);
          const candBetter =
            (cand.completed && !bestEval.completed) ||
            (cand.completed === bestEval.completed && cand.advancedCount > bestEval.advancedCount) ||
            (cand.completed === bestEval.completed &&
              cand.advancedCount === bestEval.advancedCount &&
              cand.stepScore > bestEval.stepScore);
          if (candBetter) bestEval = cand;
        }
        let bestScore = bestEval.stepScore;

        // Interim speech updates ONLY the live preview and charging meter — never advance mid-sentence
        const isFinal = Boolean(finalText);
        if (!isFinal) {
          setVoice((prev) => ({
            ...prev,
            interim: interimText,
            lastMatchScore: Math.min(0.95, bestScore),
          }));
          return;
        }

        // Prevent rapid duplicate final chunks from skipping a clause back-to-back
        const now = performance.now();
        if (now - lastStepAdvanceAtRef.current < 500) {
          setVoice((prev) => ({
            ...prev,
            transcript: finalText,
            interim: '',
          }));
          return;
        }

        if (bestEval.completed) {
          lastStepAdvanceAtRef.current = now;
          chantStepRef.current = 0;
          if (isTitle) {
            engine.startGame(true);
          } else {
            engine.castSpell(activeSpell.id);
          }
          setVoice((prev) => ({
            ...prev,
            transcript: finalText,
            interim: '',
            lastMatchScore: 0,
          }));
          return;
        }

        if (bestEval.advancedCount > 0) {
          const nextStep = Math.min(activeSpell.phrases.length, bestEval.nextStep);
          lastStepAdvanceAtRef.current = now;
          chantStepRef.current = nextStep;
          engine.setChantStep(nextStep, true);
          setVoice((prev) => ({
            ...prev,
            transcript: finalText,
            interim: '',
            lastMatchScore: 0,
          }));
          return;
        }

        // Cross-spell quick voice switching only on finalized speech when starting from step 0
        if (!isTitle && currentStep === 0 && currentIds.length > 1) {
          const candidates = currentIds.map((id) => SPELLS[id]).filter(Boolean);
          for (const p of probes) {
            const sw = matchChantAgainstSpells(p, candidates, 0.8);
            bestScore = Math.max(bestScore, sw.score);
            if (sw.isCastable && sw.spellId && sw.spellId !== activeSpell.id) {
              lastStepAdvanceAtRef.current = now;
              chantStepRef.current = 0;
              engine.castSpell(sw.spellId);
              setVoice((prev) => ({
                ...prev,
                transcript: finalText,
                interim: '',
                lastMatchScore: 0,
              }));
              return;
            }
          }
        }

        setVoice((prev) => ({
          ...prev,
          transcript: finalText,
          interim: '',
          lastMatchScore: bestScore,
        }));
      },
      onStatusChange: (listening, error) => {
        setVoice((prev) => ({
          ...prev,
          listening,
          permissionError: error,
        }));
      },
    });
    voiceRef.current = voiceCtrl;
    setVoice((prev) => ({ ...prev, supported: voiceCtrl.supported }));

    return () => {
      voiceCtrl.dispose();
      engine.dispose();
      voiceRef.current = null;
      engineRef.current = null;
    };
  }, []);

  const needsInitialFaction = hud.phase === 'playing' && hud.factionId === null;

  useEffect(() => {
    engineRef.current?.setInputLocked(needsInitialFaction);
  }, [needsInitialFaction]);

  const toggleMic = useCallback(() => {
    voiceRef.current?.toggle();
  }, []);

  const handleResetChant = useCallback(() => {
    chantStepRef.current = 0;
    engineRef.current?.resetChantStep();
  }, []);

  const handleSelectMap = useCallback((mapId: MapId) => {
    setOpenModal('none');
    engineRef.current?.travelToMap(mapId);
  }, []);

  const handleAdvanceDialogue = useCallback(() => {
    setDialogue((prev) => {
      if (!prev) return null;
      if (prev.lineIndex < prev.lines.length - 1) {
        return { ...prev, lineIndex: prev.lineIndex + 1 };
      }
      engineRef.current?.setDialogueOpen(false);
      return null;
    });
  }, []);

  const handleCloseDialogue = useCallback(() => {
    engineRef.current?.setDialogueOpen(false);
    setDialogue(null);
  }, []);

  const contextLabel = hud.nearby && hud.nearby.spellIds.length > 0 && !hud.nearby.completed
    ? `${hud.nearby.name}のカンペ`
    : '詠唱カンペ';

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#1F1A16]">
      {/* Isolated WebGL canvas host */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" data-testid="academy-canvas" />

      {engineError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A16] p-6">
          <div className="parchment-panel max-w-md w-full rounded-2xl p-6 text-center">
            <h1 className="font-display text-xl font-bold text-[#2B2118]">
              3D画面を起動できませんでした
            </h1>
            <p className="mt-2 text-xs text-[#5E4932] leading-relaxed">
              このブラウザまたは端末で WebGL が無効になっている可能性があります。
              Google Chrome / Microsoft Edge 最新版で、ハードウェアアクセラレーションを有効にしてお試しください。
            </p>
            <p className="mt-3 rounded-lg bg-[#EAE0CA] p-2 text-[11px] font-mono text-[#6B543B] break-all">
              {engineError}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 w-full py-2.5 rounded-lg bg-[#B8892B] hover:bg-[#9E7320] text-[#FFFDF7] font-bold text-sm cursor-pointer"
            >
              再読み込みする
            </button>
          </div>
        </div>
      )}

      {/* Distinct per-spell screen-edge cast flash (no backdrop-filter) */}
      {hud.castFlashColor && (
        <div
          key={`${hud.chantsCast}-${hud.castFlashSpellId ?? hud.castFlashColor}`}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 animate-cast-edge-flash"
          style={
            hud.castFlashSpellId === 'radiance'
              ? {
                  background: `radial-gradient(circle at 50% 50%, ${hud.castFlashColor}55 0%, ${hud.castFlashColor}38 50%, ${hud.castFlashColor}88 100%)`,
                }
              : hud.castFlashSpellId === 'shield'
                ? {
                    boxShadow: `inset 0 0 0 6px ${hud.castFlashColor}aa, inset 0 0 64px ${hud.castFlashColor}66`,
                  }
                : hud.castFlashSpellId === 'heal' || hud.castFlashSpellId === 'aqua'
                  ? {
                      background: `radial-gradient(circle at 50% 78%, ${hud.castFlashColor}44 0%, transparent 58%, ${hud.castFlashColor}66 100%)`,
                    }
                  : hud.castFlashSpellId === 'ignis'
                    ? {
                        background: `radial-gradient(circle at 50% 50%, transparent 35%, ${hud.castFlashColor}77 88%, #ff3b1f99 100%)`,
                      }
                    : hud.castFlashSpellId === 'tempest'
                      ? {
                          boxShadow: `inset 0 0 0 5px #d4f7ffaa, inset 0 0 72px ${hud.castFlashColor}88`,
                          background: `linear-gradient(155deg, ${hud.castFlashColor}55 0%, transparent 38%, transparent 62%, #fff59e44 100%)`,
                        }
                      : hud.castFlashSpellId === 'mana_surge'
                        ? {
                            background: `radial-gradient(circle at 50% 62%, #e9dcff55 0%, ${hud.castFlashColor}44 55%, #4c1d9566 100%)`,
                          }
                        : hud.castFlashSpellId === 'levi'
                          ? {
                              background: `linear-gradient(125deg, ${hud.castFlashColor}55 0%, transparent 40%, transparent 60%, ${hud.castFlashColor}55 100%)`,
                            }
                          : hud.castFlashSpellId === 'flora'
                            ? {
                                background: `radial-gradient(circle at 50% 85%, ${hud.castFlashColor}55 0%, transparent 55%, ${hud.castFlashColor}55 100%)`,
                              }
                            : {
                                background: `radial-gradient(circle at 50% 50%, transparent 42%, ${hud.castFlashColor}66 100%)`,
                              }
          }
        />
      )}

      {hud.phase === 'title' && (
        <TitleScreen
          voice={voice}
          chantStep={hud.chantStep}
          onToggleMic={toggleMic}
          onResetChant={handleResetChant}
        />
      )}

      {hud.phase === 'playing' && (
        <>
          <HudOverlay
            hud={hud}
            dialogueOpen={Boolean(dialogue) || needsInitialFaction || openModal !== 'none'}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onPause={() => engineRef.current?.setPaused(true)}
            onOpenMaps={() => setOpenModal('maps')}
            onOpenQuests={() => setOpenModal('quests')}
            onOpenRanking={() => setOpenModal('ranking')}
            onTravelMap={handleSelectMap}
            onDodge={() => engineRef.current?.dodge()}
            onUseHpPotion={() => engineRef.current?.useHpPotion()}
            onUseMpPotion={() => engineRef.current?.useMpPotion()}
          />

          {/* Compact bottom-left Chant Cue Card */}
          {openModal === 'none' && !dialogue && !needsInitialFaction && (
            <ChantCueCard
              spellIds={contextSpellIds}
              activeSpellId={hud.activeSpellId}
              chantStep={hud.chantStep}
              mp={hud.mp}
              cooldowns={hud.spellCooldowns}
              voice={voice}
              contextLabel={contextLabel}
              combatActive={hud.combatActive}
              onSelectSpell={(id) => engineRef.current?.setActiveSpell(id)}
              onResetChant={handleResetChant}
              onToggleMic={toggleMic}
            />
          )}

          {/* Everyday prompt / dialogue stays neatly centered without blocking view */}
          {openModal === 'none' &&
            !needsInitialFaction &&
            (dialogue || (hud.nearby && hud.nearby.everydayActionLabel)) && (
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 w-[min(480px,calc(100vw-32px))] pointer-events-none">
              {dialogue && (
                <div className="parchment-panel w-full rounded-xl p-4 pointer-events-auto">
                  <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-[#6E5434]/20">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-lg font-bold text-[#2B2118]">
                        {dialogue.speaker}
                      </span>
                      <span className="text-xs text-[#735A3C]">{dialogue.role}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCloseDialogue}
                      className="text-xs font-medium text-[#705536] hover:text-[#2B2118] cursor-pointer"
                    >
                      閉じる
                    </button>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#2B2118]">
                    {dialogue.lines[dialogue.lineIndex]}
                  </p>
                  {dialogue.questHint && dialogue.lineIndex === dialogue.lines.length - 1 && (
                    <p className="mt-2 text-xs font-bold text-[#8A5D18]">
                      目標: {dialogue.questHint}
                    </p>
                  )}
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={handleAdvanceDialogue}
                      className="px-4 py-1.5 rounded-lg bg-[#2B2118] text-[#F6EFE0] text-xs font-bold hover:bg-[#443326] transition-colors cursor-pointer"
                    >
                      {dialogue.lineIndex < dialogue.lines.length - 1 ? 'つづきを読む' : 'わかった'}
                    </button>
                  </div>
                </div>
              )}

              {hud.nearby && hud.nearby.everydayActionLabel && !dialogue && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerEverydayAction()}
                  className="parchment-dark px-4 py-2 rounded-lg flex items-center gap-2 text-xs font-bold hover:border-[#F0CB72] transition-colors cursor-pointer pointer-events-auto"
                >
                  <Hand className="w-3.5 h-3.5 text-[#E4BE67]" />
                  <span className="font-num text-[#E4BE67]">[E]</span>
                  <span>
                    {hud.nearby.name} · {hud.nearby.everydayActionLabel}
                  </span>
                </button>
              )}
            </div>
          )}
        </>
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.setPaused(false)}
          onRestart={() => engineRef.current?.restartRun()}
          onGoCourtyard={() => {
            setOpenModal('none');
            engineRef.current?.travelToMap('courtyard');
          }}
          onTitle={() => {
            setOpenModal('none');
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {hud.phase === 'gameover' && (
        <EndModal
          hud={hud}
          onRetry={() => engineRef.current?.restartRun()}
          onCourtyard={() => engineRef.current?.travelToMap('courtyard')}
        />
      )}

      {openModal === 'maps' && hud.phase === 'playing' && !needsInitialFaction && (
        <MapModal
          currentMap={hud.mapId}
          recommendedMapId={hud.storyGuidance.targetMap}
          unlockedMaps={hud.unlockedMaps}
          onSelect={handleSelectMap}
          onClose={() => setOpenModal('none')}
        />
      )}

      {openModal === 'quests' && hud.phase === 'playing' && !needsInitialFaction && (
        <QuestModal
          hud={hud}
          onTravel={handleSelectMap}
          onClose={() => setOpenModal('none')}
        />
      )}

      {openModal === 'ranking' && hud.phase === 'playing' && !needsInitialFaction && (
        <RankingFactionModal
          hud={hud}
          onJoinFaction={(fid) => engineRef.current?.joinFaction(fid)}
          onClose={() => setOpenModal('none')}
        />
      )}

      {needsInitialFaction && (
        <FactionSelectModal onConfirm={(fid) => engineRef.current?.joinFaction(fid)} />
      )}
    </main>
  );
}
