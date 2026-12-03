// Where you are on the Read paths, kept apart from History so it works with History off
// and survives clearing it.

import {
  emptyStage,
  recordAttempt,
  sanitizeModeProgress,
  type Attempt,
  type MasteryRule,
  type ModeProgress,
  type RecordOutcome,
  type StageProgress,
} from '../domain/mastery';
import { firstNameStage, NAME_STAGE_IDS } from '../domain/readName';
import { SING_STAGE_IDS } from '../domain/readSing';
import { loadJson, removeKey, saveJson } from './storage';
import { settings } from './settings.svelte';

const KEY = 'read/v1';

export type ReadPath = 'name' | 'sing';

const IDS: Record<ReadPath, readonly string[]> = { name: NAME_STAGE_IDS, sing: SING_STAGE_IDS };

function load(): Record<ReadPath, ModeProgress> {
  const raw = (loadJson(KEY) ?? {}) as Record<string, unknown>;
  const s = settings.value;
  return {
    name: sanitizeModeProgress(raw.name, NAME_STAGE_IDS, firstNameStage(s.vocalLow, s.vocalHigh)),
    sing: sanitizeModeProgress(raw.sing, SING_STAGE_IDS, SING_STAGE_IDS[0]!),
  };
}

class ReadProgressStore {
  value = $state<Record<ReadPath, ModeProgress>>(load());

  stage(path: ReadPath, id: string): StageProgress {
    return this.value[path].stages[id] ?? emptyStage();
  }

  setCurrent(path: ReadPath, id: string): void {
    if (!IDS[path].includes(id)) return;
    this.value = { ...this.value, [path]: { ...this.value[path], current: id } };
    saveJson(KEY, this.value);
  }

  record(
    path: ReadPath,
    stageId: string,
    attempt: Attempt,
    rule: MasteryRule,
    items: readonly { id: string; correct: boolean }[] = [],
  ): RecordOutcome {
    const outcome = recordAttempt(this.value[path], stageId, attempt, rule, items);
    this.value = { ...this.value, [path]: outcome.progress };
    saveJson(KEY, this.value);
    return outcome;
  }

  /** The stage after `id`, if any. */
  next(path: ReadPath, id: string): string | null {
    const ids = IDS[path];
    const i = ids.indexOf(id);
    return i >= 0 && i + 1 < ids.length ? ids[i + 1]! : null;
  }

  previous(path: ReadPath, id: string): string | null {
    const ids = IDS[path];
    const i = ids.indexOf(id);
    return i > 0 ? ids[i - 1]! : null;
  }

  reset(): void {
    removeKey(KEY);
    this.value = load();
  }
}

export const readProgress = new ReadProgressStore();
