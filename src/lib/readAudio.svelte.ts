// Read → Sing playback. While the app is playing, the microphone could hear it through the
// speakers, so `readAudio.playing` stays true until a moment after the last note dies away
// and singing capture ignores everything in that time.

import { playTimeline, type TimedNote } from '../audio/synth';
import { midiToFrequency } from '../domain/music';
import { diatonicIndex, fromDiatonic, keyAlter, spelledMidi } from '../domain/notation';
import type { Phrase } from '../domain/readSing';
import { settings } from './settings.svelte';

export const readAudio = $state({ playing: false });

/** Extra quiet time after playback before the microphone listens again (room echo, piano tail). */
const TAIL_MS = 180;
let run = 0;

function play(notes: readonly TimedNote[], onstart?: (i: number) => void): Promise<void> {
  const mine = ++run;
  readAudio.playing = true;
  return playTimeline(notes, settings.value.waveform, onstart).finally(
    () =>
      new Promise<void>((resolve) =>
        setTimeout(() => {
          if (mine === run) readAudio.playing = false;
          resolve();
        }, TAIL_MS),
      ),
  );
}

const note = (midi: number, at: number, duration: number, volume = settings.value.volume): TimedNote => ({
  frequency: midiToFrequency(midi),
  at,
  duration,
  volume,
});

/** The phrase's home note, as it sounds (in the same octave as the phrase's tonic). */
export function tonicMidi(phrase: Phrase): number {
  const first = phrase.notes[0]!;
  const home = fromDiatonic(diatonicIndex(first) - phrase.degrees[0]!.step);
  return spelledMidi({ ...home, alter: keyAlter(phrase.key, home.letter) }) + phrase.shift;
}

/**
 * Set the key, then play the given note: the home chord (or just the home note), a pause,
 * and the first note of the phrase. `octave` moves everything into the octave you sing in.
 */
export function playKeyIntro(phrase: Phrase, octave = 0): Promise<void> {
  const s = settings.value;
  const root = tonicMidi(phrase) + 12 * octave;
  const third = phrase.key.mode === 'major' ? 4 : 3;
  const chord = s.readKeyReference === 'chord' ? [root, root + third, root + 7] : [root];
  const quiet = s.volume * 0.75;
  return play([
    ...chord.map((m) => note(m, 0, 1.2, quiet)),
    note(phrase.sounding[0]! + 12 * octave, 1.9, 1.3),
  ]);
}

/** One note, such as the given note again or a hint. */
export function playReadNote(midi: number): Promise<void> {
  return play([note(midi, 0, 1.1)]);
}

/** A run of notes at a steady walking pace, calling `onstart(i)` as each starts. */
export function playReadLine(midis: readonly number[], onstart?: (i: number) => void): Promise<void> {
  return play(midis.map((m, i) => note(m, i * 0.75, 0.7)), onstart);
}
