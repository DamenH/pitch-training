// Read → Sing: a short written phrase, its first note played, the rest sung.
// Phrases are built from scale degrees in a key, and scored by the intervals you actually sang.

import {
  fromDiatonic,
  keyAlter,
  spelledMidi,
  staffStep,
  tonic,
  type Alter,
  type Clef,
  type Key,
  type SpelledNote,
} from './notation';
import { REVIEW_SHARE, weightedPick, type MasteryRule } from './mastery';

/** A note of a phrase: scale steps above the tonic (negative below), and any chromatic change. */
export interface Degree {
  step: number;
  /** Added to the key's alteration: +1 raises (♯4, a minor key's leading tone), −1 lowers (♭7). */
  chroma: -1 | 0 | 1;
}

type MoveRule = 'steps' | 'chord' | 'steps-chord' | 'scale' | 'leaps-4-6' | 'any';

export interface SingStage {
  id: string;
  title: string;
  detail: string;
  /** Notes in a phrase including the given first note. */
  length: readonly [number, number];
  /** Lowest and highest scale step (0 = tonic). */
  span: readonly [number, number];
  moves: MoveRule;
  /** Largest number of sharps or flats in a key. */
  keys: number;
  mode: 'major' | 'minor' | 'both';
  chromatic?: boolean;
  /** Phrases start on the tonic. Otherwise on any chord tone. */
  fromTonic?: boolean;
}

export const SING_STAGES: readonly SingStage[] = [
  {
    id: 'echo',
    title: 'Echo',
    detail: 'Hear the note, then sing it back. Gets you used to the microphone.',
    length: [1, 1],
    span: [0, 4],
    moves: 'steps',
    keys: 0,
    mode: 'major',
  },
  {
    id: 'steps-from-home',
    title: 'Steps from home',
    detail: 'The first three notes of the scale, moving by step.',
    length: [3, 3],
    span: [0, 2],
    moves: 'steps',
    keys: 0,
    mode: 'major',
    fromTonic: true,
  },
  {
    id: 'five-steps',
    title: 'Five-note steps',
    detail: 'Up and down the first five notes of the scale, by step.',
    length: [4, 5],
    span: [0, 4],
    moves: 'steps',
    keys: 0,
    mode: 'major',
    fromTonic: true,
  },
  {
    id: 'home-chord',
    title: 'Home chord',
    detail: 'Skips between the notes of the home chord: 1, 3 and 5.',
    length: [3, 4],
    span: [0, 4],
    moves: 'chord',
    keys: 0,
    mode: 'major',
  },
  {
    id: 'steps-and-skips',
    title: 'Steps and chord skips',
    detail: 'Steps, plus skips between 1, 3 and 5.',
    length: [5, 5],
    span: [0, 4],
    moves: 'steps-chord',
    keys: 0,
    mode: 'major',
  },
  {
    id: 'whole-scale',
    title: 'The whole scale',
    detail: 'Steps across the octave, and the leap between 5 and the top 1.',
    length: [5, 6],
    span: [0, 7],
    moves: 'scale',
    keys: 0,
    mode: 'major',
  },
  {
    id: 'leaps-4-6',
    title: 'Leaps to 4 and 6',
    detail: 'Leaps from home to 4 and 6, and down to 5 below.',
    length: [5, 6],
    span: [-3, 7],
    moves: 'leaps-4-6',
    keys: 0,
    mode: 'major',
  },
  {
    id: 'any-leap',
    title: 'Any leap in the key',
    detail: 'Any leap up to an octave between notes of the scale.',
    length: [6, 6],
    span: [-3, 7],
    moves: 'any',
    keys: 0,
    mode: 'major',
  },
  {
    id: 'new-keys',
    title: 'New keys',
    detail: 'Keys with up to two sharps or flats. Find home from the key signature.',
    length: [6, 6],
    span: [-3, 7],
    moves: 'any',
    keys: 2,
    mode: 'major',
  },
  {
    id: 'minor',
    title: 'Minor',
    detail: 'Minor keys, sometimes with the raised 7th leading home.',
    length: [6, 6],
    span: [-3, 7],
    moves: 'leaps-4-6',
    keys: 2,
    mode: 'minor',
  },
  {
    id: 'longer',
    title: 'Longer phrases',
    detail: 'Eight notes in major or minor keys with up to three sharps or flats.',
    length: [8, 8],
    span: [-3, 7],
    moves: 'any',
    keys: 3,
    mode: 'both',
  },
  {
    id: 'chromatic',
    title: 'Chromatic notes',
    detail: 'Passing notes outside the key: ♯4 going up, ♭7 and ♭3 coming down.',
    length: [6, 8],
    span: [-3, 7],
    moves: 'steps-chord',
    keys: 2,
    mode: 'major',
    chromatic: true,
  },
];

