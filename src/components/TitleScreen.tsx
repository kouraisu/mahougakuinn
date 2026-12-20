import React from 'react';
import { Check, Mic, MicOff, RotateCcw } from 'lucide-react';
import { SPELLS } from '../game/worldState';
import { toHiraganaReading } from '../game/chantMatcher';
import type { VoiceState } from '../game/types';
import { MagicCircleSvg } from './MagicCircleSvg';

interface TitleScreenProps {
  voice: VoiceState;
  chantStep: number;
  onToggleMic: () => void;
  onResetChant: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  voice,
  chantStep,
  onToggleMic,
  onResetChant,
}) => {
  const openingSpell = SPELLS.gate_open;
  const phrases = openingSpell.phrases;
  const totalSteps = phrases.length;
  const clampedStep = Math.max(0, Math.min(totalSteps, chantStep));
  const activePhrase = phrases[Math.min(clampedStep, totalSteps - 1)];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 pointer-events-none">
      {/* Upper-left crest & title positioned over sky negative space */}
      <div className="max-w-lg pointer-events-auto">
        <div className="flex items-center gap-4">
          <svg
            viewBox="0 0 64 64"
            className="w-14 h-14 shrink-0 drop-shadow-[0_4px_10px_rgba(20,14,8,0.45)]"
            aria-hidden="true"
          >
            <circle cx="32" cy="32" r="28" fill="#2A241E" fillOpacity="0.88" stroke="#D4AA4C" strokeWidth="2.5" />
            <circle cx="32" cy="32" r="22" fill="none" stroke="#E8C97A" strokeWidth="1" strokeOpacity="0.6" />
            <path
              d="M32 10 L36.8 25.2 L52 30 L36.8 34.8 L32 50 L27.2 34.8 L12 30 L27.2 25.2 Z"
              fill="#E5BF60"
            />
            <circle cx="32" cy="30" r="4.5" fill="#2A241E" />
          </svg>
          <div>
            <h1 className="font-display text-4xl md:text-5xl font-bold tracking-wider text-[#FFF8EA] text-stroke-dark">
              星灯の魔導学院
            </h1>
            <p className="mt-1 text-sm md:text-base font-medium text-[#F5E8C8] text-shadow-soft">
              声で詠唱し、学園の日常と遺跡の試練をめぐる物語
            </p>
          </div>
        </div>
      </div>

      {/* Bottom progressive opening-chant cue card (zero text input) */}
      <div className="flex flex-col items-center gap-3 w-full">
        <div className="parchment-panel w-full max-w-2xl rounded-xl p-5 pointer-events-auto">
          <div className="flex items-center gap-4">
            <MagicCircleSvg
              step={clampedStep}
              totalSteps={totalSteps}
              color={openingSpell.color}
              size={84}
              pulseScore={voice.lastMatchScore}
            />

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium tracking-wide text-[#755A3B]">
                  開門の詠唱 · 節ごとに魔法陣が完成していきます
                </p>
                {clampedStep > 0 && (
                  <button
                    type="button"
                    onClick={onResetChant}
                    aria-label="詠唱を最初からやり直す"
                    className="flex items-center gap-1 text-[11px] font-medium text-[#755A3B] hover:text-[#2B2118] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>やり直す</span>
                  </button>
                )}
              </div>

              {/* Animated progressive 3-clause cue strip */}
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                {phrases.map((phrase, idx) => {
                  const done = idx < clampedStep;
                  const current = idx === clampedStep;
                  return (
                    <span
                      key={phrase.text}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-all duration-300 ${
                        done
                          ? 'bg-[#2B2118] text-[#E7C269] text-xs font-bold'
                          : current
                            ? 'animate-chant-step-pop bg-[#F4DFAC] border border-[#B8892B] text-[#241A12] font-display text-lg md:text-xl font-bold shadow-[0_2px_10px_rgba(184,137,43,0.22)]'
                            : 'bg-[#E9DEC8]/75 text-[#8A755B] text-xs font-medium opacity-75'
                      }`}
                    >
                      {done && <Check className="w-3.5 h-3.5 shrink-0" />}
                      <span>{phrase.text}</span>
                    </span>
                  );
                })}
              </div>

              {/* Reading guide for active clause */}
              <p className="mt-1.5 text-xs text-[#6B543B]">
                {clampedStep >= totalSteps
                  ? '魔法陣が完成しました — 扉が開きます！'
                  : `次の読み: ${activePhrase.reading}`}
              </p>
            </div>
          </div>

          {/* Live voice recognition bar */}
          {(voice.listening || voice.transcript || voice.interim || voice.permissionError) && (
            <div className="mt-3 pt-2.5 border-t border-[#6E5434]/15 text-xs text-[#4F3B27]">
              {voice.permissionError ? (
                <p className="text-[#8E352B]">{voice.permissionError}</p>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate">
                      ひらがな判定:{' '}
                      {voice.interim || voice.transcript
                        ? `「${toHiraganaReading(voice.interim || voice.transcript)}」`
                        : 'マイクに向かって節ごとに唱えてください…'}
                    </span>
                    <span className="font-num shrink-0 text-[#7A5B26]">
                      {Math.round(voice.lastMatchScore * 100)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#D8CBB0] overflow-hidden">
                    <div
                      className="h-full bg-[#C59B3B] transition-[width] duration-150"
                      style={{ width: `${Math.min(100, Math.round(voice.lastMatchScore * 100))}%` }}
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* Voice-only opening chant trigger */}
          <div className="mt-4 flex items-center justify-end">
            <button
              type="button"
              onClick={onToggleMic}
              aria-label={voice.listening ? '音声認識を停止' : 'マイクで詠唱を聞き取る'}
              className={`w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                voice.listening
                  ? 'bg-[#A63A2E] text-[#FFF8EE]'
                  : 'bg-[#B8892B] hover:bg-[#9E7320] text-[#FFFDF7]'
              }`}
            >
              {voice.listening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span>{voice.listening ? '聞き取り中…（声で開門）' : 'マイクで詠唱して開門する'}</span>
            </button>
          </div>
        </div>

        {/* Single flat inline control hint */}
        <p className="text-xs font-medium text-[#F7EEDB] bg-[#1F1812]/72 px-4 py-1.5 rounded-md tracking-wide">
          WASD 移動 · F 回避 · Shift 走る · Space ジャンプ · E 日常行動 · Esc 一時停止
        </p>
      </div>
    </div>
  );
};
