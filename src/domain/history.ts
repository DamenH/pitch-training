import { ALL_PITCH_CLASSES, toPitchClass, type PitchClass } from './music';
import type { ExerciseResult, Question } from './exercise';
import type { TuneResult, TuneRound } from './anchor';
import type { ScoringPolicy } from './settings';
import type { TempoResult, TempoTarget } from './tempo';
import { STRICTNESS_LEVELS, type Strictness } from './noteSegmenter';

export type TempoExercise = 'identify-tempo' | 'tune-tempo' | 'test-tap';
export type ReadExercise = 'read-name' | 'read-sing';
export type HistoryExercise = 'identify' | 'identify-octave' | 'identify-chroma' | 'anchor-tune' | 'sing-test' | TempoExercise | ReadExercise;
const READ_EXERCISES: readonly ReadExercise[] = ['read-name', 'read-sing'];
const TEMPO_EXERCISES: readonly TempoExercise[] = ['identify-tempo', 'tune-tempo', 'test-tap'];
const HISTORY_EXERCISES: readonly HistoryExercise[] = [
  'identify',
  'identify-octave',
  'identify-chroma',
  'anchor-tune',
  'sing-test',
  ...TEMPO_EXERCISES,
  ...READ_EXERCISES,
];

export function isReadExercise(exercise: HistoryExercise): exercise is ReadExercise {
  return (READ_EXERCISES as readonly string[]).includes(exercise);
}

export function isTempoExercise(exercise: HistoryExercise): exercise is TempoExercise {
  return (TEMPO_EXERCISES as readonly string[]).includes(exercise);
}
export type HistoryOutcome = 'correct' | 'incorrect' | 'no-detection';

export interface HistoryEntry {
  /** ISO date-time of the submission. */
  date: string;
  exercise: HistoryExercise;
  /** True when the question came from Mixed Practice. */
  mixed: boolean;
  /** Null for tempo exercises. */
  targetMidi: number | null;
  targetPitchClass: PitchClass | null;
  outcome: HistoryOutcome;
  /**
   * Identify notes: pitch class. Identify octaves: octave number. Identify chroma: 1 = same, 0 = different.
   * Anchor tune: the fractional MIDI pitch the tone was left at. Sing: nearest MIDI note.
   */
  answer: number | null;
  /** Identify chroma only: the second note of the pair. */
  comparisonMidi: number | null;
  /** Sing: signed deviation from the reference. Anchor tune: from the nearest anchor in any octave. In cents. */
  cents: number | null;
  /** Anchor tune only: the fractional MIDI pitch the tone started at. */
  startMidi: number | null;
  /** Anchor tune only: nothing had been answered for a while, so no recent reference helped. */
  cold: boolean | null;
  /** Anchor tune only: only the chosen octave counted. */
  exact: boolean | null;
  policy: ScoringPolicy | null;
  /** Tempo exercises only: the target tempo (a term's band centre), the answer, and the signed error in %. */
  targetBpm: number | null;
  answerBpm: number | null;
  tempoErrorPct: number | null;
  /** Tempo exercises only: the target term, when the target was written as one. */
  targetTerm: string | null;
  /** Identify tempo by term: the term chosen. */
  answerTerm: string | null;
  /** Read only: the stage id, and the clef the note was written in. */
  stage: string | null;
  clef: 'treble' | 'bass' | null;
  /** Read sing only: the written interval into this note (signed semitones), and how far off it was sung (cents). */
  writtenInterval: number | null;
  intervalCents: number | null;
  /** Read sing only, on a phrase's last note: how far the voice drifted over the phrase (cents). */
  driftCents: number | null;
  /** Read sing only: sung after a hint. */
  helped: boolean | null;
  /** Read sing only: how long the note took to settle on its scored pitch (ms). */
  settleMs: number | null;
  /** Read sing only: the strictness level it was sung at. */
  strictness: Strictness | null;
  /** Milliseconds from question start (identify: first playback) to submission. */
  responseMs: number;
}

const NO_TEMPO = { targetBpm: null, answerBpm: null, tempoErrorPct: null, targetTerm: null, answerTerm: null } as const;
const NO_READ = { stage: null, clef: null, writtenInterval: null, intervalCents: null, driftCents: null, helped: null, settleMs: null, strictness: null } as const;

