// Read → Name: a note on a staff, and you name it. Stages add one thing at a time.

import {
  C_MAJOR,
  describeStep,
  diatonicIndex,
  fromDiatonic,
  keyAlter,
  keyName,
  LETTER_NAMES,
  letterName,
  note,
  signatureLetters,
  spelledName,
  staffStep,
  toLetter,
  type Alter,
  type Clef,
  type Key,
  type Letter,
  type SpelledNote,
} from './notation';
import { MASTERY_MEDIAN_MS, REVIEW_SHARE, weightedPick, type MasteryRule } from './mastery';

/** What an answer must include. */
export type NameAnswerKind = 'letter' | 'accidental' | 'octave';

export interface NameStage {
  id: string;
  /** Short title for the stage chip and path. */
  title: string;
  /** One line about what it adds. */
  detail: string;
  answer: NameAnswerKind;
  /** Draw both staves (the octave stage). */
  grand?: boolean;
  /** A new item for this stage. */
  make: (rng: () => number) => NameItem;
  /** Every distinct note the stage uses (without accidentals or keys), for the path and stats. */
  pool: readonly { clef: Clef; note: SpelledNote }[];
}

export interface NameItem {
  clef: Clef;
  note: SpelledNote;
  key: Key;
  grand: boolean;
  /** The stage this item came from (differs from the current one for review items). */
  stage: string;
}

export interface NameAnswer {
  letter: Letter;
  alter: Alter;
  octave?: number;
}

const notes = (clef: Clef, names: string) => names.split(' ').map((n) => ({ clef, note: note(n) }));
const range = (clef: Clef, from: string, to: string) => {
  const out: { clef: Clef; note: SpelledNote }[] = [];
  for (let d = diatonicIndex(note(from)); d <= diatonicIndex(note(to)); d++) out.push({ clef, note: fromDiatonic(d) });
  return out;
};

function pick<T>(items: readonly T[], rng: () => number): T {
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))]!;
}

const TREBLE_STAFF = range('treble', 'D4', 'G5');
const BASS_STAFF = range('bass', 'F2', 'B3');

/** Notes that sit on the staff or just outside it, from a plain pool, in C major. */
function plain(id: string, pool: { clef: Clef; note: SpelledNote }[]) {
  return (rng: () => number): NameItem => {
    const p = pick(pool, rng);
    return { clef: p.clef, note: p.note, key: C_MAJOR, grand: false, stage: id };
  };
}

/** Accidentals that read naturally: no E♯, B♯, F♭ or C♭ at this stage. */
function withAccidental(n: SpelledNote, rng: () => number): SpelledNote {
  const options: Alter[] = [0, 1, -1].filter((a) => {
    if (a === 1) return n.letter !== 2 && n.letter !== 6;
    if (a === -1) return n.letter !== 3 && n.letter !== 0;
    return true;
  }) as Alter[];
  // Mostly altered notes: the stage is about reading the accidental.
  const altered = options.filter((a) => a !== 0);
  const alter = rng() < 0.8 && altered.length > 0 ? pick(altered, rng) : 0;
  return { ...n, alter };
}

const SIGNATURE_KEYS: readonly Key[] = [-3, -2, -1, 1, 2, 3].map((fifths) => ({ fifths, mode: 'major' as const }));

const LEDGER_TREBLE = notes('treble', 'A3 B3 C4 A5 B5 C6 D6');
const LEDGER_BASS = notes('bass', 'C2 D2 E2 C4 D4 E4');
const GRAND_RANGE = [...range('bass', 'C2', 'B3'), ...range('treble', 'C4', 'C6')];

