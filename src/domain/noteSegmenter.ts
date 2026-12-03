// Read → Sing: turns a stream of live pitch readings into a sequence of sung notes.
// A note counts once it has been held steadily for SEGMENT_HOLD_MS. Holding it longer
// doesn't count it again; the same pitch only counts again after a break (a breath or
// a new syllable), so repeated notes can be sung.

import { PitchCapture, type CaptureState } from './pitchCapture';
import type { LiveState } from './pitch';

export const SEGMENT_HOLD_MS = 350;
/** Silence or unclear sound for this long counts as a break between notes. */
export const SEGMENT_BREAK_MS = 160;
/** Pitches closer than this (in semitones) to the last note are the same note. */
const SAME_NOTE = 0.5;

export interface SegmentStep {
  state: CaptureState;
  /** A newly sung note (fractional MIDI), or null. */
  note: number | null;
}

export class NoteSegmenter {
  private capture: PitchCapture;
  private last: number | null = null;
  private lastVoiced = -Infinity;
  private broke = true;

  constructor(holdMs = SEGMENT_HOLD_MS) {
    this.capture = new PitchCapture(holdMs);
  }

  get state(): CaptureState {
    return this.capture.state;
  }

  /** Forget everything, e.g. when a phrase starts again. */
  reset(now = -Infinity): void {
    this.capture.reset(now);
    this.last = null;
    this.lastVoiced = -Infinity;
    this.broke = true;
  }

  /**
   * Ignore input from now on until the next push after `mute` stops being called, e.g. while the
   * app is playing a note the microphone could hear. Keeps the last note, so holding it doesn't
   * count again afterwards.
   */
  mute(now: number): void {
    this.capture.reset(now);
  }

  push(live: LiveState): SegmentStep {
    const raw = live.raw;
    if (raw) {
      const voiced = live.status === 'stable' || live.status === 'unstable';
      if (voiced) this.lastVoiced = raw.time;
      else if (raw.time - this.lastVoiced >= SEGMENT_BREAK_MS) this.broke = true;
    }
    const state = this.capture.push(live);
    if (state.phase !== 'locked' || !state.pitch) return { state, note: null };
    const midi = state.pitch.midi;
    this.capture.reset(state.pitch.time);
    if (this.last !== null && !this.broke && Math.abs(midi - this.last) < SAME_NOTE) {
      return { state: this.capture.state, note: null };
    }
    this.last = midi;
    this.broke = false;
    return { state: this.capture.state, note: midi };
  }
}