export function entryFromResult(
  question: Question,
  result: ExerciseResult,
  opts: { mixed: boolean; responseMs: number; date?: Date },
): HistoryEntry {
  const common = {
    date: (opts.date ?? new Date()).toISOString(),
    mixed: opts.mixed,
    targetMidi: question.targetMidi,
    targetPitchClass: question.targetPitchClass,
    comparisonMidi: null,
    startMidi: null,
    cold: null,
    exact: null,
    ...NO_TEMPO,
    ...NO_READ,
    responseMs: Math.max(0, Math.round(opts.responseMs)),
  };
  if (result.kind === 'identify') {
    return {
      ...common,
      exercise: 'identify',
      outcome: result.correct ? 'correct' : 'incorrect',
      answer: result.answer,
      cents: null,
      policy: null,
    };
  }
  if (result.kind === 'identify-octave') {
    return {
      ...common,
      exercise: 'identify-octave',
      outcome: result.correct ? 'correct' : 'incorrect',
      answer: result.answer,
      cents: null,
      policy: null,
    };
  }
  if (result.kind === 'identify-chroma') {
    return {
      ...common,
      exercise: 'identify-chroma',
      outcome: result.correct ? 'correct' : 'incorrect',
      answer: result.answer === 'same' ? 1 : 0,
      comparisonMidi: result.comparisonMidi,
      cents: null,
      policy: null,
    };
  }
  return {
    ...common,
    exercise: 'sing-test',
    outcome: result.outcome,
    answer: result.outcome === 'no-detection' ? null : result.comparison.detectedMidi,
    cents: result.outcome === 'no-detection' ? null : Math.round(result.comparison.cents),
    policy: result.policy,
  };
}

export function entryFromTune(
  round: TuneRound,
  result: TuneResult,
  opts: { responseMs: number; date?: Date },
): HistoryEntry {
  return {
    date: (opts.date ?? new Date()).toISOString(),
    exercise: 'anchor-tune',
    mixed: false,
    targetMidi: result.referenceMidi,
    targetPitchClass: result.anchor,
    outcome: result.correct ? 'correct' : 'incorrect',
    answer: Math.round(result.answerMidi * 100) / 100,
    comparisonMidi: null,
    // From the nearest anchor at both levels, so accuracy stats compare like with like.
    cents: Math.round(result.pitchClassCents),
    policy: null,
    startMidi: Math.round(round.startMidi * 100) / 100,
    cold: round.cold,
    exact: round.exact,
    ...NO_TEMPO,
    ...NO_READ,
    responseMs: Math.max(0, Math.round(opts.responseMs)),
  };
}

const oneDecimal = (x: number) => Math.round(x * 10) / 10;

export function entryFromTempo(
  exercise: TempoExercise,
  target: TempoTarget,
  result: TempoResult,
  opts: { responseMs: number; cold?: boolean; answerTerm?: string; date?: Date },
): HistoryEntry {
  return {
    date: (opts.date ?? new Date()).toISOString(),
    exercise,
    mixed: false,
    targetMidi: null,
    targetPitchClass: null,
    outcome: result.correct ? 'correct' : 'incorrect',
    answer: null,
    comparisonMidi: null,
    cents: null,
    startMidi: null,
    cold: opts.cold ?? null,
    exact: null,
    policy: null,
    targetBpm: target.bpm,
    // A term answer has no tempo of its own, so no error in % either.
    answerBpm: opts.answerTerm === undefined ? oneDecimal(result.bpm) : null,
    tempoErrorPct: opts.answerTerm === undefined ? oneDecimal(result.errorPct) : null,
    targetTerm: target.term,
    answerTerm: opts.answerTerm ?? null,
    ...NO_READ,
    responseMs: Math.max(0, Math.round(opts.responseMs)),
  };
}

/** Read → Name: one named note. `answer` is the MIDI note named (letter, accidental and octave as asked). */
export function entryFromReadName(
  opts: { stage: string; clef: 'treble' | 'bass'; targetMidi: number; answerMidi: number; correct: boolean; responseMs: number; date?: Date },
): HistoryEntry {
  return {
    date: (opts.date ?? new Date()).toISOString(),
    exercise: 'read-name',
    mixed: false,
    targetMidi: opts.targetMidi,
    targetPitchClass: toPitchClass(opts.targetMidi),
    outcome: opts.correct ? 'correct' : 'incorrect',
    answer: opts.answerMidi,
    comparisonMidi: null,
    cents: null,
    startMidi: null,
    cold: null,
    exact: null,
    policy: null,
    ...NO_TEMPO,
    stage: opts.stage,
    clef: opts.clef,
    writtenInterval: null,
    intervalCents: null,
    driftCents: null,
    helped: null,
    settleMs: null,
    strictness: null,
    responseMs: Math.max(0, Math.round(opts.responseMs)),
  };
}

