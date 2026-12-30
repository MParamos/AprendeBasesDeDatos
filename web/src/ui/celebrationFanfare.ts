/**
 * Local Web Audio API chime and fanfare synthesizer for star reveals.
 *
 * Loads zero external audio assets and degrades silently in muted, headless,
 * or audio-restricted browser environments.
 */

type AudioContextCtor = typeof AudioContext;

function resolveAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as Window & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function playToneSequence(
  notes: ReadonlyArray<{
    readonly freq: number;
    readonly startSec: number;
    readonly durationSec: number;
    readonly gain: number;
    readonly type: OscillatorType;
  }>,
  closeAfterMs: number,
): boolean {
  const Ctor = resolveAudioContextCtor();
  if (!Ctor) return false;

  try {
    const ctx = new Ctor();
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2800;
    filter.connect(ctx.destination);

    const baseTime = ctx.currentTime + 0.015;
    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.freq, baseTime + note.startSec);

      const t0 = baseTime + note.startSec;
      const tEnd = t0 + note.durationSec;
      gainNode.gain.setValueAtTime(0.0001, t0);
      gainNode.gain.linearRampToValueAtTime(note.gain, t0 + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, tEnd);

      osc.connect(gainNode);
      gainNode.connect(filter);
      osc.start(t0);
      osc.stop(tEnd + 0.03);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, closeAfterMs);
    return true;
  } catch {
    return false;
  }
}

/** Plays a crisp ascending chime for the 1st, 2nd, or 3rd revealed star. */
export function playStarChime(starIndex: 1 | 2 | 3): boolean {
  const freqByStar: Record<1 | 2 | 3, number> = {
    1: 523.25, // C5
    2: 659.25, // E5
    3: 783.99, // G5
  };
  return playToneSequence(
    [{ freq: freqByStar[starIndex], startSec: 0, durationSec: 0.22, gain: 0.14, type: "triangle" }],
    420,
  );
}

/** Plays a short triumphant chord upon completing a level with 3 stars. */
export function playCelebrationChord(stars: 1 | 2 | 3): boolean {
  if (stars < 3) {
    return playToneSequence(
      [
        { freq: 523.25, startSec: 0, durationSec: 0.26, gain: 0.11, type: "triangle" },
        { freq: 659.25, startSec: 0.05, durationSec: 0.3, gain: 0.11, type: "triangle" },
      ],
      650,
    );
  }
  return playToneSequence(
    [
      { freq: 523.25, startSec: 0, durationSec: 0.72, gain: 0.12, type: "triangle" },
      { freq: 659.25, startSec: 0.04, durationSec: 0.72, gain: 0.12, type: "triangle" },
      { freq: 783.99, startSec: 0.08, durationSec: 0.72, gain: 0.12, type: "triangle" },
      { freq: 1046.5, startSec: 0.12, durationSec: 0.82, gain: 0.15, type: "triangle" },
    ],
    1200,
  );
}

/** Plays a crisp metallic padlock snap followed by an ascending unlock chime. */
export function playPadlockBreakSound(): boolean {
  return playToneSequence(
    [
      { freq: 880, startSec: 0, durationSec: 0.05, gain: 0.09, type: "square" },
      { freq: 260, startSec: 0.02, durationSec: 0.08, gain: 0.12, type: "triangle" },
      { freq: 587.33, startSec: 0.08, durationSec: 0.24, gain: 0.13, type: "triangle" },
      { freq: 880, startSec: 0.16, durationSec: 0.32, gain: 0.14, type: "triangle" },
    ],
    650,
  );
}
