export type SoundKind =
  | 'correct'
  | 'wrong'
  | 'flip'
  | 'tick'
  | 'win'
  | 'pop'
  | 'whack'
  | 'whoosh'
  | 'coin'
  | 'combo'
  | 'countdown'
  | 'hit';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  opts: {
    type?: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    delay?: number;
    duration: number;
    volume: number;
  },
): void {
  const start = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freqStart, start);
  if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), start + opts.duration * 0.85);
  }
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.linearRampToValueAtTime(opts.volume, start + Math.min(0.015, opts.duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0008, start + opts.duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + opts.duration + 0.02);
}

export function playSound(kind: SoundKind, enabled = true, combo = 1): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const comboBoost = 1 + Math.min(Math.max(0, combo - 1), 6) * 0.06;

  switch (kind) {
    case 'correct': {
      playTone(ctx, { type: 'triangle', freqStart: 523.25 * comboBoost, duration: 0.14, volume: 0.1 });
      playTone(ctx, { type: 'sine', freqStart: 659.25 * comboBoost, delay: 0.06, duration: 0.16, volume: 0.11 });
      playTone(ctx, { type: 'sine', freqStart: 783.99 * comboBoost, delay: 0.12, duration: 0.22, volume: 0.09 });
      break;
    }
    case 'combo': {
      playTone(ctx, { type: 'sine', freqStart: 659.25 * comboBoost, duration: 0.12, volume: 0.1 });
      playTone(ctx, { type: 'triangle', freqStart: 987.77 * comboBoost, delay: 0.07, duration: 0.18, volume: 0.11 });
      playTone(ctx, { type: 'sine', freqStart: 1318.5 * comboBoost, delay: 0.14, duration: 0.25, volume: 0.08 });
      break;
    }
    case 'coin': {
      playTone(ctx, { type: 'sine', freqStart: 987.77, duration: 0.08, volume: 0.08 });
      playTone(ctx, { type: 'sine', freqStart: 1318.51, delay: 0.06, duration: 0.18, volume: 0.09 });
      break;
    }
    case 'pop': {
      playTone(ctx, { type: 'sine', freqStart: 420, freqEnd: 880, duration: 0.07, volume: 0.12 });
      playTone(ctx, { type: 'triangle', freqStart: 190, freqEnd: 90, delay: 0.01, duration: 0.08, volume: 0.08 });
      break;
    }
    case 'whack': {
      playTone(ctx, { type: 'triangle', freqStart: 280, freqEnd: 95, duration: 0.1, volume: 0.14 });
      playTone(ctx, { type: 'sine', freqStart: 540, freqEnd: 740, delay: 0.03, duration: 0.09, volume: 0.07 });
      break;
    }
    case 'whoosh': {
      playTone(ctx, { type: 'sine', freqStart: 240, freqEnd: 520, duration: 0.14, volume: 0.06 });
      break;
    }
    case 'hit':
    case 'wrong': {
      playTone(ctx, { type: 'sawtooth', freqStart: 210, freqEnd: 135, duration: 0.16, volume: 0.075 });
      playTone(ctx, { type: 'triangle', freqStart: 155, freqEnd: 110, delay: 0.08, duration: 0.2, volume: 0.08 });
      break;
    }
    case 'flip': {
      playTone(ctx, { type: 'sine', freqStart: 360, freqEnd: 520, duration: 0.07, volume: 0.06 });
      break;
    }
    case 'tick': {
      playTone(ctx, { type: 'triangle', freqStart: 860, freqEnd: 620, duration: 0.035, volume: 0.045 });
      break;
    }
    case 'countdown': {
      playTone(ctx, { type: 'sine', freqStart: 660, duration: 0.09, volume: 0.07 });
      break;
    }
    case 'win': {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        playTone(ctx, {
          type: idx === notes.length - 1 ? 'triangle' : 'sine',
          freqStart: freq,
          delay: idx * 0.09,
          duration: idx === notes.length - 1 ? 0.42 : 0.16,
          volume: 0.11,
        });
      });
      break;
    }
  }
}

export function speakText(text: string, lang: 'en' | 'ar'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'ar' ? 'ar-SA' : 'en-US';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech synthesis unavailable
  }
}
