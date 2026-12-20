interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onresult: ((ev: {
    resultIndex: number;
    results: ArrayLike<{
      isFinal: boolean;
      length: number;
      [idx: number]: { transcript: string };
    }>;
  }) => void) | null;
}

export interface VoiceCallbacks {
  onTranscript: (finalText: string, interimText: string, alternatives?: string[]) => void;
  onStatusChange: (listening: boolean, error: string | null) => void;
}

function getSpeechCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export class VoiceChantController {
  private recognition: SpeechRecognitionLike | null = null;
  private wantedListening = false;
  private active = false;
  private callbacks: VoiceCallbacks;

  public readonly supported: boolean;

  constructor(callbacks: VoiceCallbacks) {
    this.callbacks = callbacks;
    this.supported = Boolean(getSpeechCtor());
  }

  public start() {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      this.callbacks.onStatusChange(
        false,
        '音声認識には HTTPS 環境または localhost が必要です（GitHub Pages ではHTTPSで動作します）。',
      );
      return;
    }
    if (!this.supported) {
      this.callbacks.onStatusChange(
        false,
        'このブラウザは音声認識に未対応です。Google Chrome または Microsoft Edge をご利用ください。',
      );
      return;
    }
    this.wantedListening = true;
    if (this.active) return;

    const Ctor = getSpeechCtor()!;
    const rec = new Ctor();
    rec.lang = 'ja-JP';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;

    rec.onstart = () => {
      this.active = true;
      this.callbacks.onStatusChange(true, null);
    };

    rec.onresult = (ev) => {
      let interim = '';
      let finalChunk = '';
      const altSet: string[] = [];
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const primary = res[0]?.transcript ?? '';
        for (let a = 0; a < res.length; a++) {
          const t = res[a]?.transcript?.trim();
          if (t && !altSet.includes(t)) altSet.push(t);
        }
        if (res.isFinal) finalChunk += primary;
        else interim += primary;
      }
      this.callbacks.onTranscript(finalChunk.trim(), interim.trim(), altSet);
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        this.wantedListening = false;
        this.active = false;
        this.callbacks.onStatusChange(
          false,
          'マイクの許可が必要です。ブラウザのアドレスバーからマイクを許可してください。',
        );
      } else if (ev.error === 'audio-capture') {
        this.wantedListening = false;
        this.active = false;
        this.callbacks.onStatusChange(false, 'マイクが見つかりません。接続状況を確認してください。');
      }
      // ignore 'no-speech' and 'aborted' transient states
    };

    rec.onend = () => {
      this.active = false;
      if (this.wantedListening) {
        window.setTimeout(() => {
          if (this.wantedListening && !this.active) {
            try {
              rec.start();
            } catch {
              this.callbacks.onStatusChange(false, null);
            }
          }
        }, 250);
      } else {
        this.callbacks.onStatusChange(false, null);
      }
    };

    this.recognition = rec;
    try {
      rec.start();
    } catch {
      this.callbacks.onStatusChange(false, null);
    }
  }

  public stop() {
    this.wantedListening = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    this.active = false;
    this.callbacks.onStatusChange(false, null);
  }

  public toggle(): boolean {
    if (this.wantedListening) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }

  public dispose() {
    this.stop();
  }
}
