<script lang="ts">
  import {
    ALL_PITCH_CLASSES,
    midiToFrequency,
    noteName,
    pitchClassName,
    spokenPitchClassName,
    type PitchClass,
  } from '../domain/music';
  import {
    allPitchClasses,
    type ReadClefChoice,
    DURATION_MAX,
    DURATION_MIN,
    naturalPitchClasses,
    normalizeVocalRange,
    OCTAVE_MAX,
    OCTAVE_MIN,
    togglePitchClass,
    TOLERANCE_MAX,
    TOLERANCE_MIN,
    VOCAL_MIDI_MAX,
    VOCAL_MIDI_MIN,
    VOCAL_PRESETS,
    normalizeTempoRange,
    TEMPO_TOLERANCE_MAX,
    TEMPO_TOLERANCE_MIN,
    WAVEFORM_LABELS,
    WAVEFORMS,
    type ScoringPolicy,
    type ChromaContrast,
    type ChromaMasker,
    type ReplayOctave,
    type ReferenceOctaves,
    type ReplayPolicy,
    type TempoIdentifyAnswer,
    type TempoTargetStyle,
    type Waveform,
  } from '../domain/settings';
  import { BPM_MAX, BPM_MIN, termForBpm } from '../domain/tempo';
  import { STRICTNESS, STRICTNESS_LEVELS, type Strictness } from '../domain/noteSegmenter';
  import { settings } from '../lib/settings.svelte';
  import { playMidi } from '../lib/playback';
  import { onPress } from '../lib/native';
  import InstallApp from '../components/InstallApp.svelte';
  import Icon from '../components/Icon.svelte';
  import Sheet from '../components/Sheet.svelte';
  import TempoMark from '../components/TempoMark.svelte';
  import { readProgress } from '../lib/readProgress.svelte';

  const s = $derived(settings.value);
  let notice = $state('');
  let confirmReset = $state(false);

  const octaves = Array.from({ length: OCTAVE_MAX - OCTAVE_MIN + 1 }, (_, i) => OCTAVE_MIN + i);
  const vocalNotes = Array.from({ length: VOCAL_MIDI_MAX - VOCAL_MIDI_MIN + 1 }, (_, i) => VOCAL_MIDI_MIN + i);

  const presetId = $derived(VOCAL_PRESETS.find((p) => p.low === s.vocalLow && p.high === s.vocalHigh)?.id ?? 'custom');

  function toggle(pc: PitchClass) {
    if (s.enabledPitchClasses.length === 1 && s.enabledPitchClasses[0] === pc) {
      notice = 'At least one note must stay enabled.';
      return;
    }
    notice = '';
    settings.update({ enabledPitchClasses: togglePitchClass(s.enabledPitchClasses, pc) });
  }

  function setVocal(low: number, high: number) {
    const r = normalizeVocalRange(low, high);
    settings.update({ vocalLow: r.low, vocalHigh: r.high });
  }

  function choosePreset(id: string) {
    const p = VOCAL_PRESETS.find((x) => x.id === id);
    if (p) setVocal(p.low, p.high);
  }

  // Every 5 BPM across the metronome's range and its top, plus the current ends (widening can land between).
  const tempos = $derived(
    [...new Set([
      ...Array.from({ length: Math.floor((BPM_MAX - BPM_MIN) / 5) + 1 }, (_, i) => BPM_MIN + i * 5),
      BPM_MAX,
      s.tempoMin,
      s.tempoMax,
    ])].sort((x, y) => x - y),
  );

  function setTempoRange(min: number, max: number) {
    const r = normalizeTempoRange(min, max);
    settings.update({ tempoMin: r.min, tempoMax: r.max });
  }

  function setOctaveMin(v: number) {
    settings.update({ playbackOctaveMin: v, playbackOctaveMax: Math.max(v, s.playbackOctaveMax) });
  }

  function setOctaveMax(v: number) {
    settings.update({ playbackOctaveMax: v, playbackOctaveMin: Math.min(v, s.playbackOctaveMin) });
  }

  function reset() {
    confirmReset = false;
    settings.reset();
  }

  const REPLAYS: [ReplayPolicy, string][] = [['unlimited', 'Unlimited'], ['single', 'Single play']];
  const REPLAY_OCTAVES: [ReplayOctave, string][] = [
    ['same', 'Same'],
    ['random', 'Random'],
    ['sweep', 'Up & down'],
  ];
  const CONTRASTS: [ChromaContrast, string][] = [
    ['far', 'Far apart'],
    ['semitone', 'Semitone'],
    ['fifth', 'Fifth'],
    ['mixed', 'Mixed'],
  ];
  const MASKERS: [ChromaMasker, string][] = [['off', 'Off'], ['short', 'Short'], ['long', 'Long']];
  const KEYBOARD_SIZES: [ReferenceOctaves, string][] = [[1, '1 octave'], [2, '2 octaves'], [3, '3 octaves']];
  const SCORING: [ScoringPolicy, string][] = [['pitch-class', 'Any octave'], ['exact', 'Exact octave']];
  const TARGET_STYLES: [TempoTargetStyle, string][] = [['number', 'Number'], ['mark', 'Mark'], ['term', 'Term']];
  const READ_CLEFS: [ReadClefChoice, string][] = [['auto', 'Auto'], ['treble', 'Treble'], ['bass', 'Bass']];
  let confirmReadReset = $state(false);
  const IDENTIFY_ANSWERS: [TempoIdentifyAnswer, string][] = [['term', 'Term'], ['number', 'Number']];