/** Read → Sing: one sung interval, into `targetMidi` (as written, in the sung octave). */
export function entryFromReadSing(opts: {
  stage: string;
  clef: 'treble' | 'bass';
  targetMidi: number;
  sungMidi: number;
  writtenInterval: number;
  intervalCents: number;
  correct: boolean;
  helped: boolean;
  driftCents: number | null;
  settleMs?: number | null;
  strictness?: Strictness | null;
  responseMs: number;
  date?: Date;
}): HistoryEntry {
  return {
    date: (opts.date ?? new Date()).toISOString(),
    exercise: 'read-sing',
    mixed: false,
    targetMidi: opts.targetMidi,
    targetPitchClass: toPitchClass(opts.targetMidi),
    outcome: opts.correct ? 'correct' : 'incorrect',
    answer: Math.round(opts.sungMidi * 100) / 100,
    comparisonMidi: null,
    cents: null,
    startMidi: null,
    cold: null,
    exact: null,
    policy: null,
    ...NO_TEMPO,
    stage: opts.stage,
    clef: opts.clef,
    writtenInterval: opts.writtenInterval,
    intervalCents: Math.round(opts.intervalCents),
    driftCents: opts.driftCents === null ? null : Math.round(opts.driftCents),
    helped: opts.helped,
    settleMs: opts.settleMs == null ? null : Math.max(0, Math.round(opts.settleMs)),
    strictness: opts.strictness ?? null,
    responseMs: Math.max(0, Math.round(opts.responseMs)),
  };
}

/** When the last answer matching `which` was given (ms), for deciding whether a round starts cold. */
export function lastAnswerAt(entries: readonly HistoryEntry[], which: (e: HistoryEntry) => boolean): number | undefined {
  for (let i = entries.length - 1; i >= 0; i--) if (which(entries[i]!)) return Date.parse(entries[i]!.date);
  return undefined;
}

export interface Tally {
  answered: number;
  correct: number;
  incorrect: number;
  /** Singing submissions with no usable pitch; not counted as answered. */
  noDetection: number;
  /** correct / answered, or null when nothing answered. */
  accuracy: number | null;
  meanResponseMs: number | null;
}

export interface HistorySummary {
  overall: Tally;
  byExercise: Record<HistoryExercise, Tally>;
  byPitchClass: Record<PitchClass, Tally>;
}

function tally(entries: readonly HistoryEntry[]): Tally {
  let correct = 0;
  let incorrect = 0;
  let noDetection = 0;
  let responseTotal = 0;
  for (const e of entries) {
    if (e.outcome === 'correct') correct++;
    else if (e.outcome === 'incorrect') incorrect++;
    else noDetection++;
    if (e.outcome !== 'no-detection') responseTotal += e.responseMs;
  }
  const answered = correct + incorrect;
  return {
    answered,
    correct,
    incorrect,
    noDetection,
    accuracy: answered > 0 ? correct / answered : null,
    meanResponseMs: answered > 0 ? responseTotal / answered : null,
  };
}

export function summarize(entries: readonly HistoryEntry[]): HistorySummary {
  // Chroma answers say "same" or "different", not which note it was, and tuning is a different
  // skill from naming, so neither counts towards a note.
  const byNote = entries.filter(
    (e) =>
      e.exercise !== 'identify-chroma' && e.exercise !== 'anchor-tune' && !isTempoExercise(e.exercise) && !isReadExercise(e.exercise),
  );
  const byPitchClass = {} as Record<PitchClass, Tally>;
  for (const pc of ALL_PITCH_CLASSES) byPitchClass[pc] = tally(byNote.filter((e) => e.targetPitchClass === pc));
  return {
    overall: tally(entries),
    byExercise: {
      identify: tally(entries.filter((e) => e.exercise === 'identify')),
      'identify-octave': tally(entries.filter((e) => e.exercise === 'identify-octave')),
      'identify-chroma': tally(entries.filter((e) => e.exercise === 'identify-chroma')),
      'anchor-tune': tally(entries.filter((e) => e.exercise === 'anchor-tune')),
      'sing-test': tally(entries.filter((e) => e.exercise === 'sing-test')),
      'identify-tempo': tally(entries.filter((e) => e.exercise === 'identify-tempo')),
      'tune-tempo': tally(entries.filter((e) => e.exercise === 'tune-tempo')),
      'test-tap': tally(entries.filter((e) => e.exercise === 'test-tap')),
      'read-name': tally(entries.filter((e) => e.exercise === 'read-name')),
      'read-sing': tally(entries.filter((e) => e.exercise === 'read-sing')),
    },
    byPitchClass,
  };
}

