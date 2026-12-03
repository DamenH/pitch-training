import { describe, expect, it } from 'vitest';
import { NoteSegmenter } from '../src/domain/noteSegmenter';
import { StablePitchTracker, type PitchObservation } from '../src/domain/pitch';
import { midiToFrequency } from '../src/domain/music';

function session() {
  const detector = new StablePitchTracker();
  const seg = new NoteSegmenter();
  let time = 0;
  const notes: number[] = [];
  function feed(ms: number, midi: number | ((t: number) => number) | null) {
    for (let end = time + ms; time < end; time += 16) {
      const m = typeof midi === 'function' ? midi(time) : midi;
      const obs: PitchObservation = { time, frequency: m === null ? 0 : midiToFrequency(m), clarity: 0.97, rms: m === null ? 0 : 0.08 };
      const step = seg.push(detector.push(obs));
      if (step.note !== null) notes.push(step.note);
    }
    return notes;
  }
  return { feed, notes, seg, now: () => time };
}

describe('note segmenter', () => {
  it('counts each held note once, in order', () => {
    const s = session();
    s.feed(700, 60);
    s.feed(700, 62);
    s.feed(700, 64);
    expect(s.notes.map(Math.round)).toEqual([60, 62, 64]);
  });
  it('ignores a scoop into the note', () => {
    const s = session();
    s.feed(150, (t) => 57 + (t / 150) * 3);
    s.feed(600, 60);
    expect(s.notes.map(Math.round)).toEqual([60]);
  });
  it('accepts vibrato around the note', () => {
    const s = session();
    s.feed(900, (t) => 62 + 0.15 * Math.sin(t / 30));
    expect(s.notes).toHaveLength(1);
    expect(s.notes[0]).toBeCloseTo(62, 0);
  });
  it('counts a repeated note only after a break', () => {
    const s = session();
    s.feed(1500, 60);
    expect(s.notes).toHaveLength(1);
    s.feed(250, null);
    s.feed(600, 60);
    expect(s.notes).toHaveLength(2);
  });
  it('counts a wrong note too: it is the singer’s answer', () => {
    const s = session();
    s.feed(600, 60);
    s.feed(600, 63.4);
    expect(s.notes[1]).toBeCloseTo(63.4, 1);
  });
  it('ignores a brief octave flip', () => {
    const s = session();
    s.feed(300, 55);
    s.feed(48, 67);
    s.feed(400, 55);
    expect(s.notes.map(Math.round)).toEqual([55]);
  });
  it('hears nothing while muted', () => {
    const s = session();
    for (let i = 0; i < 40; i++) {
      s.feed(16, 60);
      s.seg.mute(s.now());
    }
    expect(s.notes).toEqual([]);
  });
});
