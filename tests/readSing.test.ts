import { describe, expect, it } from 'vitest';
import { clefForVoice, intervalStatus, nextPhrase, phraseIntervals, scorePhrase, SING_STAGES, voiceShift } from '../src/domain/readSing';
import { accidentalsFor, keyAlter, spelledMidi, staffStep } from '../src/domain/notation';

function rng(seed = 5) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}
const bass = { low: 40, high: 64 };
const middle = { low: 48, high: 67 };

describe('phrases', () => {
  it('follow each stage’s rules and fit the voice', () => {
    const r = rng();
    for (const stage of SING_STAGES) {
      for (let i = 0; i < 60; i++) {
        const range = i % 2 ? bass : middle;
        const p = nextPhrase(stage.id, range, clefForVoice(range), {}, () => (r() < 0.2 ? 0.99 : r()));
        // Review phrases come from another stage; check lengths only for the stage's own.
        if (p.stage === stage.id) {
          expect(p.notes.length).toBeGreaterThanOrEqual(stage.length[0] + (stage.chromatic ? 1 : 0));
          expect(p.notes.length).toBeLessThanOrEqual(stage.length[1] + (stage.chromatic ? 1 : 0));
        }
        if (stage.id === 'steps-from-home') expect(p.degrees[0]!.step).toBe(0);
        // No repeated notes, intervals within an octave.
        for (const iv of phraseIntervals(p)) {
          expect(iv).not.toBe(0);
          expect(Math.abs(iv)).toBeLessThanOrEqual(12);
        }
        // Written mostly on the staff.
        for (const n of p.notes) {
          expect(staffStep(n, p.clef)).toBeGreaterThanOrEqual(-4);
          expect(staffStep(n, p.clef)).toBeLessThanOrEqual(12);
        }
        // Sounding notes are the written ones moved by octaves, inside the voice range.
        p.notes.forEach((n, j) => expect(p.sounding[j]! - spelledMidi(n)).toBe(p.shift));
        expect(Math.abs(p.shift % 12)).toBe(0);
        for (const m of p.sounding) {
          expect(m).toBeGreaterThanOrEqual(range.low - 2);
          expect(m).toBeLessThanOrEqual(range.high + 2);
        }
      }
    }
  });
  it('steps only at the step stages', () => {
    const r = rng(9);
    for (let i = 0; i < 50; i++) {
      const p = nextPhrase('five-steps', middle, 'treble', {}, r);
      if (p.stage !== 'five-steps') continue;
      for (let j = 1; j < p.degrees.length; j++) expect(Math.abs(p.degrees[j]!.step - p.degrees[j - 1]!.step)).toBe(1);
    }
  });
  it('writes key signatures and only the chromatic notes as accidentals', () => {
    const r = rng(13);
    let sawChromatic = false;
    for (let i = 0; i < 40; i++) {
      const p = nextPhrase('chromatic', middle, 'treble', {}, r);
      const acc = accidentalsFor(p.notes, p.key);
      p.notes.forEach((n, j) => {
        if (p.degrees[j]!.chroma === 0) expect(n.alter).toBe(keyAlter(p.key, n.letter));
      });
      if (p.stage === 'chromatic') {
        expect(p.degrees.some((d) => d.chroma !== 0)).toBe(true);
        sawChromatic ||= acc.some((a) => a !== null);
      }
    }
    expect(sawChromatic).toBe(true);
  });
  it('prefers intervals you missed', () => {
    const count = (weights: Record<string, number>) => {
      const r = rng(21);
      let n = 0;
      for (let i = 0; i < 300; i++) n += phraseIntervals(nextPhrase('steps-and-skips', middle, 'treble', weights, r)).filter((x) => x === 4).length;
      return n;
    };
    expect(count({ i4: 6 })).toBeGreaterThan(count({}) * 1.2);
  });
});

describe('voice placement', () => {
  it('moves by octaves into range', () => {
    expect(voiceShift([60, 64, 67], middle)).toBe(0);
    expect(voiceShift([72, 76, 79], middle)).toBe(-12);
    expect(voiceShift([67, 72, 76], bass)).toBe(-12);
    expect(clefForVoice(bass)).toBe('bass');
    expect(clefForVoice({ low: 60, high: 84 })).toBe('treble');
  });
});

describe('scoring', () => {
  const phrase = { sounding: [60, 62, 64, 67] };
  it('scores intervals from what was actually sung', () => {
    // Sung a semitone flat from the start, and the intervals right: all good, no drift.
    const r = scorePhrase(phrase, [59, 61, 63, 66], 40);
    expect(r.echoOk).toBe(false);
    expect(r.intervals.map((i) => i.status)).toEqual(['good', 'good', 'good']);
    expect(r.drift).toBeCloseTo(0);
  });
  it('separates a misread from drift', () => {
    const r = scorePhrase(phrase, [60, 62, 65, 68], 40);
    expect(r.intervals.map((i) => i.status)).toEqual(['good', 'bad', 'good']);
    expect(r.correct).toBe(2);
    expect(r.drift).toBeNull();
    const drifting = scorePhrase(phrase, [60, 61.7, 63.4, 66.2], 40);
    expect(drifting.intervals.every((i) => i.status === 'good' || i.status === 'close')).toBe(true);
    expect(drifting.drift).toBeCloseTo(-80);
  });
  it('accepts a phrase sung an octave below, and flags an octave slip', () => {
    const low = scorePhrase(phrase, [48, 50, 52, 55], 40);
    expect(low.echoOctave).toBe(-1);
    expect(low.echoOk).toBe(true);
    expect(low.correct).toBe(3);
    expect(intervalStatus(1210, 40)).toBe('octave');
    expect(intervalStatus(-1190, 40)).toBe('octave');
    expect(intervalStatus(60, 40)).toBe('close');
    expect(intervalStatus(100, 40)).toBe('bad');
  });
  it('marks helped notes', () => {
    expect(scorePhrase(phrase, [60, 62, 64, 67], 40, [false, false, true]).intervals[1]!.helped).toBe(true);
  });
});
