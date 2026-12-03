import { describe, expect, it } from 'vitest';
import { NoteSegmenter, type Strictness, type SungNote } from '../src/domain/noteSegmenter';
import { StablePitchTracker, type PitchObservation } from '../src/domain/pitch';
import { midiToFrequency } from '../src/domain/music';

function session(level: Strictness = 'standard') {
  const detector = new StablePitchTracker();
  const seg = new NoteSegmenter(level);
  let time = 0;
  let open = false;
  const notes: SungNote[] = [];
  function feed(ms: number, midi: number | ((t: number) => number) | null) {
    for (let end = time + ms; time < end; time += 16) {
      const m = typeof midi === 'function' ? midi(time) : midi;
      const obs: PitchObservation = { time, frequency: m === null ? 0 : midiToFrequency(m), clarity: 0.97, rms: m === null ? 0 : 0.08 };
      const step = seg.push(detector.push(obs));
      open = step.open;
      if (step.note !== null) notes.push(step.note);
    }
    return notes;
  }
  const pitches = () => notes.map((n) => Math.round(n.midi));
  return { feed, notes, pitches, seg, now: () => time, isOpen: () => open };
}

describe('note segmenter', () => {
  it('takes each note when you pause after it, in order', () => {
    const s = session();
    for (const m of [60, 62, 64]) {
      s.feed(600, m);
      s.feed(250, null);
    }
    expect(s.pitches()).toEqual([60, 62, 64]);
  });

  it('keeps a note open while it is sung', () => {
    const s = session();
    s.feed(2000, 60);
    expect(s.notes).toHaveLength(0);
    expect(s.isOpen()).toBe(true);
    s.feed(250, null);
    expect(s.notes).toHaveLength(1);
    expect(s.isOpen()).toBe(false);
  });

  it('lets you search for the pitch: the settled end counts, and the search time is reported', () => {
    for (const level of ['relaxed', 'standard'] as const) {
      const s = session(level);
      s.feed(450, 58.9);
      s.feed(700, 60);
      s.feed(250, null);
      expect(s.notes).toHaveLength(1);
      expect(s.notes[0]!.midi).toBeCloseTo(60, 1);
      expect(s.notes[0]!.settleMs).toBeGreaterThan(350);
      expect(s.notes[0]!.settleMs).toBeLessThan(700);
    }
  });

  it('reports no search time for a note sung straight on the pitch', () => {
    const s = session();
    s.feed(700, 60);
    s.feed(250, null);
    expect(s.notes[0]!.settleMs).toBeLessThan(80);
  });

  it('ignores a scoop into the note', () => {
    const s = session();
    s.feed(150, (t) => 57 + (t / 150) * 3);
    s.feed(600, 60);
    s.feed(250, null);
    expect(s.pitches()).toEqual([60]);
  });

  it('splits held legato notes at Standard and Strict, but waits for a pause at Relaxed', () => {
    for (const [level, expected] of [['standard', [60, 62]], ['strict', [60, 62]], ['relaxed', [62]]] as const) {
      const s = session(level);
      s.feed(1000, 60);
      s.feed(1000, 62);
      s.feed(250, null);
      expect(s.pitches(), level).toEqual(expected);
    }
  });

  it('scores the whole note at Strict, only its end otherwise', () => {
    const strict = session('strict');
    strict.feed(600, 59.6);
    strict.feed(600, 60);
    strict.feed(250, null);
    const standard = session('standard');
    standard.feed(600, 59.6);
    standard.feed(600, 60);
    standard.feed(250, null);
    expect(strict.notes[0]!.midi).toBeLessThan(59.95);
    expect(standard.notes[0]!.midi).toBeCloseTo(60, 2);
  });

  it('accepts vibrato around the note', () => {
    const s = session();
    s.feed(900, (t) => 62 + 0.15 * Math.sin(t / 30));
    s.feed(250, null);
    expect(s.notes).toHaveLength(1);
    expect(s.notes[0]!.midi).toBeCloseTo(62, 0);
  });

  it('counts a repeated note after a break', () => {
    const s = session();
    s.feed(1500, 60);
    s.feed(250, null);
    s.feed(600, 60);
    s.feed(250, null);
    expect(s.pitches()).toEqual([60, 60]);
  });

  it('counts a wrong note too: it is the singer’s answer', () => {
    const s = session();
    s.feed(600, 60);
    s.feed(250, null);
    s.feed(600, 63.4);
    s.feed(250, null);
    expect(s.notes[1]!.midi).toBeCloseTo(63.4, 1);
  });

  it('ignores a brief octave flip and a short blip', () => {
    const s = session();
    s.feed(300, 55);
    s.feed(48, 67);
    s.feed(400, 55);
    s.feed(250, null);
    s.feed(100, 70);
    s.feed(250, null);
    expect(s.pitches()).toEqual([55]);
  });

  it('hears nothing while muted', () => {
    const s = session();
    for (let i = 0; i < 40; i++) {
      s.feed(16, 60);
      s.seg.mute(s.now());
    }
    s.feed(250, null);
    expect(s.notes).toEqual([]);
  });
});
