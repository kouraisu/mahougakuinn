import React from 'react';
import { Check, Mic, MicOff, RotateCcw } from 'lucide-react';
import { SPELLS } from '../game/worldState';
import { toHiraganaReading } from '../game/chantMatcher';
import type { SpellId, VoiceState } from '../game/types';
import { MagicCircleSvg } from './MagicCircleSvg';

interface ChantCueCardProps {
  spellIds: SpellId[];
  activeSpellId: SpellId;
  chantStep: number;
  mp: number;
  cooldowns: Partial<Record<SpellId, number>>;
  voice: VoiceState;
  contextLabel: string;
  combatActive: boolean;
  onSelectSpell: (id: SpellId) => void;
  onResetChant: () => void;
  onToggleMic: () => void;
}

export const ChantCueCard: React.FC<ChantCueCardProps> = ({
  spellIds,
  activeSpellId,
  chantStep,
  mp,
  cooldowns,
  voice,
  contextLabel,
  combatActive,
  onSelectSpell,
  onResetChant,
  onToggleMic,
}) => {
  const activeSpell = SPELLS[activeSpellId] ?? SPELLS[spellIds[0]] ?? SPELLS.lumina;
  const phrases = activeSpell.phrases;
  const totalSteps = phrases.length;
  const clampedStep = Math.max(0, Math.min(totalSteps, chantStep));
  const activePhrase = phrases[Math.min(clampedStep, totalSteps - 1)];
  const cd = cooldowns[activeSpell.id] ?? 0;
  const lowMp = mp < activeSpell.mpCost;

  return (
    <div
      className="fixed bottom-4 left-4 z-20 w-[min(320px,calc(100vw-32px))] pointer-events-auto"
      data-testid="chant-cue-card"
    >
      <div className="parchment-panel rounded-xl p-2.5 shadow-[0_6px_20px_rgba(20,14,8,0.28)]">
        {/* Compact multi-spell switcher row */}
        {spellIds.length > 1 && (
          <div className="flex flex-wrap items-center gap-1 pb-1.5 mb-1.5 border-b border-[#6E5434]/15">
            {spellIds.map((id, idx) => {
              const s = SPELLS[id];
              const isSelected = id === activeSpell.id;
              const shortLabel = s.name.includes('・') ? s.name.split('・')[1] : s.name;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={clampedStep > 0 && !isSelected}
                  onClick={() => onSelectSpell(id)}
                  title={clampedStep > 0 && !isSelected ? '詠唱中は切り替えできません（戻すボタンで解除）' : s.name}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#2B2118] text-[#F6EFE0] cursor-pointer'
                      : clampedStep > 0
                        ? 'text-[#8C7A65] opacity-40 cursor-not-allowed'
                        : 'text-[#5A442C] hover:bg-[#E7DAC0] cursor-pointer'
                  }`}
                >
                  <span className="font-num opacity-70 mr-0.5">{idx + 1}</span>
                  {shortLabel}
                </button>
              );
            })}
          </div>
        )}

        {/* Compact cue body: mini magic circle + active phrase */}
        <div className="flex items-center gap-2.5">
          <MagicCircleSvg
            step={clampedStep}
            totalSteps={totalSteps}
            color={activeSpell.color}
            size={48}
            pulseScore={voice.lastMatchScore}
          />

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1 text-[10px] text-[#705536]">
              <span className="truncate font-bold text-[#3A2B1D]">
                {combatActive ? '戦闘' : contextLabel.replace('のカンペ', '')} · {activeSpell.name.split('・')[0]}
              </span>
              <span className="font-num shrink-0">MP{activeSpell.mpCost}</span>
            </div>

            {/* Active animated clause (compact) */}
            <p
              key={`${activeSpell.id}-${clampedStep}`}
              className="mt-0.5 animate-chant-step-pop font-display text-[13px] font-bold text-[#241A12] leading-tight truncate"
            >
              {clampedStep >= totalSteps ? `${activeSpell.name}！` : `「${activePhrase.text}」`}
            </p>
            <p className="text-[10px] text-[#6B543B] truncate leading-tight mt-0.5">
              {clampedStep >= totalSteps ? '発動準備完了' : activePhrase.reading}
            </p>

            {/* Step pips + optional reset */}
            <div className="mt-1 flex items-center gap-1">
              {phrases.map((phrase, idx) => {
                const done = idx < clampedStep;
                const current = idx === clampedStep;
                return (
                  <span
                    key={`${activeSpell.id}-dot-${idx}`}
                    title={phrase.text}
                    className={`inline-flex items-center justify-center h-3 rounded-full transition-all duration-200 ${
                      done
                        ? 'w-4 bg-[#2B2118] text-[#E7C269]'
                        : current
                          ? 'w-5 border border-[#B8892B]'
                          : 'w-2.5 bg-[#D8CBB0]'
                    }`}
                    style={current ? { backgroundColor: `${activeSpell.color}55` } : undefined}
                  >
                    {done && <Check className="w-2 h-2" />}
                  </span>
                );
              })}
              {clampedStep > 0 && (
                <button
                  type="button"
                  onClick={onResetChant}
                  aria-label="詠唱段階を戻す"
                  className="ml-auto text-[#705536] hover:text-[#2B2118] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Compact voice-only action row */}
        <div className="mt-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleMic}
            aria-label={voice.listening ? '音声認識を停止' : '音声認識を開始'}
            className={`w-full h-7 px-2 rounded-md text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              voice.listening
                ? 'bg-[#A63A2E] text-[#FFF8EE]'
                : 'bg-[#E5D7BC] text-[#2B2118] hover:bg-[#D7C4A2]'
            }`}
          >
            {voice.listening ? <Mic className="w-3 h-3" /> : <MicOff className="w-3 h-3" />}
            <span>
              {cd > 0
                ? `詠唱準備中 ${cd.toFixed(1)}s`
                : lowMp
                  ? 'MP回復待ち'
                  : voice.listening
                    ? '聞き取り中…'
                    : 'マイクで詠唱'}
            </span>
          </button>
        </div>

        {/* Live voice status bar (only when active) */}
        {(voice.listening || voice.permissionError || voice.interim) && (
          <div className="mt-1.5 pt-1.5 border-t border-[#6E5434]/15 flex items-center gap-2 text-[10px] text-[#4F3B27]">
            {voice.permissionError ? (
              <span className="text-[#8E352B] truncate">{voice.permissionError}</span>
            ) : (
              <>
                <span className="flex-1 min-w-0 truncate">
                  {voice.interim || voice.transcript
                    ? `「${toHiraganaReading(voice.interim || voice.transcript)}」`
                    : 'ひらがなで詠唱判定中…'}
                </span>
                <div className="w-12 h-1 rounded-full bg-[#D8CBB0] overflow-hidden shrink-0">
                  <div
                    className="h-full transition-[width] duration-150"
                    style={{
                      width: `${Math.min(100, Math.round(voice.lastMatchScore * 100))}%`,
                      backgroundColor: activeSpell.color,
                    }}
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
