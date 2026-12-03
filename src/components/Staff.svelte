<script lang="ts" module>
  import type { Clef, Key, SpelledNote } from '../domain/notation';

  export type StaffNoteState = 'plain' | 'given' | 'current' | 'done' | 'good' | 'close' | 'bad' | 'faint';

  export interface StaffNote {
    note: SpelledNote;
    /** On a grand staff: which staff it is written on. Defaults to the staff's clef. */
    clef?: Clef;
    state?: StaffNoteState;
    /** Where the voice landed, as a fractional staff step on this note's staff. */
    sung?: number | null;
    /** Small text under the note, such as "given". */
    caption?: string;
  }

  /** A walk from a landmark to the note, drawn as faint steps (Read → Name after a miss). */
  export interface StaffWalk {
    clef: Clef;
    /** Staff steps from the landmark (first) to the note (last). */
    steps: number[];
    /** Letter for each step. */
    letters: string[];
  }
</script>

<script lang="ts">
  import {
    accidentalsFor,
    C_MAJOR,
    isLine,
    ledgerSteps,
    signatureSteps,
    staffStep,
  } from '../domain/notation';
  import { GLYPHS, GLYPH_BOTTOM_LINE, GLYPH_STAFF_SPACE } from './notationGlyphs';

  let {
    clef,
    notes,
    keySig = C_MAJOR,
    label,
    walk = null,
    live = null,
    cursor = null,
    size = 'large',
  }: {
    /** 'grand' draws treble over bass, joined by a brace line. */
    clef: Clef | 'grand';
    notes: StaffNote[];
    keySig?: Key;
    label: string;
    walk?: StaffWalk | null;
    /** A live voice position (fractional step) drawn beside the note at `cursor`. */
    live?: number | null;
    cursor?: number | null;
    size?: 'large' | 'medium';
  } = $props();

  // Units: a staff space is 10, so a step (line to space) is 5.
  const SPACE = 10;
  const STEP = SPACE / 2;
  const GAP_STEPS = 10; // Bass top line to treble bottom line on a grand staff.
  const NOTE_W = 26;
  const k = SPACE / GLYPH_STAFF_SPACE;

  const staves = $derived<Clef[]>(clef === 'grand' ? ['treble', 'bass'] : [clef]);
  const clefOf = (n: StaffNote): Clef => (clef === 'grand' ? (n.clef ?? 'treble') : clef);

  // The vertical range: the staff plus room for ledger lines and walks.
  const range = $derived.by(() => {
    let lo = -3;
    let hi = 11;
    for (const n of notes) {
      const s = staffStep(n.note, clefOf(n));
      if (clef === 'grand') continue;
      lo = Math.min(lo, s - 2);
      hi = Math.max(hi, s + 2);
      if (n.sung != null) {
        lo = Math.min(lo, Math.floor(n.sung) - 1);
        hi = Math.max(hi, Math.ceil(n.sung) + 1);
      }
    }
    if (walk && clef !== 'grand') for (const s of walk.steps) {
      lo = Math.min(lo, s - 3);
      hi = Math.max(hi, s + 3);
    }
    return { lo: Math.max(lo, -12), hi: Math.min(hi, 20) };
  });

  const captions = $derived(notes.some((n) => n.caption));
  const top = 6;
  /** y of the bottom line of each staff. */
  const baseY = $derived.by(() => {
    if (clef === 'grand') {
      const treble = top + 13 * STEP;
      return { treble, bass: treble + (8 + GAP_STEPS) * STEP } as Record<Clef, number>;
    }
    const y = top + range.hi * STEP;
    return { treble: y, bass: y } as Record<Clef, number>;
  });
  const bottom = $derived(
    clef === 'grand' ? baseY.bass + 5 * STEP : baseY[staves[0]!] - range.lo * STEP,
  );
  const height = $derived(bottom + (captions || cursor !== null ? 14 : 6));

  const y = (step: number, c: Clef) => baseY[c] - step * STEP;

  const sigWidth = $derived(Math.abs(keySig.fifths) * 8);
  const startX = $derived(44 + sigWidth + (walk ? 20 : 4));
  const accidentals = $derived(accidentalsFor(notes.map((n) => n.note), keySig));
  /** Note centres: each slot widens to make room for its accidental. */
  const xs = $derived.by(() => {
    let x = startX;
    return notes.map((_, i) => {
      const a = accidentals[i];
      x += (a ? ACC_W[a] : 0) + NOTE_W / 2;
      const centre = x;
      x += NOTE_W / 2;
      return centre;
    });
  });
  // Short staves still get some length, so a single note doesn't sit on a stub.
  const width = $derived(Math.max(startX + 2 * NOTE_W, (xs.length ? xs[xs.length - 1]! + NOTE_W / 2 : startX + NOTE_W)) + 4);
  const noteX = (i: number) => xs[i] ?? startX + NOTE_W / 2;

  function glyph(x: number, bottomLineY: number, offsetY = 0): string {
    return `translate(${x} ${bottomLineY + offsetY}) scale(${k} ${-k}) translate(0 ${-GLYPH_BOTTOM_LINE})`;
  }

  /**
   * Accidentals drawn in engraving proportions (a sharp about three spaces tall and one wide),
   * centred on their line or space at (0, 0). Font accidentals are shaped for text and too wide here.
   */
  const ACCIDENTALS = {
    sharp:
      'M-2.6 -12.5h1.1v25h-1.1zM1.5 -14h1.1v25h-1.1z' +
      'M-4.6 -2.2V-4.8L4.6 -7.8v2.6zM-4.6 6V3.4L4.6 0.4V3z',
    natural:
      'M-2.6 -13.5h1.1v17.2h-1.1zM1.5 -3.7h1.1v17.2h-1.1z' +
      'M-2.6 -1.6V-4L2.6 -5.8v2.4zM-2.6 5.8V3.4L2.6 1.6V4z',
    flat:
      'M-3 -16h1.1v21.5h-1.1z' +
      'M-1.9 5.5C2 3 4.4 0.4 3.8 -2.1C3.2 -4.6 0.2 -4.4 -1.9 -1.8v1.9C-0.4 -2.2 1.8 -2.8 2.2 -1.4C2.7 0.3 0.6 2.5 -1.9 4z',
  } as const;
  /** Width each accidental takes before its note, in staff units. */
  const ACC_W = { sharp: 10.5, natural: 8, flat: 9 } as const;

  /** A whole note: an outer ellipse with a tilted hole, as one even-odd path. */
  function wholeNote(cx: number, cy: number): string {
    const rx = 6.4;
    const ry = 4.7;
    const ix = 3.4;
    const iy = 2.3;
    const t = (-35 * Math.PI) / 180;
    const sx = cx - ix * Math.cos(t);
    const sy = cy - ix * Math.sin(t);
    const ex = cx + ix * Math.cos(t);
    const ey = cy + ix * Math.sin(t);
    return (
      `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z` +
      `M${sx} ${sy}A${ix} ${iy} -35 1 0 ${ex} ${ey}A${ix} ${iy} -35 1 0 ${sx} ${sy}Z`
    );
  }

  const linesOf = [0, 2, 4, 6, 8];