export interface TuneStats {
  rounds: number;
  /** Mean absolute error in cents. */
  meanMiss: number | null;
  /** Mean signed error in cents: positive means you tend to land sharp. */
  bias: number | null;
}

function tuneStatsOf(entries: readonly HistoryEntry[]): TuneStats {
  const cents = entries.flatMap((e) => (e.cents === null ? [] : [e.cents]));
  const mean = (xs: number[]) => (xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return { rounds: cents.length, meanMiss: mean(cents.map(Math.abs)), bias: mean(cents) };
}

/** Anchor tune accuracy overall and on cold rounds, which show what you remember unaided. */
export function tuneStats(entries: readonly HistoryEntry[]): { all: TuneStats; cold: TuneStats } {
  const tune = entries.filter((e) => e.exercise === 'anchor-tune');
  return { all: tuneStatsOf(tune), cold: tuneStatsOf(tune.filter((e) => e.cold === true)) };
}

export interface TempoStats {
  rounds: number;
  /** Mean absolute error in %. */
  meanMiss: number | null;
  /** Mean signed error in %: positive means you tend to rush, negative to drag. */
  bias: number | null;
}

/** Tempo accuracy per tempo exercise (rounds with a measured error). */
export function tempoStats(entries: readonly HistoryEntry[]): Record<TempoExercise, TempoStats> {
  const mean = (xs: number[]) => (xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const out = {} as Record<TempoExercise, TempoStats>;
  for (const exercise of TEMPO_EXERCISES) {
    const errors = entries.flatMap((e) => (e.exercise === exercise && e.tempoErrorPct !== null ? [e.tempoErrorPct] : []));
    out[exercise] = { rounds: errors.length, meanMiss: mean(errors.map(Math.abs)), bias: mean(errors) };
  }
  return out;
}

export interface ReadNameStats {
  clef: 'treble' | 'bass';
  answered: number;
  accuracy: number | null;
  /** Median time of right answers, ms. */
  medianMs: number | null;
}

export interface IntervalStat {
  /** Signed semitones: positive going up. */
  semitones: number;
  sung: number;
  correct: number;
}

export interface ReadStats {
  name: ReadNameStats[];
  /** Notes named wrong most often, as [MIDI written, clef, misses], most missed first. */
  missed: { midi: number; clef: 'treble' | 'bass'; misses: number }[];
  intervals: IntervalStat[];
  /** Mean drift per phrase (cents, negative = flat), over phrases whose drift was measured. */
  drift: { phrases: number; mean: number | null; meanAbs: number | null };
  /** Typical time to settle on a sung note (ms), over notes where it was measured. */
  settle: { notes: number; medianMs: number | null };
}

export function readStats(entries: readonly HistoryEntry[]): ReadStats {
  const names = entries.filter((e) => e.exercise === 'read-name');
  const median = (xs: number[]) => {
    if (xs.length === 0) return null;
    const s = [...xs].sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
  };
  const name = (['treble', 'bass'] as const).flatMap((clef) => {
    const es = names.filter((e) => e.clef === clef);
    if (es.length === 0) return [];
    const right = es.filter((e) => e.outcome === 'correct');
    return [{ clef, answered: es.length, accuracy: right.length / es.length, medianMs: median(right.map((e) => e.responseMs)) }];
  });
  const misses = new Map<string, { midi: number; clef: 'treble' | 'bass'; misses: number }>();
  for (const e of names) {
    if (e.outcome !== 'incorrect' || e.clef === null || e.targetMidi === null) continue;
    const id = `${e.clef}:${e.targetMidi}`;
    const m = misses.get(id) ?? { midi: e.targetMidi, clef: e.clef, misses: 0 };
    m.misses += 1;
    misses.set(id, m);
  }
  const sings = entries.filter((e) => e.exercise === 'read-sing' && e.writtenInterval !== null && e.helped !== true);
  const byInterval = new Map<number, IntervalStat>();
  for (const e of sings) {
    const st = byInterval.get(e.writtenInterval!) ?? { semitones: e.writtenInterval!, sung: 0, correct: 0 };
    st.sung += 1;
    if (e.outcome === 'correct') st.correct += 1;
    byInterval.set(e.writtenInterval!, st);
  }
  const drifts = entries.flatMap((e) => (e.exercise === 'read-sing' && e.driftCents !== null ? [e.driftCents] : []));
  const mean = (xs: number[]) => (xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const settles = entries.flatMap((e) => (e.exercise === 'read-sing' && e.settleMs !== null ? [e.settleMs] : []));
  return {
    name,
    missed: [...misses.values()].sort((a, b) => b.misses - a.misses).slice(0, 6),
    intervals: [...byInterval.values()].sort((a, b) => Math.abs(a.semitones) - Math.abs(b.semitones) || b.semitones - a.semitones),
    drift: { phrases: drifts.length, mean: mean(drifts), meanAbs: mean(drifts.map(Math.abs)) },
    settle: { notes: settles.length, medianMs: median(settles) },
  };
}

/** Validate stored history, dropping malformed entries. */
export function sanitizeHistory(input: unknown): HistoryEntry[] {
  if (!Array.isArray(input)) return [];
  const out: HistoryEntry[] = [];
  for (const raw of input) {
    if (typeof raw !== 'object' || raw === null) continue;
    const e = raw as Record<string, unknown>;
    if (
      typeof e.date !== 'string' ||
      !HISTORY_EXERCISES.includes(e.exercise as HistoryExercise) ||
      (e.outcome !== 'correct' && e.outcome !== 'incorrect' && e.outcome !== 'no-detection') ||
      typeof e.responseMs !== 'number'
    ) {
      continue;
    }
    const exercise = e.exercise as HistoryExercise;
    const tempo = isTempoExercise(exercise);
    // Pitch entries need their target note; tempo entries their target tempo.
    if (tempo ? typeof e.targetBpm !== 'number' : typeof e.targetMidi !== 'number') continue;
    const targetMidi = tempo ? null : (e.targetMidi as number);
    const num = (v: unknown) => (typeof v === 'number' ? v : null);
    out.push({
      date: e.date,
      exercise,
      mixed: e.mixed === true,
      targetMidi,
      targetPitchClass: targetMidi === null ? null : toPitchClass(targetMidi),
      outcome: e.outcome,
      answer: typeof e.answer === 'number' ? e.answer : null,
      comparisonMidi: typeof e.comparisonMidi === 'number' ? e.comparisonMidi : null,
      cents: typeof e.cents === 'number' ? e.cents : null,
      startMidi: typeof e.startMidi === 'number' ? e.startMidi : null,
      cold: typeof e.cold === 'boolean' ? e.cold : null,
      exact: typeof e.exact === 'boolean' ? e.exact : null,
      policy: e.policy === 'exact' || e.policy === 'pitch-class' ? e.policy : null,
      targetBpm: tempo ? num(e.targetBpm) : null,
      answerBpm: tempo ? num(e.answerBpm) : null,
      tempoErrorPct: tempo ? num(e.tempoErrorPct) : null,
      targetTerm: tempo && typeof e.targetTerm === 'string' ? e.targetTerm : null,
      answerTerm: tempo && typeof e.answerTerm === 'string' ? e.answerTerm : null,
      stage: typeof e.stage === 'string' ? e.stage : null,
      clef: e.clef === 'treble' || e.clef === 'bass' ? e.clef : null,
      writtenInterval: num(e.writtenInterval),
      intervalCents: num(e.intervalCents),
      driftCents: num(e.driftCents),
      helped: typeof e.helped === 'boolean' ? e.helped : null,
      settleMs: num(e.settleMs),
      strictness: STRICTNESS_LEVELS.includes(e.strictness as Strictness) ? (e.strictness as Strictness) : null,
      responseMs: e.responseMs,
    });
  }
  return out;
}

/** Upper bound on stored entries so localStorage never fills up. */
export const HISTORY_LIMIT = 5000;
