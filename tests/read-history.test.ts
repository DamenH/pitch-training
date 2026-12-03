import { describe, expect, it } from 'vitest';
import { entryFromReadName, entryFromReadSing, readStats, sanitizeHistory, summarize } from '../src/domain/history';
import { sanitizeSettings } from '../src/domain/settings';

describe('Read settings', () => {
  it('default and clamp', () => {
    const d = sanitizeSettings({});
    expect(d).toMatchObject({ testLivePitch: false, readClef: 'auto', readPlayOnAnswer: true, readStrictness: 'standard', readKeyReference: 'chord', readShowPitch: false });
    const odd = sanitizeSettings({ readClef: 'alto', readStrictness: 'lax', readKeyReference: 'x', testLivePitch: 'yes' });
    expect(odd).toMatchObject({ readClef: 'auto', readStrictness: 'standard', readKeyReference: 'chord', testLivePitch: false });
    // The old tolerance slider maps onto the nearest level.
    expect(sanitizeSettings({ readToleranceCents: 60 }).readStrictness).toBe('relaxed');
    expect(sanitizeSettings({ readToleranceCents: 20 }).readStrictness).toBe('strict');
    expect(sanitizeSettings({ readToleranceCents: 40 }).readStrictness).toBe('standard');
  });
});

describe('Read history', () => {
  const name = (correct: boolean, targetMidi = 67, clef: 'treble' | 'bass' = 'treble', ms = 1500) =>
    entryFromReadName({ stage: 'treble-lines', clef, targetMidi, answerMidi: correct ? targetMidi : 69, correct, responseMs: ms });
  const sing = (written: number, cents: number, correct: boolean, helped = false, drift: number | null = null) =>
    entryFromReadSing({ stage: 'five-steps', clef: 'treble', targetMidi: 62, sungMidi: 62.1, writtenInterval: written, intervalCents: cents, correct, helped, driftCents: drift, responseMs: 4000 });

  it('round-trips through storage', () => {
    const entries = [name(true), sing(2, 10, true, false, -30)];
    expect(sanitizeHistory(JSON.parse(JSON.stringify(entries)))).toEqual(entries);
  });
  it('stays out of the per-note stats', () => {
    const s = summarize([name(false), sing(2, 300, false)]);
    expect(s.byExercise['read-name'].answered).toBe(1);
    expect(s.byExercise['read-sing'].answered).toBe(1);
    expect(Object.values(s.byPitchClass).every((t) => t.answered === 0)).toBe(true);
  });
  it('summarizes reading by clef, missed notes, intervals and drift', () => {
    const r = readStats([
      name(true, 67, 'treble', 1000), name(true, 67, 'treble', 3000), name(false, 71), name(false, 71), name(false, 53, 'bass'),
      sing(2, 10, true, false), sing(2, 200, false), sing(-2, 5, true), sing(4, 0, true, true, -40), sing(-2, 0, true, false, 20),
    ]);
    expect(r.name.find((n) => n.clef === 'treble')).toMatchObject({ answered: 4, accuracy: 0.5, medianMs: 2000 });
    expect(r.missed[0]).toEqual({ midi: 71, clef: 'treble', misses: 2 });
    // Helped intervals don't count; up and down are kept apart.
    expect(r.intervals).toEqual([
      { semitones: 2, sung: 2, correct: 1 },
      { semitones: -2, sung: 2, correct: 2 },
    ]);
    expect(r.drift).toEqual({ phrases: 2, mean: -10, meanAbs: 30 });
    expect(r.settle).toEqual({ notes: 0, medianMs: null });
  });
  it('keeps how long each note took to find, and the level it was sung at', () => {
    const at = (settleMs: number) => entryFromReadSing({
      stage: 'five-steps', clef: 'treble', targetMidi: 62, sungMidi: 62, writtenInterval: 2, intervalCents: 0, correct: true,
      helped: false, driftCents: null, settleMs, strictness: 'relaxed', responseMs: 4000,
    });
    const entries = [at(200.4), at(900), at(1400)];
    expect(sanitizeHistory(JSON.parse(JSON.stringify(entries)))).toEqual(entries);
    expect(entries[0]).toMatchObject({ settleMs: 200, strictness: 'relaxed' });
    expect(readStats(entries).settle).toEqual({ notes: 3, medianMs: 900 });
  });
});