</script>

<svg
  class="staff {size}"
  viewBox={`0 0 ${width} ${height}`}
  style:--w={`${width}`}
  style:--h={`${height}`}
  role="img"
  aria-label={label}
>
  {#each staves as c (c)}
    {#each linesOf as s (s)}
      <line class="line" x1="4" x2={width - 2} y1={y(s, c)} y2={y(s, c)} />
    {/each}
    <path class="glyph" d={GLYPHS[c === 'treble' ? 'gClef' : 'fClef'].d} transform={glyph(9, baseY[c])} />
    {#each signatureSteps(keySig, c) as s, i (i)}
      <path class="glyph" d={ACCIDENTALS[keySig.fifths > 0 ? 'sharp' : 'flat']} transform={`translate(${48 + i * 8} ${y(s, c)})`} />
    {/each}
  {/each}
  {#if clef === 'grand'}
    <line class="line bar" x1="4" x2="4" y1={y(8, 'treble')} y2={y(0, 'bass')} />
  {/if}
  <line class="line" x1="4" x2="4" y1={y(8, staves[0]!)} y2={y(0, staves[0]!)} />

  {#if walk}
    {@const wc = walk.clef}
    {@const last = walk.steps.length - 1}
    {#each walk.steps.slice(0, last) as s, i (i)}
      {@const x = startX - 10 + (i / Math.max(1, last)) * (noteX(0) - startX + 2)}
      {#each ledgerSteps(s) as ls (ls)}
        <line class="ledger faint" x1={x - 5} x2={x + 5} y1={y(ls, wc)} y2={y(ls, wc)} />
      {/each}
      <ellipse class="walk" class:landmark={i === 0} cx={x} cy={y(s, wc)} rx={i === 0 ? 4.6 : 2.6} ry={i === 0 ? 3.4 : 2.1} />
      <text class="walk-letter" class:landmark={i === 0} x={x} y={y(s, wc) + (isLine(s) ? -6 : -5.5)}>{walk.letters[i]}</text>
    {/each}
  {/if}

  {#each notes as n, i (i)}
    {@const c = clefOf(n)}
    {@const s = staffStep(n.note, c)}
    {@const x = noteX(i)}
    {@const state = n.state ?? 'plain'}
    <g class="note {state}">
      {#each ledgerSteps(s) as ls (ls)}
        <line class="ledger" x1={x - 10} x2={x + 10} y1={y(ls, c)} y2={y(ls, c)} />
      {/each}
      {#if accidentals[i]}
        {@const a = accidentals[i]!}
        <path class="head" d={ACCIDENTALS[a]} transform={`translate(${x - 7 - ACC_W[a] / 2} ${y(s, c)})`} />
      {/if}
      <path class="head" fill-rule="evenodd" d={wholeNote(x, y(s, c))} />
      {#if n.sung != null}
        <line class="sung-tail" x1={x + 7} x2={x + 11} y1={y(s, c)} y2={y(n.sung, c)} />
        <circle class="sung" cx={x + 11} cy={y(n.sung, c)} r="2.2" />
      {/if}
      {#if i === cursor && live != null}
        <circle class="live" cx={x + 11} cy={y(live, c)} r="2.4" />
      {/if}
      {#if n.caption}
        <text class="caption" x={x} y={height - 3}>{n.caption}</text>
      {/if}
      {#if i === cursor}
        <rect class="cursor" x={x - 7} y={height - 5} width="14" height="2.2" rx="1.1" />
      {/if}
    </g>
  {/each}
</svg>

<style>
  .staff {
    display: block;
    margin-inline: auto;
    height: auto;
    overflow: visible;
    color: var(--text);
    -webkit-user-select: none;
    user-select: none;
  }
  /* Staff spaces of about 28 px for single notes and 20 px for phrases, never wider than the page. */
  .large {
    width: min(100%, calc(var(--w) * 2.8px));
  }
  .medium {
    width: min(100%, calc(var(--w) * 2px));
  }
  /* Phones on their side: sized by height, so a grand staff still leaves room for the answers. */
  @media (orientation: landscape) and (max-height: 500px) {
    .large,
    .medium {
      width: auto;
      max-width: 100%;
      height: min(50vh, calc(var(--h) * 1.6px));
    }
  }
  .line,
  .ledger {
    stroke: currentColor;
    stroke-width: 0.9;
    opacity: 0.7;
  }
  .bar {
    stroke-width: 1.2;
  }
  .glyph {
    fill: currentColor;
  }
  .head {
    fill: currentColor;
    transition: fill 160ms;
  }
  .note.given .head {
    fill: var(--accent);
  }
  .note.current .head {
    fill: var(--text);
  }
  .note.done .head {
    fill: var(--text-muted);
  }
  .note.good .head,
  .note.good .sung {
    fill: var(--good);
  }
  .note.close .head,
  .note.close .sung {
    fill: var(--warn);
  }
  .note.bad .head,
  .note.bad .sung {
    fill: var(--bad);
  }
  .note.faint {
    opacity: 0.35;
  }
  .sung {
    fill: var(--text-muted);
  }
  .sung-tail {
    stroke: var(--text-muted);
    stroke-width: 0.6;
    opacity: 0.6;
  }
  .live {
    fill: var(--accent);
    opacity: 0.85;
  }
  .caption {
    font-size: 6px;
    font-weight: 600;
    text-anchor: middle;
    fill: var(--text-muted);
  }
  .cursor {
    fill: var(--accent);
    animation: blink 1.2s ease-in-out infinite;
  }
  .walk {
    fill: var(--text-muted);
    opacity: 0.55;
  }
  .walk.landmark {
    fill: var(--accent);
    opacity: 0.8;
  }
  .ledger.faint {
    opacity: 0.35;
  }
  .walk-letter {
    font-size: 5.5px;
    font-weight: 700;
    text-anchor: middle;
    fill: var(--text-muted);
  }
  .walk-letter.landmark {
    fill: var(--accent);
  }
  @keyframes blink {
    50% {
      opacity: 0.35;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .cursor {
      animation: none;
    }
  }
</style>