export const NAME_STAGES: readonly NameStage[] = [
  {
    id: 'treble-landmarks',
    title: 'Treble landmarks',
    detail: 'G on the second line, C in the third space, and middle C below the staff.',
    answer: 'letter',
    pool: notes('treble', 'G4 C5 C4'),
    make: plain('treble-landmarks', notes('treble', 'G4 C5 C4')),
  },
  {
    id: 'treble-lines',
    title: 'Treble lines',
    detail: 'E G B D F, bottom to top.',
    answer: 'letter',
    pool: notes('treble', 'E4 G4 B4 D5 F5'),
    make: plain('treble-lines', notes('treble', 'E4 G4 B4 D5 F5')),
  },
  {
    id: 'treble-spaces',
    title: 'Treble spaces',
    detail: 'F A C E, bottom to top.',
    answer: 'letter',
    pool: notes('treble', 'F4 A4 C5 E5'),
    make: plain('treble-spaces', notes('treble', 'F4 A4 C5 E5')),
  },
  {
    id: 'treble-staff',
    title: 'Treble staff',
    detail: 'Every line and space, and the spaces just outside (D4 to G5).',
    answer: 'letter',
    pool: TREBLE_STAFF,
    make: plain('treble-staff', TREBLE_STAFF),
  },
  {
    id: 'bass-landmarks',
    title: 'Bass landmarks',
    detail: 'F between the clef’s dots, C in the second space, and middle C above the staff.',
    answer: 'letter',
    pool: notes('bass', 'F3 C3 C4'),
    make: plain('bass-landmarks', notes('bass', 'F3 C3 C4')),
  },
  {
    id: 'bass-lines',
    title: 'Bass lines',
    detail: 'G B D F A, bottom to top.',
    answer: 'letter',
    pool: notes('bass', 'G2 B2 D3 F3 A3'),
    make: plain('bass-lines', notes('bass', 'G2 B2 D3 F3 A3')),
  },
  {
    id: 'bass-spaces',
    title: 'Bass spaces',
    detail: 'A C E G, bottom to top.',
    answer: 'letter',
    pool: notes('bass', 'A2 C3 E3 G3'),
    make: plain('bass-spaces', notes('bass', 'A2 C3 E3 G3')),
  },
  {
    id: 'bass-staff',
    title: 'Bass staff',
    detail: 'Every line and space, and the spaces just outside (F2 to B3).',
    answer: 'letter',
    pool: BASS_STAFF,
    make: plain('bass-staff', BASS_STAFF),
  },
  {
    id: 'both-clefs',
    title: 'Both clefs',
    detail: 'Treble or bass at random: check the clef first.',
    answer: 'letter',
    pool: [...TREBLE_STAFF, ...BASS_STAFF],
    make: plain('both-clefs', [...TREBLE_STAFF, ...BASS_STAFF]),
  },
  {
    id: 'ledger-lines',
    title: 'Ledger lines',
    detail: 'Up to two ledger lines above and below, in both clefs.',
    answer: 'letter',
    pool: [...LEDGER_TREBLE, ...LEDGER_BASS],
    make: plain('ledger-lines', [...LEDGER_TREBLE, ...LEDGER_BASS]),
  },
  {
    id: 'accidentals',
    title: 'Sharps and flats',
    detail: 'A sharp or flat before the note changes its name: answer F♯, not F.',
    answer: 'accidental',
    pool: [...TREBLE_STAFF, ...BASS_STAFF],
    make: (rng) => {
      const p = pick([...TREBLE_STAFF, ...BASS_STAFF], rng);
      return { clef: p.clef, note: withAccidental(p.note, rng), key: C_MAJOR, grand: false, stage: 'accidentals' };
    },
  },
  {
    id: 'key-signatures',
    title: 'Key signatures',
    detail: 'Sharps or flats at the start of the staff apply to every note on that letter.',
    answer: 'accidental',
    pool: [...TREBLE_STAFF, ...BASS_STAFF],
    make: (rng) => {
      const key = pick(SIGNATURE_KEYS, rng);
      const clef: Clef = rng() < 0.5 ? 'treble' : 'bass';
      const pool = clef === 'treble' ? TREBLE_STAFF : BASS_STAFF;
      // Half the time a letter the signature changes, so it can't be ignored.
      const altered = signatureLetters(key);
      const affected = pool.filter((p) => altered.includes(p.note.letter));
      const p = rng() < 0.5 && affected.length > 0 ? pick(affected, rng) : pick(pool, rng);
      return { clef, note: { ...p.note, alter: keyAlter(key, p.note.letter) }, key, grand: false, stage: 'key-signatures' };
    },
  },
  {
    id: 'grand-staff',
    title: 'Grand staff and octaves',
    detail: 'Both staves at once. Name the note and its octave: C4, not just C.',
    answer: 'octave',
    grand: true,
    pool: GRAND_RANGE,
    make: (rng) => {
      const p = pick(GRAND_RANGE, rng);
      return { clef: p.clef, note: p.note, key: C_MAJOR, grand: true, stage: 'grand-staff' };
    },
  },
];

export const NAME_STAGE_IDS = NAME_STAGES.map((s) => s.id);

export function nameStage(id: string): NameStage {
  return NAME_STAGES.find((s) => s.id === id) ?? NAME_STAGES[0]!;
}

/** Name stages are mastered by accuracy and speed. */
export const NAME_RULE: MasteryRule = { medianMs: MASTERY_MEDIAN_MS };

/** The stage to start at: bass voices begin with the bass clef. */
export function firstNameStage(vocalLow: number, vocalHigh: number): string {
  return (vocalLow + vocalHigh) / 2 < 55 ? 'bass-landmarks' : 'treble-landmarks';
}

/** Weight key: the note as written on its clef (keys and grand staff don't matter). */
export function nameItemId(item: Pick<NameItem, 'clef' | 'note'>): string {
  return `${item.clef}:${spelledName(item.note)}`;
}

