import { describe, expect, it } from 'vitest';
import { isStruggling, meetsMastery, recordAttempt, sanitizeModeProgress, weightedPick, type ModeProgress } from '../src/domain/mastery';

const empty = (): ModeProgress => ({ current: 'a', stages: {}, weights: {} });
const rule = { medianMs: 3000 };

function run(results: boolean[], ms = 1000, p = empty()) {
  let out = { progress: p, newlyMastered: false, struggling: false };
  const events: string[] = [];
  for (const correct of results) {
    out = recordAttempt(out.progress, 'a', { correct, ms }, rule, [{ id: 'x', correct }]);
    if (out.newlyMastered) events.push('mastered');
    if (out.struggling) events.push('struggling');
  }
  return { ...out, events };
}

describe('mastery', () => {
  it('needs a full window at 90% and fluent answers', () => {
    expect(run(Array(19).fill(true)).events).toEqual([]);
    expect(run(Array(20).fill(true)).events).toEqual(['mastered']);
    expect(run(Array(20).fill(true), 4000).events).toEqual([]);
    const mixed = [...Array(17).fill(true), false, false, true];
    expect(run(mixed).events).toEqual(['mastered']);
    expect(run([...Array(17).fill(true), false, false, false]).events).toEqual([]);
  });
  it('reports mastery once, and keeps it after a slip', () => {
    const r = run([...Array(20).fill(true), ...Array(10).fill(false)]);
    expect(r.events.filter((e) => e === 'mastered')).toHaveLength(1);
    expect(r.progress.stages.a!.mastered).toBe(true);
  });
  it('ignores helped attempts', () => {
    let p = empty();
    for (let i = 0; i < 30; i++) p = recordAttempt(p, 'a', { correct: true, ms: 0, helped: true }, rule).progress;
    expect(meetsMastery(p.stages.a!, rule)).toBe(false);
  });
  it('flags struggling once per run of misses', () => {
    const r = run([...Array(5).fill(true), ...Array(10).fill(false)]);
    expect(r.events).toEqual(['struggling']);
    expect(isStruggling(r.progress.stages.a!)).toBe(true);
  });
  it('weights missed items and lets them decay', () => {
    expect(run([false]).progress.weights.x).toBe(3);
    expect(run([false, true]).progress.weights.x).toBe(2);
    expect(run([false, true, true]).progress.weights.x).toBeUndefined();
  });
  it('picks heavier items more often', () => {
    let seed = 1;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const counts = { a: 0, b: 0 };
    for (let i = 0; i < 4000; i++) counts[weightedPick(['a', 'b'] as const, (x) => (x === 'a' ? 3 : 1), rng)]++;
    expect(counts.a / counts.b).toBeGreaterThan(2.5);
    expect(counts.a / counts.b).toBeLessThan(3.5);
  });
  it('sanitizes stored progress', () => {
    const p = sanitizeModeProgress(
      { current: 'nope', stages: { a: { recent: [{ correct: true, ms: 5 }, { bad: 1 }], mastered: true }, z: {} }, weights: { x: 3, y: 'no', w: 0.5 } },
      ['a', 'b'],
      'b',
    );
    expect(p).toEqual({ current: 'b', stages: { a: { recent: [{ correct: true, ms: 5 }], mastered: true } }, weights: { x: 3 } });
  });
});