export const SING_STAGE_IDS = SING_STAGES.map((s) => s.id);

export function singStage(id: string): SingStage {
  return SING_STAGES.find((s) => s.id === id) ?? SING_STAGES[0]!;
}

/** Sing stages are mastered by interval accuracy; the echo stage needs fewer attempts. */
export function singRule(stageId: string): MasteryRule {
  return { medianMs: null, window: stageId === 'echo' ? 8 : 20 };
}

// ---------------------------------------------------------------- generation

/** Steps that belong to the home chord (1, 3, 5 in any octave). */
function isChordTone(step: number): boolean {
  return [0, 2, 4].includes(((step % 7) + 7) % 7);
}

function allowedMove(rule: MoveRule, from: number, to: number): boolean {
  const d = Math.abs(to - from);
  if (d === 0) return false;
  const chord = isChordTone(from) && isChordTone(to) && d <= 4;
  switch (rule) {
    case 'steps':
      return d === 1;
    case 'chord':
      return chord;
    case 'steps-chord':
      return d === 1 || chord;
    case 'scale':
      return d === 1 || (chord && d <= 2) || ([from, to].includes(4) && [from, to].includes(7));
    case 'leaps-4-6': {
      const home = [0, 7].includes(from) || [0, 7].includes(to);
      const fourSix = [3, 5].includes(((to % 7) + 7) % 7) || [3, 5].includes(((from % 7) + 7) % 7);
      return d <= 2 || chord || (home && fourSix && d <= 5) || (d === 3 && (from === 0 || to === 0));
    }
    case 'any':
      return d <= 7;
  }
}

function pick<T>(items: readonly T[], rng: () => number): T {
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))]!;
}

