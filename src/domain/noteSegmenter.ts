// Read → Sing: turns a stream of live pitch readings into a sequence of sung notes.
//
// A note stays open while you sing it, so you can slide or adjust onto the pitch. It ends when
// you stop or take a breath (SEGMENT_BREAK_MS of quiet), or, at the stricter levels, when you
// hold a clearly different pitch for a while (a legato step to the next note). The pitch that
// counts comes from the settled end of the note, so a scoop at the start doesn't count against
// you; how long you took to settle is reported separately.

import type { LiveState } from './pitch';

export type Strictness = 'relaxed' | 'standard' | 'strict';
export const STRICTNESS_LEVELS: readonly Strictness[] = ['relaxed', 'standard', 'strict'];

export interface StrictnessRules {
  label: string;
  description: string;
  /** ± cents an interval may be off and still count. */
  toleranceCents: number;
  /** Taking longer than this to find the pitch gets a mention (never a mark against you). */
  settleMs: number;
  /** The last part of the note that is scored, or null to score all of it. */
  scoreMs: number | null;
  /** Holding a different pitch this long ends the note, or null if only a break does. */
  moveMs: number | null;
}

export const STRICTNESS: Readonly<Record<Strictness, StrictnessRules>> = {
  relaxed: {
    label: 'Relaxed',
    description: 'Take your time to find each note. Only the end of the note counts, within ±50¢. Pause between notes.',
    toleranceCents: 50,
    settleMs: 1500,
    scoreMs: 400,
    moveMs: null,
  },
  standard: {
    label: 'Standard',
    description: 'Only the end of the note counts, within ±40¢. Pause between notes, or hold the next one.',
    toleranceCents: 40,
    settleMs: 600,
    scoreMs: 400,
    moveMs: 800,
  },
  strict: {
    label: 'Strict',
    description: 'Land on the note straight away: all of it counts, within ±25¢.',
    toleranceCents: 25,
    settleMs: 200,
    scoreMs: null,
    moveMs: 400,
  },
};

export function strictnessRules(level: Strictness): StrictnessRules {
  return STRICTNESS[level];
}

/** Silence or unclear sound for this long ends a note. */
export const SEGMENT_BREAK_MS = 160;
/** A note needs at least this much steady pitch to count, so a cough or a blip doesn't. */
export const MIN_HELD_MS = 150;
/** Distance (semitones) at which a held pitch counts as a different note. */
const NEW_NOTE = 0.5;

export interface SungNote {
  /** The scored pitch (fractional MIDI). */
  midi: number;
  /** From the first sound of the note to settling on the scored pitch. */
  settleMs: number;
}

export interface SegmentStep {
  /** A note is being sung and hasn't ended yet. */
  open: boolean;
  /** A note that just ended, or null. */
  note: SungNote | null;
}

interface Frame {
  time: number;
  /** The detector's stable pitch at this moment (already a short median, so vibrato is smoothed). */
  midi: number;
  /** When the detector's stable stretch began: frames sharing it are one held pitch. */
  since: number;
}

function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export class NoteSegmenter {
  private rules: StrictnessRules;
  private frames: Frame[] = [];
  private onset: number | null = null;
  private lastVoiced = -Infinity;
  private lastTime = -Infinity;
  private ignoreUntil = -Infinity;

  constructor(level: Strictness = 'standard') {
    this.rules = STRICTNESS[level];
  }

  setLevel(level: Strictness): void {
    this.rules = STRICTNESS[level];
  }

  /** A note is being sung. */
  get open(): boolean {
    return this.onset !== null;
  }

  /** Forget everything, e.g. when a phrase starts again. */
  reset(now = -Infinity): void {
    this.clear();
    this.lastVoiced = -Infinity;
    this.lastTime = now;
    this.ignoreUntil = now;
  }

  /**
   * Ignore input up to `now`, e.g. while the app is playing a note the microphone could hear.
   * A note being sung is dropped; singing on afterwards starts it again.
   */
  mute(now: number): void {
    this.clear();
    this.ignoreUntil = now;
  }

  push(live: LiveState): SegmentStep {
    const raw = live.raw;
    if (!raw || raw.time <= this.lastTime) return { open: this.open, note: null };
    const now = raw.time;
    this.lastTime = now;
    if (now <= this.ignoreUntil) return { open: false, note: null };

    const voiced = live.status === 'stable' || live.status === 'unstable';
    if (voiced) {
      this.onset ??= now;
      this.lastVoiced = now;
    }
    if (this.onset !== null && live.stable) {
      this.frames.push({ time: now, midi: live.stable.midi, since: live.stable.since });
    }

    let note: SungNote | null = null;
    if (this.onset !== null && !voiced && now - this.lastVoiced >= SEGMENT_BREAK_MS) {
      note = this.close(this.frames, this.onset);
      this.clear();
    } else if (this.rules.moveMs !== null) {
      note = this.splitOnMove(this.rules.moveMs);
    }
    return { open: this.open, note };
  }

  private clear(): void {
    this.frames = [];
    this.onset = null;
  }

  /** Ends the open note at a held pitch, if a clearly different pitch has now been held as long. */
  private splitOnMove(moveMs: number): SungNote | null {
    const runs: Frame[][] = [];
    for (const f of this.frames) {
      const run = runs.at(-1);
      if (run && run[0]!.since === f.since) run.push(f);
      else runs.push([f]);
    }
    const held = (run: Frame[]) => run.at(-1)!.time - run[0]!.since >= moveMs;
    const current = runs.at(-1);
    if (!current || runs.length < 2 || !held(current)) return null;
    let before = -1;
    for (let i = runs.length - 2; i >= 0; i--) {
      if (held(runs[i]!)) {
        before = i;
        break;
      }
    }
    if (before < 0) return null;
    const pitch = (run: Frame[]) => median(run.map((f) => f.midi));
    if (Math.abs(pitch(current) - pitch(runs[before]!)) < NEW_NOTE) return null;
    // The earlier held pitch ends that note; anything between belongs to the next one's approach.
    const end = runs[before]!.at(-1)!.time;
    const note = this.close(this.frames.filter((f) => f.time <= end), this.onset!);
    this.frames = this.frames.filter((f) => f.time > end);
    this.onset = end;
    return note;
  }

  private close(frames: readonly Frame[], onset: number): SungNote | null {
    if (frames.length === 0) return null;
    const first = frames[0]!;
    const last = frames.at(-1)!;
    if (last.time - Math.max(first.since, onset) < MIN_HELD_MS) return null;
    const { scoreMs, settleMs, toleranceCents } = this.rules;
    const from = scoreMs !== null ? last.time - scoreMs : onset + Math.min(settleMs, (last.time - onset) / 2);
    let scored = frames.filter((f) => f.time >= from);
    if (scored.length < 3) scored = frames.slice(-3);
    // Strict averages the whole note, so time spent off the pitch pulls it away; otherwise the median.
    const values = scored.map((f) => f.midi);
    const midi = scoreMs === null ? values.reduce((a, b) => a + b, 0) / values.length : median(values);
    // Settled from the start of the last unbroken stretch near the scored pitch.
    const near = Math.max(25, toleranceCents) / 100;
    let i = frames.length - 1;
    while (i > 0 && Math.abs(frames[i - 1]!.midi - midi) <= near) i--;
    const settledAt = Math.max(onset, Math.min(frames[i]!.since, frames[i]!.time));
    return { midi, settleMs: Math.max(0, settledAt - onset) };
  }
}
