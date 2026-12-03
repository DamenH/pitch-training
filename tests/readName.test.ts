import { describe, expect, it } from 'vitest';
import { answerText, checkName, explain, firstNameStage, NAME_STAGES, nextNameItem, type NameItem } from '../src/domain/readName';
import { C_MAJOR, keyAlter, note, staffStep } from '../src/domain/notation';

function rng(seed = 7) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

describe('Read → Name stages', () => {
  it('keep every stage’s notes in a readable place', () => {
    const r = rng();
    for (const stage of NAME_STAGES) {
      for (let i = 0; i < 200; i++) {
        const item = stage.make(r);
        const step = staffStep(item.note, item.clef);
        expect(step).toBeGreaterThanOrEqual(-5);
        expect(step).toBeLessThanOrEqual(13);
        if (stage.answer === 'letter') expect(item.note.alter).toBe(0);
        if (stage.id === 'key-signatures') expect(item.note.alter).toBe(keyAlter(item.key, item.note.letter));
        if (stage.id === 'accidentals') expect(['E#', 'B#', 'Fb', 'Cb']).not.toContain(`${'CDEFGAB'[item.note.letter]}${item.note.alter === 1 ? '#' : item.note.alter === -1 ? 'b' : ''}`);
      }
    }
  });
  it('never repeats a note straight away', () => {
    const r = rng(3);
    let prev = nextNameItem('treble-landmarks', {}, r);
    for (let i = 0; i < 100; i++) {
      const next = nextNameItem('treble-landmarks', {}, r, prev);
      expect(next.note).not.toEqual(prev.note);
      prev = next;
    }
  });
  it('mixes in review from earlier stages with the same answer', () => {
    const r = rng(11);
    const stages = new Set<string>();
    for (let i = 0; i < 300; i++) stages.add(nextNameItem('bass-staff', {}, r).stage);
    expect(stages.has('bass-staff')).toBe(true);
    expect(stages.has('treble-lines')).toBe(true);
    for (let i = 0; i < 100; i++) expect(nextNameItem('grand-staff', {}, r).stage).toBe('grand-staff');
  });
  it('starts bass voices on the bass clef', () => {
    expect(firstNameStage(40, 64)).toBe('bass-landmarks');
    expect(firstNameStage(48, 67)).toBe('treble-landmarks');
  });
});

describe('checking names', () => {
  const item = (stage: string, n: string, key = C_MAJOR): NameItem => ({ clef: 'treble', note: note(n), key, grand: stage === 'grand-staff', stage });
  it('asks only for what the stage teaches', () => {
    expect(checkName(item('treble-lines', 'G4'), { letter: 4, alter: 0 })).toBe(true);
    expect(checkName(item('treble-lines', 'G4'), { letter: 5, alter: 0 })).toBe(false);
    expect(checkName(item('accidentals', 'F#4'), { letter: 3, alter: 0 })).toBe(false);
    expect(checkName(item('accidentals', 'F#4'), { letter: 3, alter: 1 })).toBe(true);
    expect(checkName(item('grand-staff', 'C4'), { letter: 0, alter: 0, octave: 5 })).toBe(false);
    expect(checkName(item('grand-staff', 'C4'), { letter: 0, alter: 0, octave: 4 })).toBe(true);
    expect(answerText(item('grand-staff', 'C4'))).toBe('C4');
    expect(answerText(item('accidentals', 'Bb4'))).toBe('B♭');
  });
});

describe('explaining a miss', () => {
  it('walks from the nearest landmark', () => {
    const e = explain({ clef: 'treble', note: note('E5'), key: C_MAJOR, grand: false, stage: 'treble-spaces' });
    expect(e.walk.letters).toEqual(['C', 'D', 'E']);
    expect(e.walk.steps).toEqual([5, 6, 7]);
    expect(e.text).toContain('the fourth space is E');
    const down = explain({ clef: 'bass', note: note('A2'), key: C_MAJOR, grand: false, stage: 'bass-spaces' });
    expect(down.walk.letters).toEqual(['C', 'B', 'A']);
    expect(down.text).toContain('Count down');
  });
  it('names a landmark as one, and explains signatures', () => {
    expect(explain({ clef: 'treble', note: note('G4'), key: C_MAJOR, grand: false, stage: 'treble-lines' }).text).toContain('This is a landmark');
    const sig = explain({ clef: 'treble', note: note('F#5'), key: { fifths: 1, mode: 'major' }, grand: false, stage: 'key-signatures' });
    expect(sig.text).toContain('G major');
    expect(sig.text).toContain('F♯');
  });
});