function randomInt(lo: number, hi: number, rng: () => number): number {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

/** A random walk of scale steps following the stage's rules, or null if it got stuck. */
function walk(stage: SingStage, rng: () => number): number[] | null {
  const length = randomInt(stage.length[0], stage.length[1], rng);
  const [lo, hi] = stage.span;
  const starts = stage.fromTonic ? [0] : [0, 2, 4, 7].filter((s) => s >= lo && s <= hi);
  const steps = [pick(starts, rng)];
  while (steps.length < length) {
    const from = steps[steps.length - 1]!;
    const prev = steps.length > 1 ? from - steps[steps.length - 2]! : 0;
    let options: number[] = [];
    for (let to = lo; to <= hi; to++) if (allowedMove(stage.moves, from, to)) options.push(to);
    // After a leap, step back the other way where possible: easier to sing and more melodic.
    if (Math.abs(prev) >= 3) {
      const recover = options.filter((to) => Math.sign(to - from) === -Math.sign(prev) && Math.abs(to - from) <= 2);
      if (recover.length > 0) options = recover;
    }
    if (options.length === 0) return null;
    steps.push(pick(options, rng));
  }
  return steps;
}

/** Steps for a phrase, ending on a note of the home chord when it can. */
function phraseSteps(stage: SingStage, rng: () => number): number[] {
  let fallback: number[] | null = null;
  for (let i = 0; i < 200; i++) {
    const steps = walk(stage, rng);
    if (!steps) continue;
    fallback ??= steps;
    if (steps.length === 1 || isChordTone(steps[steps.length - 1]!)) return steps;
  }
  return fallback ?? [0];
}

/** Insert one chromatic passing note: 4 ♯4 5 going up, 7 ♭7 6 or 3 ♭3 2 coming down. */
function addChromatic(degrees: Degree[], rng: () => number): Degree[] | null {
  const spots: { at: number; note: Degree }[] = [];
  for (let i = 0; i + 1 < degrees.length; i++) {
    const a = degrees[i]!.step;
    const b = degrees[i + 1]!.step;
    const m = ((a % 7) + 7) % 7;
    if (b === a + 1 && m === 3) spots.push({ at: i + 1, note: { step: a, chroma: 1 } });
    if (b === a - 1 && m === 6) spots.push({ at: i + 1, note: { step: a, chroma: -1 } });
    if (b === a - 1 && m === 2) spots.push({ at: i + 1, note: { step: a, chroma: -1 } });
  }
  if (spots.length === 0) return null;
  const spot = pick(spots, rng);
  return [...degrees.slice(0, spot.at), spot.note, ...degrees.slice(spot.at)];
}

export interface Phrase {
  id: string;
  stage: string;
  key: Key;
  clef: Clef;
  degrees: Degree[];
  /** As written on the staff. */
  notes: SpelledNote[];
  /** As played and sung: the written notes moved by whole octaves into the voice range. */
  sounding: number[];
  /** Semitones from written to sounding: 0, or ±12 when the phrase is sung an octave away. */
  shift: number;
}

export interface VoiceRange {
  low: number;
  high: number;
}

/** The clef for a voice: bass when the range sits low, otherwise treble. */
export function clefForVoice(range: VoiceRange): Clef {
  return (range.low + range.high) / 2 < 57 ? 'bass' : 'treble';
}

/** Written notes for degrees in a key, with the tonic in a given octave. */
function spell(degrees: readonly Degree[], key: Key, tonicOctave: number): SpelledNote[] {
  const home = tonic(key);
  const base = tonicOctave * 7 + home.letter;
  return degrees.map((d) => {
    const n = fromDiatonic(base + d.step);
    return { ...n, alter: Math.max(-1, Math.min(1, keyAlter(key, n.letter) + d.chroma)) as Alter };
  });
}

/**
 * The tonic octave that centres the phrase on the staff with the fewest ledger lines, preferring
 * to write it where it's sung (so the page and the voice agree) when that costs little.
 */
function placeOnStaff(degrees: readonly Degree[], key: Key, clef: Clef, range: VoiceRange): SpelledNote[] {
  let best: { notes: SpelledNote[]; score: number } | null = null;
  for (let octave = 1; octave <= 6; octave++) {
    const notes = spell(degrees, key, octave);
    const steps = notes.map((n) => staffStep(n, clef));
    const mean = steps.reduce((a, b) => a + b, 0) / steps.length;
    const outside = steps.reduce((sum, s) => sum + Math.max(0, -1 - s, s - 9), 0);
    const moved = voiceShift(notes.map(spelledMidi), range) !== 0;
    const score = Math.abs(mean - 4) + outside * 2 + (moved ? 2 : 0);
    if (!best || score < best.score) best = { notes, score };
  }
  return best!.notes;
}

/** Whole octaves to move written pitches into the voice range (0 when they already fit). */
export function voiceShift(midis: readonly number[], range: VoiceRange): number {
  let best = { shift: 0, cost: Infinity };
  for (const k of [0, -1, 1, -2, 2]) {
    const cost = midis.reduce((sum, m) => sum + Math.max(0, range.low - (m + 12 * k), m + 12 * k - range.high), 0);
    if (cost < best.cost) best = { shift: 12 * k, cost };
  }
  return best.shift;
}

/** Signed semitones between successive sounding notes: the intervals the phrase asks for. */
export function phraseIntervals(phrase: Pick<Phrase, 'sounding'>): number[] {
  return phrase.sounding.slice(1).map((m, i) => m - phrase.sounding[i]!);
}

export function intervalId(semitones: number): string {
  return `i${semitones}`;
}

let phraseCounter = 0;

function keysFor(stage: SingStage, rng: () => number): Key {
  const fifths = randomInt(-stage.keys, stage.keys, rng);
  const mode = stage.mode === 'both' ? (rng() < 0.5 ? 'major' : 'minor') : stage.mode;
  return { fifths, mode };
}

function makePhrase(stage: SingStage, range: VoiceRange, clef: Clef, rng: () => number): Phrase | null {
  const key = keysFor(stage, rng);
  let degrees: Degree[] = phraseSteps(stage, rng).map((step) => ({ step, chroma: 0 }));
  if (key.mode === 'minor' && stage.id !== 'echo') {
    // The raised 7th, when it leads straight home: 7 → 1 going up.
    const harmonic = rng() < 0.5;
    if (harmonic) {
      degrees = degrees.map((d, i) => {
        const next = degrees[i + 1];
        const leading = ((d.step % 7) + 7) % 7 === 6 && next !== undefined && next.step === d.step + 1;
        return leading ? { ...d, chroma: 1 } : d;
      });
    }
  }
  if (stage.chromatic) {
    const with_ = addChromatic(degrees, rng);
    if (!with_) return null;
    degrees = with_;
  }
  const notes = placeOnStaff(degrees, key, clef, range);
  const written = notes.map(spelledMidi);
  const shift = voiceShift(written, range);
  // A wide phrase in an awkward key may not fit the voice at any octave: try another.
  if (written.some((m) => m + shift < range.low - 2 || m + shift > range.high + 2)) return null;
  phraseCounter += 1;
  return {
    id: `${Date.now().toString(36)}-${phraseCounter}`,
    stage: stage.id,
    key,
    clef,
    degrees,
    notes,
    sounding: written.map((m) => m + shift),
    shift,
  };
}

/**
 * The next phrase: usually from the current stage, sometimes a review from an earlier one.
 * Among a handful of candidates, phrases with intervals you've missed are likelier.
 */
export function nextPhrase(
  stageId: string,
  range: VoiceRange,
  clef: Clef,
  weights: Readonly<Record<string, number>>,
  rng: () => number,
): Phrase {
  const index = Math.max(0, SING_STAGES.findIndex((s) => s.id === stageId));
  const stage = SING_STAGES[index]!;
  const earlier = SING_STAGES.slice(1, index);
  const source = earlier.length > 0 && rng() < REVIEW_SHARE ? pick(earlier, rng) : stage;
  const candidates: Phrase[] = [];
  for (let i = 0; i < 80 && candidates.length < 8; i++) {
    const p = makePhrase(source, range, clef, rng);
    if (p) candidates.push(p);
  }
  if (candidates.length === 0) {
    // Nothing fitted (a narrow voice range, or no spot for a passing note): use the stage before.
    if (index === 0) throw new Error('No phrase fits the voice range');
    return nextPhrase(SING_STAGES[Math.max(0, index - 1)]!.id, range, clef, weights, rng);
  }
  return weightedPick(
    candidates,
    (p) => {
      const ws = phraseIntervals(p).map((i) => weights[intervalId(i)] ?? 1);
      return ws.length === 0 ? 1 : ws.reduce((a, b) => a + b, 0) / ws.length;
    },
    rng,
  );
}

// ---------------------------------------------------------------- scoring

export type IntervalStatus = 'good' | 'close' | 'octave' | 'bad';

export interface SungInterval {
  /** Index of the note sung (≥ 1). */
  index: number;
  /** Semitones written, from the previous note. */
  written: number;
  /** Semitones sung, from the previous sung note. */
  sung: number;
  /** Signed error in cents. */
  cents: number;
  status: IntervalStatus;
  /** Sung with a hint just before. */
  helped: boolean;
}

export interface PhraseResult {
  /** The given note sung back: cents from it in whichever octave you sang it. */
  echoCents: number;
  /** Octaves between the given note and your echo (−1: you sang it an octave lower). */
  echoOctave: number;
  echoOk: boolean;
  intervals: SungInterval[];
  /** Intervals within tolerance (helped ones included). */
  correct: number;
  /**
   * Cents between where the last note should have been, measured from your echo, and where
   * you sang it. Only when every interval was at least close; otherwise a misread swamps it.
   */
  drift: number | null;
}

/** Reduce cents to (−600, 600]: the distance from the nearest octave. */
function withinOctave(cents: number): number {
  return cents - 1200 * Math.round(cents / 1200);
}

export function intervalStatus(cents: number, tolerance: number): IntervalStatus {
  const a = Math.abs(cents);
  if (a <= tolerance) return 'good';
  const folded = Math.abs(withinOctave(cents));
  if (a > 600 && folded <= tolerance) return 'octave';
  if (a <= 2 * tolerance) return 'close';
  return 'bad';
}

/**
 * Score a sung phrase. `sung[i]` is the fractional MIDI pitch sung for note i (0 is the echo of the
 * given note). Intervals are measured from the note you actually sang before, so a slip on one note
 * doesn't count against the next.
 */
export function scorePhrase(
  phrase: Pick<Phrase, 'sounding'>,
  sung: readonly number[],
  tolerance: number,
  helped: readonly boolean[] = [],
): PhraseResult {
  const given = phrase.sounding[0]!;
  const echo = sung[0]!;
  const echoOctave = Math.round((echo - given) / 12);
  const echoCents = (echo - given - 12 * echoOctave) * 100;
  const intervals: SungInterval[] = [];
  for (let i = 1; i < Math.min(sung.length, phrase.sounding.length); i++) {
    const written = phrase.sounding[i]! - phrase.sounding[i - 1]!;
    const s = sung[i]! - sung[i - 1]!;
    const cents = (s - written) * 100;
    intervals.push({ index: i, written, sung: s, cents, status: intervalStatus(cents, tolerance), helped: helped[i] === true });
  }
  const last = sung.length - 1;
  const settled = intervals.length > 0 && intervals.every((i) => i.status === 'good' || i.status === 'close');
  const drift = settled
    ? withinOctave((sung[last]! - echo - (phrase.sounding[last]! - given)) * 100)
    : null;
  return {
    echoCents,
    echoOctave,
    echoOk: Math.abs(echoCents) <= tolerance,
    intervals,
    correct: intervals.filter((i) => i.status === 'good').length,
    drift,
  };
}

/** Names of intervals by semitones, for History. */
const INTERVAL_NAMES = [
  'unison', 'minor 2nd', 'major 2nd', 'minor 3rd', 'major 3rd', 'perfect 4th', 'tritone',
  'perfect 5th', 'minor 6th', 'major 6th', 'minor 7th', 'major 7th', 'octave',
] as const;

export function intervalName(semitones: number): string {
  const a = Math.abs(semitones);
  return a <= 12 ? INTERVAL_NAMES[a]! : `${a} semitones`;
}
