// Written notes: a letter, an accidental and an octave, placed on a staff.
// MIDI numbers say how a note sounds; a staff also needs how it is spelled,
// because F♯ and G♭ sound the same but sit on different lines.

import { midiToFrequency } from './music';

/** Letter index: 0 = C, 1 = D, … 6 = B. */
export type Letter = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type Alter = -1 | 0 | 1;

export interface SpelledNote {
  letter: Letter;
  alter: Alter;
  /** Scientific octave: C4 is middle C. */
  octave: number;
}

export type Clef = 'treble' | 'bass';
export type Accidental = 'sharp' | 'flat' | 'natural';

export const LETTER_NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
const LETTER_SEMITONES = [0, 2, 4, 5, 7, 9, 11] as const;

export function toLetter(value: number): Letter {
  return ((((Math.round(value) % 7) + 7) % 7) as Letter);
}

/** Steps up from C0 counting letters only: C4 = 28, D4 = 29. */
export function diatonicIndex(note: SpelledNote): number {
  return note.octave * 7 + note.letter;
}

/** The natural note at a diatonic index. */
export function fromDiatonic(index: number, alter: Alter = 0): SpelledNote {
  return { letter: toLetter(index), alter, octave: Math.floor(index / 7) };
}

export function spelledMidi(note: SpelledNote): number {
  return (note.octave + 1) * 12 + LETTER_SEMITONES[note.letter] + note.alter;
}

export function spelledFrequency(note: SpelledNote): number {
  return midiToFrequency(spelledMidi(note));
}

