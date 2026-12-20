import type { SpellElement } from './types';

export type BgmZone = 'campus' | 'library' | 'hall' | 'dungeon' | 'boss';

export class AcademyAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmZone: BgmZone | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopBgmLoop();
    } else if (this.bgmZone) {
      this.startBgmLoop();
    }
  }

  public setBgmZone(zone: BgmZone) {
    if (this.bgmZone === zone && this.bgmTimer !== null) return;
    this.bgmZone = zone;
    this.bgmStep = 0;
    this.stopBgmLoop();
    if (!this.muted && this.ctx && this.ctx.state === 'running') {
      this.startBgmLoop();
    }
  }

  private stopBgmLoop() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private startBgmLoop() {
    if (this.bgmTimer !== null || this.muted || typeof window === 'undefined') return;
    const patterns: Record<BgmZone, { ms: number; notes: number[]; bass: number[]; type: OscillatorType; vol: number }> = {
      campus: {
        ms: 680,
        notes: [392, 494, 587, 784, 659, 587, 494, 440],
        bass: [196, 196, 220, 220],
        type: 'triangle',
        vol: 0.018,
      },
      hall: {
        ms: 720,
        notes: [330, 392, 523, 659, 587, 494, 523, 392],
        bass: [130, 146, 165, 196],
        type: 'triangle',
        vol: 0.018,
      },
      library: {
        ms: 820,
        notes: [293, 349, 440, 523, 440, 392, 349, 330],
        bass: [146, 130, 110, 130],
        type: 'sine',
        vol: 0.016,
      },
      dungeon: {
        ms: 560,
        notes: [220, 261, 246, 196, 220, 293, 261, 207],
        bass: [110, 98, 87, 98],
        type: 'triangle',
        vol: 0.015,
      },
      boss: {
        ms: 360,
        notes: [220, 261, 330, 261, 246, 311, 392, 311],
        bass: [110, 110, 98, 123],
        type: 'sawtooth',
        vol: 0.011,
      },
    };
    const p = patterns[this.bgmZone ?? 'campus'];
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const n = p.notes[this.bgmStep % p.notes.length];
      this.playTone(n, (p.ms / 1000) * 1.15, p.type, p.vol, 0);
      if (this.bgmStep % 2 === 0) {
        const b = p.bass[(this.bgmStep >> 1) % p.bass.length];
        this.playTone(b, (p.ms / 1000) * 2.1, 'sine', p.vol * 0.85, 0);
      }
      this.bgmStep += 1;
    }, p.ms);
  }

  public isMuted() {
    return this.muted;
  }

  public unlock() {
    this.ensureContext();
    if (this.bgmZone && this.bgmTimer === null && !this.muted) {
      this.startBgmLoop();
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    delay = 0,
    endFreq?: number,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playFootstep(indoor = false) {
    const jitter = 0.92 + Math.random() * 0.16;
    this.playTone(indoor ? 160 * jitter : 120 * jitter, 0.06, 'triangle', 0.025, 0, 65);
  }

  public playJump() {
    this.playTone(220, 0.14, 'sine', 0.05, 0, 420);
  }

  public playInteract() {
    this.playTone(523, 0.09, 'sine', 0.06, 0);
    this.playTone(659, 0.12, 'sine', 0.05, 0.05);
  }

  public playPortal() {
    const notes = [392, 494, 587, 784];
    notes.forEach((n, idx) => this.playTone(n, 0.35, 'triangle', 0.05, idx * 0.06));
  }

  public playChantStep(stepIndex: number) {
    const scale = [392, 494, 587, 784, 988];
    const base = scale[Math.min(scale.length - 1, Math.max(0, stepIndex))];
    this.playTone(base, 0.28, 'sine', 0.065, 0);
    this.playTone(base * 1.5, 0.36, 'triangle', 0.04, 0.05);
  }

  public playSpellById(spellId: string, element: SpellElement) {
    switch (spellId) {
      case 'gate_open':
        // Majestic royal clocktower chime arpeggio
        [392, 523, 659, 784, 1046, 1318].forEach((n, i) =>
          this.playTone(n, 0.65, 'sine', 0.068, i * 0.06),
        );
        this.playTone(196, 0.85, 'triangle', 0.04, 0.04);
        break;
      case 'lumina':
        // Gentle warm lantern starlight bell
        [659, 988, 1318].forEach((n, i) =>
          this.playTone(n, 0.45, 'sine', 0.055, i * 0.065),
        );
        break;
      case 'flora':
        // Harp-like ascending nature pluck
        [440, 554, 659, 880, 1108].forEach((n, i) =>
          this.playTone(n, 0.4, 'triangle', 0.048, i * 0.055),
        );
        break;
      case 'levi':
        // Breezy swirling wind whoosh
        this.playTone(320, 0.34, 'sine', 0.045, 0, 860);
        this.playTone(540, 0.36, 'triangle', 0.036, 0.07, 1120);
        this.playTone(760, 0.28, 'sine', 0.032, 0.14, 1320);
        break;
      case 'unlock':
        // Crisp metallic rune-key release
        [587, 880, 1175, 1480].forEach((n, i) =>
          this.playTone(n, 0.28, 'triangle', 0.058, i * 0.055),
        );
        this.playTone(293, 0.22, 'square', 0.025, 0.01, 587);
        break;
      case 'aqua':
        // Bubbling water cascade into cauldron
        this.playTone(480, 0.18, 'sine', 0.055, 0, 760);
        this.playTone(620, 0.22, 'sine', 0.052, 0.08, 980);
        this.playTone(520, 0.24, 'sine', 0.05, 0.16, 860);
        this.playTone(740, 0.32, 'sine', 0.045, 0.22, 1180);
        break;
      case 'ignis':
        // Punchy blaze burst
        this.playTone(190, 0.28, 'sawtooth', 0.058, 0, 82);
        this.playTone(380, 0.2, 'triangle', 0.052, 0.02, 140);
        this.playTone(620, 0.12, 'sawtooth', 0.028, 0.03, 220);
        break;
      case 'tempest':
        // Crisp crackling chain-lightning lance
        this.playTone(1320, 0.08, 'sawtooth', 0.05, 0, 260);
        this.playTone(880, 0.14, 'square', 0.038, 0.04, 180);
        this.playTone(1680, 0.11, 'sawtooth', 0.042, 0.09, 320);
        this.playTone(140, 0.28, 'triangle', 0.06, 0.05, 58);
        break;
      case 'radiance':
        // Grand radiant celestial nova chord
        [523, 784, 1046, 1318, 1568].forEach((n, i) =>
          this.playTone(n, 0.62, 'triangle', 0.068, i * 0.035),
        );
        this.playTone(130, 0.4, 'sawtooth', 0.032, 0, 65);
        break;
      case 'heal':
        // Soothing seafoam major-7th swell
        [392, 494, 587, 740, 784].forEach((n, i) =>
          this.playTone(n, 0.65, 'sine', 0.048, i * 0.07),
        );
        break;
      case 'shield':
        // Resonant crystalline barrier lock-in
        [330, 494, 659].forEach((n) => this.playTone(n, 0.5, 'triangle', 0.05, 0));
        this.playTone(988, 0.38, 'sine', 0.042, 0.04, 1046);
        break;
      case 'mana_surge':
        // Ascending crystalline starlight MP surge
        [330, 440, 554, 659, 880, 1108, 1318].forEach((n, i) =>
          this.playTone(n, 0.42, 'sine', 0.048, i * 0.045),
        );
        break;
      default:
        this.playSpell(element);
    }
  }

  public playJustGuard() {
    // Bright metallic counter-parry chime
    this.playTone(880, 0.14, 'triangle', 0.075, 0, 1760);
    this.playTone(1318, 0.38, 'sine', 0.068, 0.02);
    this.playTone(1975, 0.45, 'sine', 0.05, 0.04);
  }

  public playDodge() {
    // Soft quick dash whoosh
    this.playTone(420, 0.12, 'sine', 0.042, 0, 160);
    this.playTone(260, 0.14, 'triangle', 0.032, 0.02, 520);
  }

  public playPickup() {
    this.playTone(659, 0.1, 'sine', 0.048, 0);
    this.playTone(988, 0.18, 'sine', 0.048, 0.05);
  }

  public playSpell(element: SpellElement) {
    switch (element) {
      case 'star':
        [523, 659, 784, 1046, 1318].forEach((n, i) =>
          this.playTone(n, 0.5, 'sine', 0.065, i * 0.065),
        );
        break;
      case 'light':
        [659, 880, 1175].forEach((n, i) =>
          this.playTone(n, 0.36, 'sine', 0.06, i * 0.045),
        );
        break;
      case 'flora':
        [440, 554, 659, 880].forEach((n, i) =>
          this.playTone(n, 0.38, 'triangle', 0.05, i * 0.055),
        );
        break;
      case 'wind':
        this.playTone(360, 0.28, 'sine', 0.045, 0, 740);
        this.playTone(580, 0.32, 'triangle', 0.04, 0.08, 920);
        break;
      case 'key':
        [587, 740, 880, 1175].forEach((n, i) =>
          this.playTone(n, 0.3, 'triangle', 0.06, i * 0.06),
        );
        break;
      case 'water':
        this.playTone(520, 0.16, 'sine', 0.055, 0, 760);
        this.playTone(680, 0.22, 'sine', 0.05, 0.07, 940);
        this.playTone(460, 0.26, 'sine', 0.045, 0.14, 680);
        break;
      case 'fire':
        this.playTone(220, 0.24, 'sawtooth', 0.045, 0, 95);
        this.playTone(440, 0.18, 'triangle', 0.05, 0.02, 180);
        break;
      case 'lightning':
        this.playTone(1180, 0.12, 'sawtooth', 0.045, 0, 240);
        this.playTone(160, 0.24, 'triangle', 0.05, 0.04, 64);
        break;
      case 'ward':
        [392, 523, 659].forEach((n) => this.playTone(n, 0.42, 'sine', 0.05, 0));
        break;
    }
  }

  public playHit(heavy = false) {
    if (heavy) {
      this.playTone(150, 0.2, 'sawtooth', 0.07, 0, 52);
      this.playTone(260, 0.12, 'triangle', 0.05, 0, 90);
    } else {
      this.playTone(210, 0.11, 'triangle', 0.055, 0, 88);
    }
  }

  public playEnemyTelegraph() {
    this.playTone(260, 0.28, 'sine', 0.04, 0, 480);
  }

  public playQuestComplete() {
    [523, 659, 784, 1046].forEach((n, i) =>
      this.playTone(n, 0.42, 'triangle', 0.07, i * 0.08),
    );
  }

  public playVictory() {
    [392, 523, 659, 784, 1046].forEach((n, i) =>
      this.playTone(n, 0.65, 'triangle', 0.08, i * 0.1),
    );
  }

  public playDefeat() {
    [330, 294, 247, 196].forEach((n, i) =>
      this.playTone(n, 0.55, 'sine', 0.07, i * 0.12),
    );
  }

  public playChest() {
    [523, 659, 784, 1046, 1318].forEach((n, i) =>
      this.playTone(n, 0.35, 'triangle', 0.06, i * 0.055),
    );
  }

  public playStairs() {
    [330, 392, 494, 587, 659].forEach((n, i) =>
      this.playTone(n, 0.3, 'sine', 0.055, i * 0.06),
    );
  }

  public playPotion() {
    this.playTone(440, 0.14, 'sine', 0.055, 0, 740);
    this.playTone(659, 0.22, 'sine', 0.052, 0.08, 1046);
  }

  public playLevelUp() {
    [523, 659, 784, 1046, 1318, 1568].forEach((n, i) =>
      this.playTone(n, 0.45, 'triangle', 0.072, i * 0.06),
    );
  }

  public playBossPhase2() {
    this.playTone(130, 0.55, 'sawtooth', 0.075, 0, 65);
    this.playTone(260, 0.45, 'sawtooth', 0.05, 0.08, 110);
    this.playTone(523, 0.38, 'triangle', 0.05, 0.16, 220);
  }

  public dispose() {
    this.stopBgmLoop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