</script>

<div class="settings">
  <section aria-labelledby="notes-h">
    <h2 id="notes-h" class="eyebrow">Notes</h2>
    <fieldset class="pcs">
      <legend class="visually-hidden">Enabled notes</legend>
      {#each ALL_PITCH_CLASSES as pc (pc)}
        {@const on = s.enabledPitchClasses.includes(pc)}
        <label class:on>
          <input
            type="checkbox"
            checked={on}
            onchange={(e) => {
              toggle(pc);
              // Keep the checkbox in sync if the change was refused.
              (e.currentTarget as HTMLInputElement).checked = settings.value.enabledPitchClasses.includes(pc);
            }}
            aria-label={spokenPitchClassName(pc, s.spelling)}
          />
          <span aria-hidden="true">{pitchClassName(pc, s.spelling)}</span>
        </label>
      {/each}
    </fieldset>
    {#if notice}<p class="notice warn small" role="status">{notice}</p>{/if}
    <div class="row">
      <button type="button" class="btn small" onclick={() => settings.update({ enabledPitchClasses: allPitchClasses() })}>
        All 12 notes
      </button>
      <button type="button" class="btn small" onclick={() => settings.update({ enabledPitchClasses: naturalPitchClasses() })}>
        Naturals only
      </button>
    </div>
  </section>

  <section aria-labelledby="sound-h">
    <h2 id="sound-h" class="eyebrow">Sound</h2>
    <div class="item">
      <label class="field grow">
        <span>Instrument</span>
        <select value={s.waveform} onchange={(e) => settings.update({ waveform: e.currentTarget.value as Waveform })}>
          {#each WAVEFORMS as value (value)}
            <option {value}>{WAVEFORM_LABELS[value]}</option>
          {/each}
        </select>
      </label>
      <button type="button" class="btn" {...onPress(() => playMidi(69))}><Icon name="play" size={16} /> Test</button>
    </div>
    <label class="field item">
      <span>Volume <output>{Math.round(s.volume * 100)}%</output></span>
      <input
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={s.volume}
        oninput={(e) => settings.update({ volume: Number(e.currentTarget.value) })}
      />
    </label>
    <label class="item toggle">
      <span class="toggle-copy">
        <strong>Scramble before each new note or tempo</strong>
        <small>Play a brief random run of notes, or of uneven clicks for tempo, so you can't judge from the last one.</small>
      </span>
      <input
        type="checkbox"
        role="switch"
        class="switch"
        checked={s.scramble}
        onchange={(e) => settings.update({ scramble: e.currentTarget.checked })}
      />
    </label>
    <label class="field item">
      <span>Note length <output>{s.noteDuration.toFixed(1)} s</output></span>
      <input
        type="range"
        min={DURATION_MIN}
        max={DURATION_MAX}
        step="0.1"
        value={s.noteDuration}
        oninput={(e) => settings.update({ noteDuration: Number(e.currentTarget.value) })}
      />
    </label>
    {#if s.waveform === 'piano'}
      <p class="credit">
        <a href="https://archive.org/details/SalamanderGrandPianoV3" target="_blank" rel="noopener noreferrer"
          >Salamander Grand Piano</a
        >
        by Alexander Holm,
        <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener noreferrer">CC BY 3.0</a>;
        retuned to equal temperament.
      </p>
    {/if}
  </section>

  <section aria-labelledby="identify-h">
    <h2 id="identify-h" class="eyebrow">Identify &amp; Reference</h2>
    <div class="pair item">
      <label class="field">
        <span>Lowest octave</span>
        <select value={s.playbackOctaveMin} onchange={(e) => setOctaveMin(Number(e.currentTarget.value))}>
          {#each octaves as o (o)}<option value={o}>{o} (from {noteName((o + 1) * 12, s.spelling)})</option>{/each}
        </select>
      </label>
      <label class="field">
        <span>Highest octave</span>
        <select value={s.playbackOctaveMax} onchange={(e) => setOctaveMax(Number(e.currentTarget.value))}>
          {#each octaves as o (o)}<option value={o}>{o} (to {noteName((o + 1) * 12 + 11, s.spelling)})</option>{/each}
        </select>
      </label>
    </div>
    <div class="item">
<fieldset class="field">
      <legend>Replays</legend>
      <div class="segmented">
        {#each REPLAYS as [value, label] (value)}
          <label class:checked={s.replayPolicy === value}>
            <input type="radio" name="replay" {value} checked={s.replayPolicy === value}
              onchange={() => settings.update({ replayPolicy: value })} />
            {label}
          </label>
        {/each}
      </div>
    </fieldset>
    </div>
    <div class="item stacked">
<fieldset class="field">
      <legend>Notes mode: replay octave</legend>
      <div class="segmented">
        {#each REPLAY_OCTAVES as [value, label] (value)}
          <label class:checked={s.replayOctave === value}>
            <input type="radio" name="replay-octave" {value} checked={s.replayOctave === value}
              onchange={() => settings.update({ replayOctave: value })} />
            {label}
          </label>
        {/each}
      </div>
    </fieldset>
    <p class="muted small">Random plays the same note in another octave on each replay, so you hear it as one note across registers. Up &amp; down steps up through your octaves, then back down.</p>
    </div>
    <div class="item stacked">
<fieldset class="field">
      <legend>Chroma mode: different notes are</legend>
      <div class="segmented">
        {#each CONTRASTS as [value, label] (value)}
          <label class:checked={s.chromaContrast === value}>
            <input type="radio" name="chroma-contrast" {value} checked={s.chromaContrast === value}
              onchange={() => settings.update({ chromaContrast: value })} />
            {label}
          </label>
        {/each}
      </div>
    </fieldset>
    <p class="muted small">Far apart is easiest. A fifth is easily mistaken for an octave, so it is the hardest.</p>
    </div>
    <div class="item stacked">
<fieldset class="field">
      <legend>Chroma mode: masking notes</legend>
      <div class="segmented">
        {#each MASKERS as [value, label] (value)}
          <label class:checked={s.chromaMasker === value}>
            <input type="radio" name="chroma-masker" {value} checked={s.chromaMasker === value}
              onchange={() => settings.update({ chromaMasker: value })} />
            {label}
          </label>
        {/each}
      </div>
    </fieldset>
    <p class="muted small">Random notes play between the two notes (and before the first when you replay), so you can't hold the first note in memory. The numbered circles light up while each test note sounds.</p>
    </div>
  </section>

  <section aria-labelledby="sing-h">
    <h2 id="sing-h" class="eyebrow">Singing</h2>
    <label class="field item">
      <span>Vocal range</span>
      <select value={presetId} onchange={(e) => choosePreset(e.currentTarget.value)}>
        {#each VOCAL_PRESETS as p (p.id)}<option value={p.id}>{p.label}</option>{/each}
        <option value="custom" disabled={presetId !== 'custom'}>Custom</option>
      </select>
    </label>
    <div class="pair item">
      <label class="field">
        <span>Lowest note</span>
        <select value={s.vocalLow} onchange={(e) => setVocal(Number(e.currentTarget.value), s.vocalHigh)}>
          {#each vocalNotes as m (m)}<option value={m}>{noteName(m, s.spelling)} ({midiToFrequency(m).toFixed(0)} Hz)</option>{/each}
        </select>
      </label>
      <label class="field">
        <span>Highest note</span>
        <select value={s.vocalHigh} onchange={(e) => setVocal(s.vocalLow, Number(e.currentTarget.value))}>
          {#each vocalNotes as m (m)}<option value={m}>{noteName(m, s.spelling)} ({midiToFrequency(m).toFixed(0)} Hz)</option>{/each}
        </select>
      </label>
    </div>
    <div class="item">
<fieldset class="field">
      <legend>Counts as correct</legend>
      <div class="segmented">
        {#each SCORING as [value, label] (value)}
          <label class:checked={s.scoringPolicy === value}>
            <input type="radio" name="scoring" {value} checked={s.scoringPolicy === value}
              onchange={() => settings.update({ scoringPolicy: value })} />
            {label}
          </label>
        {/each}
      </div>
    </fieldset>
    </div>
    <label class="field item">
      <span>Tolerance <output>±{s.toleranceCents}¢</output></span>
      <input
        type="range"
        min={TOLERANCE_MIN}
        max={TOLERANCE_MAX}
        step="5"
        value={s.toleranceCents}
        oninput={(e) => settings.update({ toleranceCents: Number(e.currentTarget.value) })}
      />
    </label>
  </section>

  <section aria-labelledby="tempo-h">
    <h2 id="tempo-h" class="eyebrow">Tempo</h2>
    <div class="pair item">
      <label class="field">
        <span>Slowest</span>
        <select value={s.tempoMin} onchange={(e) => setTempoRange(Number(e.currentTarget.value), s.tempoMax)}>
          {#each tempos as b (b)}<option value={b}>{b} BPM ({termForBpm(b).name})</option>{/each}
        </select>
      </label>
      <label class="field">
        <span>Fastest</span>
        <select value={s.tempoMax} onchange={(e) => setTempoRange(s.tempoMin, Number(e.currentTarget.value))}>
          {#each tempos as b (b)}<option value={b}>{b} BPM ({termForBpm(b).name})</option>{/each}
        </select>
      </label>
    </div>
    <div class="item stacked">
<fieldset class="field">
      <legend>Show targets as</legend>
      <div class="segmented">
        {#each TARGET_STYLES as [value, label] (value)}
          <label class:checked={s.tempoTargetStyle === value}>
            <input type="radio" name="tempo-target-style" {value} checked={s.tempoTargetStyle === value}
              onchange={() => settings.update({ tempoTargetStyle: value })} />
            {label}
          </label>
        {/each}
      </div>
    </fieldset>
    <p class="muted small">
      A number (96 BPM), a metronome mark as on sheet music (<TempoMark bpm={96} />), or an Italian term
      (Andante), where anything in the term's range counts.
    </p>
    </div>
    <div class="item stacked">
<fieldset class="field">
      <legend>Identify tempo: answer with</legend>
      <div class="segmented">
        {#each IDENTIFY_ANSWERS as [value, label] (value)}
          <label class:checked={s.tempoIdentifyAnswer === value}>
            <input type="radio" name="tempo-identify-answer" {value} checked={s.tempoIdentifyAnswer === value}
              onchange={() => settings.update({ tempoIdentifyAnswer: value })} />
            {label}
          </label>
        {/each}
      </div>
    </fieldset>
    <p class="muted small">A term is one tap from a few broad choices; a number is scored in % like the other tempo exercises.</p>
    </div>
    <label class="field item">
      <span>Counts as correct within <output>±{s.tempoTolerancePct}%</output></span>
      <input
        type="range"
        min={TEMPO_TOLERANCE_MIN}
        max={TEMPO_TOLERANCE_MAX}
        step="1"
        value={s.tempoTolerancePct}
        oninput={(e) => settings.update({ tempoTolerancePct: Number(e.currentTarget.value) })}
      />
    </label>
  </section>

  <section aria-labelledby="read-h">
    <h2 id="read-h" class="eyebrow">Read</h2>
    <div class="item stacked">
<fieldset class="field">
      <legend>Clef for singing</legend>
      <div class="segmented">
        {#each READ_CLEFS as [value, label] (value)}
          <label class:checked={s.readClef === value}>
            <input type="radio" name="settings-read-clef" {value} checked={s.readClef === value}
              onchange={() => settings.update({ readClef: value })} />
            {label}
          </label>
        {/each}
      </div>
    </fieldset>
    <p class="muted small">Auto picks bass or treble from your vocal range.</p>
    </div>
    <label class="field item">
      <span>Before each phrase</span>
      <select value={s.readKeyReference} onchange={(e) => settings.update({ readKeyReference: e.currentTarget.value === 'note' ? 'note' : 'chord' })}>
        <option value="chord">Home chord, then the first note</option>
        <option value="note">Home note, then the first note</option>
      </select>
    </label>
    <label class="field item">
      <span>Singing strictness</span>
      <select value={s.readStrictness} onchange={(e) => settings.update({ readStrictness: e.currentTarget.value as Strictness })}>
        {#each STRICTNESS_LEVELS as level (level)}
          <option value={level}>{STRICTNESS[level].label}</option>
        {/each}
      </select>
      <small class="muted">{STRICTNESS[s.readStrictness].description}</small>
    </label>
    <label class="item toggle">
      <span>Play the note after naming it</span>
      <input type="checkbox" role="switch" class="switch" checked={s.readPlayOnAnswer}
        onchange={(e) => settings.update({ readPlayOnAnswer: e.currentTarget.checked })} />
    </label>
    <label class="item toggle">
      <span>Show my voice on the staff while singing</span>
      <input type="checkbox" role="switch" class="switch" checked={s.readShowPitch}
        onchange={(e) => settings.update({ readShowPitch: e.currentTarget.checked })} />
    </label>
    <div class="item">
      <button type="button" class="btn danger small" onclick={() => { confirmReadReset = true; }}>Reset Read progress</button>
    </div>
  </section>

  <section aria-labelledby="disp-h">
    <h2 id="disp-h" class="eyebrow">Display &amp; data</h2>
    <div class="item">
<fieldset class="field">
      <legend>Note names</legend>
      <div class="segmented">
        <label class:checked={s.spelling === 'sharps'}>
          <input type="radio" name="spelling" checked={s.spelling === 'sharps'} onchange={() => settings.update({ spelling: 'sharps' })} />
          Sharps ♯
        </label>
        <label class:checked={s.spelling === 'flats'}>
          <input type="radio" name="spelling" checked={s.spelling === 'flats'} onchange={() => settings.update({ spelling: 'flats' })} />
          Flats ♭
        </label>
      </div>
    </fieldset>
    </div>
    <div class="item stacked">
<fieldset class="field">
      <legend>Reference keyboard</legend>
      <div class="segmented">
        {#each KEYBOARD_SIZES as [value, label] (value)}
          <label class:checked={s.referenceOctaves === value}>
            <input type="radio" name="reference-octaves" {value} checked={s.referenceOctaves === value}
              onchange={() => settings.update({ referenceOctaves: value })} />
            {label}
          </label>
        {/each}
      </div>
    </fieldset>
    <p class="muted small">Extra octaves sit around the one you pick, on wide screens only.</p>
    </div>
    <label class="item toggle">
      <span>Keep history</span>
      <input
        type="checkbox"
        role="switch"
        class="switch"
        checked={s.historyEnabled}
        onchange={(e) => settings.update({ historyEnabled: e.currentTarget.checked })}
      />
    </label>
    <div class="item">
      <button type="button" class="btn danger small" onclick={() => { confirmReset = true; }}>Reset settings</button>
    </div>
  </section>

  <InstallApp />
</div>

<Sheet bind:open={confirmReadReset} label="Reset Read progress">
  <p class="sheet-title">Reset Read progress?</p>
  <p class="sheet-text">Both paths start again from the first stage. History is kept.</p>
  <button type="button" class="btn danger block" onclick={() => { readProgress.reset(); confirmReadReset = false; }}>Reset progress</button>
  <button type="button" class="btn plain block" onclick={() => { confirmReadReset = false; }}>Cancel</button>
</Sheet>

<Sheet bind:open={confirmReset} label="Reset settings">
  <p class="sheet-title">Reset all settings?</p>
  <p class="sheet-text">History and saved pieces are kept.</p>
  <button type="button" class="btn danger block" onclick={reset}>Reset settings</button>
  <button type="button" class="btn plain block" onclick={() => { confirmReset = false; }}>Cancel</button>
</Sheet>

<style>
  /* Sections flow into two balanced columns when there is room. */
  .settings {
    column-gap: var(--space-6);
  }

  @container (min-width: 760px) {
    .settings {
      columns: 2;
    }
  }

  .settings > :global(section) {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
    margin-bottom: var(--space-6);
    break-inside: avoid;
  }

  .item {
    padding-top: var(--space-3);
    border-top: 1px solid var(--hairline);
  }

  div.item {
    display: flex;
    align-items: flex-end;
    gap: var(--space-3);
  }

  div.item.stacked {
    flex-direction: column;
    align-items: stretch;
    gap: var(--space-2);
  }

  div.item.stacked p {
    margin: 0;
  }

  div.item > .field {
    flex: 1;
  }

  .grow {
    flex: 1;
  }

  .pair {
    display: grid !important;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }

  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    font-weight: 600;
  }

  .toggle-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .toggle-copy small {
    color: var(--text-muted);
    font-weight: 400;
  }

  .pcs {
    border: 0;
    margin: 0;
    padding: 0;
    min-width: 0;
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 6px;
  }

  @media (max-width: 380px) {
    .pcs {
      grid-template-columns: repeat(4, 1fr);
    }
  }

  .pcs label {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    border-radius: var(--radius-sm);
    font-weight: 700;
    background: var(--surface-2);
    color: var(--text-muted);
    -webkit-user-select: none;
    user-select: none;
    transition:
      background-color 120ms,
      color 120ms;
  }

  .pcs label.on {
    background: var(--accent);
    color: var(--accent-text);
  }

  .pcs label:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .pcs input {
    position: absolute;
    inset: 0;
    opacity: 0;
    margin: 0;
  }

  output {
    font-weight: 400;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .credit {
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
</style>
