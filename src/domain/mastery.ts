// Progress through the Read stages: what you've mastered, where you are, and which items
// to show more often. Pure data in and out, so it can be stored and tested.

export interface Attempt {
  correct: boolean;
  /** Milliseconds to answer (Name) or 0 when time doesn't count (Sing). */
  ms: number;
  /** Answered with help (a hint), so it doesn't count towards mastery. */
  helped?: boolean;
}

export interface StageProgress {
  /** The most recent attempts, newest last, at most WINDOW. */
  recent: Attempt[];
  mastered: boolean;
}

export interface ModeProgress {
  /** The stage you're working on. */
  current: string;
  stages: Record<string, StageProgress>;
  /** Extra weight for items you missed, keyed by item id. Missing means 1. */
  weights: Record<string, number>;
}

export const WINDOW = 20;
export const MASTERY_ACCURACY = 0.9;
export const STRUGGLE_WINDOW = 10;
export const STRUGGLE_ACCURACY = 0.6;
/** Name: reading must be fluent as well as right. */
export const MASTERY_MEDIAN_MS = 3000;
const MISS_WEIGHT = 3;
const MAX_WEIGHT = 6;

export interface MasteryRule {
  /** Median answer time must be at most this, or null when time doesn't count. */
  medianMs: number | null;
  /** How many recent attempts are judged (WINDOW unless a stage is short). */
  window?: number;
}

export function emptyStage(): StageProgress {
  return { recent: [], mastered: false };
}

/** The attempts that count: unhelped ones only. */
function counted(stage: StageProgress): Attempt[] {
  return stage.recent.filter((a) => !a.helped);
}

export function accuracy(attempts: readonly Attempt[]): number | null {
  if (attempts.length === 0) return null;
  return attempts.filter((a) => a.correct).length / attempts.length;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Whether the recent window meets the mastery bar. */
export function meetsMastery(stage: StageProgress, rule: MasteryRule): boolean {
  const size = rule.window ?? WINDOW;
  const window = counted(stage).slice(-size);
  if (window.length < size) return false;
  if ((accuracy(window) ?? 0) < MASTERY_ACCURACY) return false;
  if (rule.medianMs !== null) {
    const m = median(window.filter((a) => a.correct).map((a) => a.ms));
    if (m === null || m > rule.medianMs) return false;
  }
  return true;
}

/** True when the last few answers suggest the stage is too hard right now. */
export function isStruggling(stage: StageProgress): boolean {
  const window = counted(stage).slice(-STRUGGLE_WINDOW);
  return window.length >= STRUGGLE_WINDOW && (accuracy(window) ?? 1) < STRUGGLE_ACCURACY;
}

export interface RecordOutcome {
  progress: ModeProgress;
  /** This attempt took the stage over the mastery bar for the first time. */
  newlyMastered: boolean;
  /** The stage just became too hard (only reported once per run of misses). */
  struggling: boolean;
}

/** Add an attempt to a stage; items are the item ids it involved (missed ones gain weight). */
export function recordAttempt(
  progress: ModeProgress,
  stageId: string,
  attempt: Attempt,
  rule: MasteryRule,
  items: readonly { id: string; correct: boolean }[] = [],
): RecordOutcome {
  const before = progress.stages[stageId] ?? emptyStage();
  const wasStruggling = isStruggling(before);
  const recent = [...before.recent, attempt].slice(-WINDOW * 2);
  const stage: StageProgress = { recent, mastered: before.mastered };
  const newlyMastered = !before.mastered && meetsMastery(stage, rule);
  if (newlyMastered) stage.mastered = true;
  const weights = { ...progress.weights };
  for (const item of items) {
    const w = weights[item.id] ?? 1;
    const next = item.correct ? Math.max(1, w - 1) : Math.min(MAX_WEIGHT, Math.max(w + 1, MISS_WEIGHT));
    if (next === 1) delete weights[item.id];
    else weights[item.id] = next;
  }
  return {
    progress: { ...progress, stages: { ...progress.stages, [stageId]: stage }, weights },
    newlyMastered,
    struggling: !wasStruggling && isStruggling(stage),
  };
}

/** Pick one item, more often the heavier ones. `rng` returns [0, 1). */
export function weightedPick<T>(items: readonly T[], weight: (item: T) => number, rng: () => number): T {
  if (items.length === 0) throw new Error('Cannot pick from an empty list');
  const weights = items.map((item) => Math.max(0, weight(item)));
  const total = weights.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return items[Math.min(items.length - 1, Math.floor(rng() * items.length))]!;
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]!;
    if (r < 0) return items[i]!;
  }
  return items[items.length - 1]!;
}

/** Share of items drawn from earlier stages, so they stay fresh. */
export const REVIEW_SHARE = 0.2;

/** Validate stored progress, keeping only known stage ids. */
export function sanitizeModeProgress(input: unknown, stageIds: readonly string[], fallback: string): ModeProgress {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const current = typeof raw.current === 'string' && stageIds.includes(raw.current) ? raw.current : fallback;
  const stages: Record<string, StageProgress> = {};
  const rawStages = (typeof raw.stages === 'object' && raw.stages !== null ? raw.stages : {}) as Record<string, unknown>;
  for (const id of stageIds) {
    const s = rawStages[id] as Record<string, unknown> | undefined;
    if (!s || typeof s !== 'object') continue;
    const recent = Array.isArray(s.recent)
      ? s.recent.flatMap((a): Attempt[] => {
          if (typeof a !== 'object' || a === null) return [];
          const r = a as Record<string, unknown>;
          if (typeof r.correct !== 'boolean' || typeof r.ms !== 'number' || !Number.isFinite(r.ms)) return [];
          return [{ correct: r.correct, ms: Math.max(0, r.ms), ...(r.helped === true ? { helped: true } : {}) }];
        }).slice(-WINDOW * 2)
      : [];
    stages[id] = { recent, mastered: s.mastered === true };
  }
  const weights: Record<string, number> = {};
  if (typeof raw.weights === 'object' && raw.weights !== null) {
    for (const [id, w] of Object.entries(raw.weights as Record<string, unknown>)) {
      if (typeof w === 'number' && w > 1 && w <= MAX_WEIGHT) weights[id] = w;
    }
  }
  return { current, stages, weights };
}