/** Parse "C4", "F♯5", "Bb3". Throws on anything else; meant for tables and tests. */
export function note(text: string): SpelledNote {
  const match = /^([A-G])([#♯b♭]?)(-?\d)$/.exec(text);
  if (!match) throw new Error(`Not a note: ${text}`);
  const letter = LETTER_NAMES.indexOf(match[1] as (typeof LETTER_NAMES)[number]) as Letter;
  const alter: Alter = match[2] === '#' || match[2] === '♯' ? 1 : match[2] === 'b' || match[2] === '♭' ? -1 : 0;
  return { letter, alter, octave: Number(match[3]) };
}

export function alterSymbol(alter: Alter): string {
  return alter === 1 ? '♯' : alter === -1 ? '♭' : '';
}

/** "F♯" */
export function letterName(note: Pick<SpelledNote, 'letter' | 'alter'>): string {
  return LETTER_NAMES[note.letter] + alterSymbol(note.alter);
}

/** "F♯5" */
export function spelledName(note: SpelledNote): string {
  return `${letterName(note)}${note.octave}`;
}

/** "F sharp 5", for screen readers. */
export function spokenSpelledName(note: SpelledNote, withOctave = true): string {
  const alter = note.alter === 1 ? ' sharp' : note.alter === -1 ? ' flat' : '';
  return `${LETTER_NAMES[note.letter]}${alter}${withOctave ? ` ${note.octave}` : ''}`;
}

export function sameSpelling(a: SpelledNote, b: SpelledNote): boolean {
  return a.letter === b.letter && a.alter === b.alter && a.octave === b.octave;
}

// ---------------------------------------------------------------- staff

/** The bottom line of each clef: E4 for treble, G2 for bass. */
const BOTTOM_LINE: Record<Clef, number> = { treble: 4 * 7 + 2, bass: 2 * 7 + 4 };

/** Half-spaces up from the bottom line: 0 is the bottom line, 1 the first space, 8 the top line. */
export function staffStep(note: SpelledNote, clef: Clef): number {
  return diatonicIndex(note) - BOTTOM_LINE[clef];
}

/** The natural note at a staff step. */
export function noteAtStep(step: number, clef: Clef): SpelledNote {
  return fromDiatonic(BOTTOM_LINE[clef] + step);
}

export function isLine(step: number): boolean {
  return ((step % 2) + 2) % 2 === 0;
}

/** Steps of the ledger lines a note at `step` needs (empty on the staff). */
export function ledgerSteps(step: number): number[] {
  const out: number[] = [];
  for (let s = -2; s >= step; s -= 2) out.push(s);
  for (let s = 10; s <= step; s += 2) out.push(s);
  return out;
}

/** "the second line", "the space above the staff", "the first ledger line below". */
export function describeStep(step: number): string {
  const ORD = ['first', 'second', 'third', 'fourth', 'fifth'];
  if (step >= 0 && step <= 8) return isLine(step) ? `the ${ORD[step / 2]} line` : `the ${ORD[(step - 1) / 2]} space`;
  if (step === -1) return 'the space below the staff';
  if (step === 9) return 'the space above the staff';
  const below = step < 0;
  const ledger = below ? Math.floor(-step / 2) : Math.floor((step - 8) / 2);
  const ord = ORD[ledger - 1] ?? `${ledger}th`;
  if (isLine(step)) return `the ${ord} ledger line ${below ? 'below' : 'above'}`;
  return `${below ? 'below' : 'above'} the ${ord} ledger line`;
}

// ---------------------------------------------------------------- keys

/** A key: its number of sharps (positive) or flats (negative), and major or minor. */
export interface Key {
  fifths: number;
  mode: 'major' | 'minor';
}

export const C_MAJOR: Key = Object.freeze({ fifths: 0, mode: 'major' });

/** Letters in the order sharps are added (F C G D A E B); flats go in reverse. */
const SHARP_ORDER: readonly Letter[] = [3, 0, 4, 1, 5, 2, 6];
const FLAT_ORDER: readonly Letter[] = [6, 2, 5, 1, 4, 0, 3];

/** The alteration the key signature gives a letter. */
export function keyAlter(key: Key, letter: Letter): Alter {
  if (key.fifths > 0) return SHARP_ORDER.slice(0, key.fifths).includes(letter) ? 1 : 0;
  if (key.fifths < 0) return FLAT_ORDER.slice(0, -key.fifths).includes(letter) ? -1 : 0;
  return 0;
}

/** The letters a key signature alters, in the order they are written. */
export function signatureLetters(key: Key): Letter[] {
  return key.fifths >= 0 ? SHARP_ORDER.slice(0, key.fifths) : FLAT_ORDER.slice(0, -key.fifths);
}

/**
 * Where each sharp or flat of a signature sits, as staff steps, in the usual zigzag.
 * Treble sharps: F5 C5 G5 D5 A4 E5 B4. Treble flats: B4 E5 A4 D5 G4 C5 F4. Bass is a line lower in each.
 */
export function signatureSteps(key: Key, clef: Clef): number[] {
  const sharps = [8, 5, 9, 6, 3, 7, 4];
  const flats = [4, 7, 3, 6, 2, 5, 1];
  const steps = (key.fifths >= 0 ? sharps : flats).slice(0, Math.abs(key.fifths));
  return clef === 'treble' ? steps : steps.map((s) => s - 2);
}

/** The key's home note, as a letter and alteration. */
export function tonic(key: Key): { letter: Letter; alter: Alter } {
  // Walking the circle of fifths from C (major) or A (minor): each fifth is four letters up.
  const start = key.mode === 'major' ? 0 : 5;
  const letter = toLetter(start + 4 * key.fifths);
  return { letter, alter: keyAlter(key, letter) };
}

const MAJOR_NAMES: Record<number, string> = {
  [-7]: 'C♭', [-6]: 'G♭', [-5]: 'D♭', [-4]: 'A♭', [-3]: 'E♭', [-2]: 'B♭', [-1]: 'F',
  0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F♯', 7: 'C♯',
};

/** "G major", "D minor". */
export function keyName(key: Key): string {
  if (key.mode === 'major') return `${MAJOR_NAMES[key.fifths] ?? 'C'} major`;
  return `${letterName(tonic(key))} minor`;
}

/**
 * Which accidental to print before each note of a phrase. The phrase counts as one bar:
 * once a note is altered, later notes on the same line or space keep that alteration
 * until another accidental changes it.
 */
export function accidentalsFor(notes: readonly SpelledNote[], key: Key): (Accidental | null)[] {
  const current = new Map<number, Alter>();
  return notes.map((n) => {
    const index = diatonicIndex(n);
    const inForce = current.get(index) ?? keyAlter(key, n.letter);
    if (n.alter === inForce) return null;
    current.set(index, n.alter);
    return n.alter === 1 ? 'sharp' : n.alter === -1 ? 'flat' : 'natural';
  });
}

/**
 * A fractional staff position for a sounding pitch (fractional MIDI), for drawing where a
 * voice landed. Natural notes sit on their steps, and pitches between them are placed
 * proportionally, so a sharp or flat voice shows between lines.
 */
export function stepForMidi(midi: number, clef: Clef): number {
  const octave = Math.floor(midi / 12) - 1;
  const within = midi - (octave + 1) * 12;
  // Natural notes of this octave and C of the next, as [semitone, letter] pairs.
  const marks: [number, number][] = [[0, 0], [2, 1], [4, 2], [5, 3], [7, 4], [9, 5], [11, 6], [12, 7]];
  let i = 0;
  while (i < marks.length - 2 && within >= marks[i + 1]![0]) i++;
  const [s0, l0] = marks[i]!;
  const [s1, l1] = marks[i + 1]!;
  const letters = l0 + ((within - s0) / (s1 - s0)) * (l1 - l0);
  return octave * 7 + letters - BOTTOM_LINE[clef];
}
