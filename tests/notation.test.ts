import { describe, expect, it } from 'vitest';
import {
  accidentalsFor,
  describeStep,
  keyAlter,
  keyName,
  ledgerSteps,
  note,
  noteAtStep,
  signatureSteps,
  spelledMidi,
  spelledName,
  staffStep,
  stepForMidi,
  tonic,
  type Key,
} from '../src/domain/notation';

const major = (fifths: number): Key => ({ fifths, mode: 'major' });
const minor = (fifths: number): Key => ({ fifths, mode: 'minor' });

describe('spelled notes', () => {
  it('converts to MIDI, keeping enharmonic spellings apart', () => {
    expect(spelledMidi(note('C4'))).toBe(60);
    expect(spelledMidi(note('A4'))).toBe(69);
    expect(spelledMidi(note('F#4'))).toBe(66);
    expect(spelledMidi(note('Gb4'))).toBe(66);
    expect(spelledMidi(note('B3'))).toBe(59);
    expect(spelledName(note('Bb2'))).toBe('B♭2');
  });
});

describe('staff positions', () => {
  it('puts the treble lines on E G B D F and bass lines on G B D F A', () => {
    expect(['E4', 'G4', 'B4', 'D5', 'F5'].map((n) => staffStep(note(n), 'treble'))).toEqual([0, 2, 4, 6, 8]);
    expect(['G2', 'B2', 'D3', 'F3', 'A3'].map((n) => staffStep(note(n), 'bass'))).toEqual([0, 2, 4, 6, 8]);
    expect(spelledName(noteAtStep(1, 'treble'))).toBe('F4');
    expect(spelledName(noteAtStep(7, 'bass'))).toBe('G3');
  });
  it('places middle C one ledger line below treble and above bass', () => {
    expect(staffStep(note('C4'), 'treble')).toBe(-2);
    expect(staffStep(note('C4'), 'bass')).toBe(10);
    expect(ledgerSteps(-2)).toEqual([-2]);
    expect(ledgerSteps(-5)).toEqual([-2, -4]);
    expect(ledgerSteps(12)).toEqual([10, 12]);
    expect(ledgerSteps(11)).toEqual([10]);
    expect(ledgerSteps(4)).toEqual([]);
  });
  it('describes lines, spaces and ledger lines', () => {
    expect(describeStep(2)).toBe('the second line');
    expect(describeStep(5)).toBe('the third space');
    expect(describeStep(-1)).toBe('the space below the staff');
    expect(describeStep(-2)).toBe('the first ledger line below');
    expect(describeStep(-3)).toBe('below the first ledger line');
    expect(describeStep(12)).toBe('the second ledger line above');
  });
  it('places sung pitches between lines in proportion', () => {
    expect(stepForMidi(64, 'treble')).toBeCloseTo(0); // E4
    expect(stepForMidi(67, 'treble')).toBeCloseTo(2); // G4
    expect(stepForMidi(66, 'treble')).toBeCloseTo(1.5); // F♯4, between F and G
    expect(stepForMidi(64.5, 'treble')).toBeCloseTo(0.5); // a quarter-tone sharp E sits halfway to F
  });
});

describe('keys', () => {
  it('knows which letters a signature alters', () => {
    expect(keyAlter(major(1), 3)).toBe(1); // F♯ in G
    expect(keyAlter(major(1), 0)).toBe(0);
    expect(keyAlter(major(-2), 6)).toBe(-1); // B♭ in B♭
    expect(keyAlter(major(-2), 2)).toBe(-1); // E♭
    expect(keyAlter(major(-2), 5)).toBe(0);
  });
  it('finds the tonic of major and minor keys', () => {
    expect(keyName(major(0))).toBe('C major');
    expect(keyName(major(3))).toBe('A major');
    expect(keyName(major(-3))).toBe('E♭ major');
    expect(keyName(minor(0))).toBe('A minor');
    expect(keyName(minor(-1))).toBe('D minor');
    expect(keyName(minor(2))).toBe('B minor');
    expect(tonic(major(-1))).toEqual({ letter: 3, alter: 0 });
  });
  it('writes signatures in the usual places', () => {
    // Treble sharps F5 C5 G5; bass a line lower.
    expect(signatureSteps(major(3), 'treble')).toEqual([8, 5, 9]);
    expect(signatureSteps(major(3), 'bass')).toEqual([6, 3, 7]);
    // Treble flats B4 E5 A4.
    expect(signatureSteps(major(-3), 'treble')).toEqual([4, 7, 3]);
  });
  it('prints accidentals only against the key and what came earlier in the phrase', () => {
    const g = major(1);
    expect(accidentalsFor([note('F#4'), note('G4'), note('F4'), note('F4'), note('F#4')], g)).toEqual([
      null, null, 'natural', null, 'sharp',
    ]);
    expect(accidentalsFor([note('C#4'), note('C#4'), note('C#5')], major(0))).toEqual(['sharp', null, 'sharp']);
  });
});