function sameItem(a: NameItem, b: NameItem): boolean {
  return a.clef === b.clef && diatonicIndex(a.note) === diatonicIndex(b.note) && a.note.alter === b.note.alter;
}

/**
 * The next item: usually from the current stage, sometimes a review from an earlier stage with
 * the same kind of answer. Missed notes come up more often. Never the same note twice running.
 */
export function nextNameItem(
  stageId: string,
  weights: Readonly<Record<string, number>>,
  rng: () => number,
  previous?: NameItem,
): NameItem {
  const index = NAME_STAGES.findIndex((s) => s.id === stageId);
  const stage = NAME_STAGES[Math.max(0, index)]!;
  const earlier = NAME_STAGES.slice(0, Math.max(0, index)).filter((s) => s.answer === stage.answer && !s.grand);
  const source = earlier.length > 0 && !stage.grand && rng() < REVIEW_SHARE ? pick(earlier, rng) : stage;
  // Draw a few candidates and pick by weight, so missed notes return sooner.
  const candidates: NameItem[] = [];
  for (let i = 0; i < 12; i++) {
    const item = source.make(rng);
    if (!previous || !sameItem(item, previous)) candidates.push(item);
  }
  if (candidates.length === 0) return source.make(rng);
  return weightedPick(candidates, (c) => weights[nameItemId(c)] ?? 1, rng);
}

export function checkName(item: NameItem, answer: NameAnswer): boolean {
  const stage = nameStage(item.stage);
  if (answer.letter !== item.note.letter) return false;
  if (stage.answer !== 'letter' && answer.alter !== item.note.alter) return false;
  if (stage.answer === 'octave' && answer.octave !== item.note.octave) return false;
  return true;
}

/** The correct answer, written as the stage asks for it: "B", "F♯", "C4". */
export function answerText(item: NameItem): string {
  const stage = nameStage(item.stage);
  if (stage.answer === 'letter') return LETTER_NAMES[item.note.letter];
  if (stage.answer === 'octave') return spelledName(item.note);
  return letterName(item.note);
}

// ---------------------------------------------------------------- landmarks

interface Landmark {
  note: SpelledNote;
  where: string;
}

const LANDMARKS: Record<Clef, Landmark[]> = {
  treble: [
    { note: note('C4'), where: 'middle C, on the ledger line below the staff' },
    { note: note('G4'), where: 'G, on the second line, where the treble clef curls' },
    { note: note('C5'), where: 'C, in the third space' },
  ],
  bass: [
    { note: note('C3'), where: 'C, in the second space' },
    { note: note('F3'), where: 'F, on the fourth line, between the clef’s dots' },
    { note: note('C4'), where: 'middle C, on the ledger line above the staff' },
  ],
};

export interface Explanation {
  /** Staff steps from the landmark to the note, and their letters. */
  walk: { clef: Clef; steps: number[]; letters: string[] };
  text: string;
}

/** How to find the note from the nearest landmark, for showing after a miss. */
export function explain(item: NameItem): Explanation {
  const target = diatonicIndex(item.note);
  const landmark = LANDMARKS[item.clef]
    .map((l) => ({ ...l, distance: Math.abs(diatonicIndex(l.note) - target) }))
    .sort((a, b) => a.distance - b.distance)[0]!;
  const from = diatonicIndex(landmark.note);
  const dir = target >= from ? 1 : -1;
  const steps: number[] = [];
  const letters: string[] = [];
  for (let d = from; d !== target + dir; d += dir) {
    steps.push(staffStep(fromDiatonic(d), item.clef));
    letters.push(LETTER_NAMES[toLetter(d)]);
  }
  const where = describeStep(staffStep(item.note, item.clef));
  let text =
    landmark.distance === 0
      ? `This is a landmark: ${landmark.where}.`
      : `Start from the landmark ${landmark.where}. Count ${dir > 0 ? 'up' : 'down'} ${letters.join(', ')}: the note on ${where} is ${letters[letters.length - 1]}.`;
  if (item.note.alter !== 0) {
    const sign = item.note.alter === 1 ? 'sharp' : 'flat';
    text +=
      item.key.fifths !== 0 && keyAlter(item.key, item.note.letter) === item.note.alter
        ? ` The key signature (${keyName(item.key)}) has ${letterName(item.note)}, so every ${LETTER_NAMES[item.note.letter]} is ${sign}: ${letterName(item.note)}.`
        : ` The ${sign} before it makes it ${letterName(item.note)}.`;
  }
  if (nameStage(item.stage).answer === 'octave') {
    text += ` Octaves start on C, and middle C is C4, so this is ${spelledName(item.note)}.`;
  }
  return { walk: { clef: item.clef, steps, letters }, text };
}
