<script lang="ts" module>
  import type { Phrase } from '../domain/readSing';

  interface Session {
    phrase: Phrase;
    fresh: boolean;
    phrases: number;
    right: number;
    total: number;
    moreHelp: boolean;
  }

  // Like the other tabs, Read keeps its phrase and tally while you visit other screens.
  let session: Session | undefined;
</script>

<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import {
    clefForVoice,
    intervalId,
    intervalName,
    nextPhrase,
    scorePhrase,
    SING_STAGES,
    singRule,
    singStage,
    type PhraseResult,
  } from '../domain/readSing';
  import { keyName, letterName, stepForMidi } from '../domain/notation';
  import { NoteSegmenter, strictnessRules, type SungNote } from '../domain/noteSegmenter';
  import { entryFromReadSing } from '../domain/history';
  import { stopAll } from '../audio/synth';
  import { history } from '../lib/history.svelte';
  import { mic } from '../lib/mic.svelte';
  import { settings } from '../lib/settings.svelte';
  import { readProgress } from '../lib/readProgress.svelte';
  import { playKeyIntro, playReadLine, playReadNote, readAudio } from '../lib/readAudio.svelte';
  import { signedCents } from '../lib/format';
  import { shouldIgnoreShortcut } from '../lib/keys';
  import { haptic } from '../lib/native';
  import Staff, { type StaffNote } from '../components/Staff.svelte';
  import StagePath from '../components/StagePath.svelte';
  import StagePrompt from '../components/StagePrompt.svelte';
  import ReadOptions from '../components/ReadOptions.svelte';
  import MicPanel from '../components/MicPanel.svelte';
  import Icon from '../components/Icon.svelte';

  const s = $derived(settings.value);
  const range = $derived({ low: s.vocalLow, high: s.vocalHigh });
  const clef = $derived(s.readClef === 'auto' ? clefForVoice(range) : s.readClef);
  const stageId = $derived(readProgress.value.sing.current);
  const stage = $derived(singStage(stageId));
  const stageNumber = $derived(SING_STAGES.findIndex((x) => x.id === stageId) + 1);
  const rules = $derived(strictnessRules(s.readStrictness));

  function fresh(): Phrase {
    const v = settings.value;
    const r = { low: v.vocalLow, high: v.vocalHigh };
    const c = v.readClef === 'auto' ? clefForVoice(r) : v.readClef;
    const p = readProgress.value.sing;
    return nextPhrase(p.current, r, c, p.weights, Math.random);
  }

  const saved = untrack(() => session);
  let phrase = $state<Phrase>(
    untrack(() => (saved && saved.fresh && saved.phrase.stage === stageId && saved.phrase.clef === clef ? saved.phrase : fresh())),
  );
  type Phase = 'ready' | 'intro' | 'singing' | 'done';
  let phase = $state<Phase>('ready');
  let sung = $state<number[]>([]);
  /** How long each sung note took to settle (ms). */
  let settles = $state<number[]>([]);
  let helped = $state<boolean[]>([]);
  let result = $state<PhraseResult | null>(null);
  /** A note is being sung and hasn't ended yet. */
  let hearing = $state(false);
  let playing = $state<number | null>(null);
  let phrases = $state(saved?.phrases ?? 0);
  let right = $state(saved?.right ?? 0);
  let total = $state(saved?.total ?? 0);
  let moreHelp = $state(saved?.moreHelp ?? false);
  let pathOpen = $state(false);
  let optionsOpen = $state(false);
  let prompt = $state<null | { kind: 'mastered' | 'struggling'; target: string }>(null);
  let startedAt = 0;

  const segmenter = new NoteSegmenter(untrack(() => settings.value.readStrictness));
  $effect(() => segmenter.setLevel(s.readStrictness));
  const cursor = $derived(phase === 'singing' ? sung.length : null);
  /** Octaves between the played given note and your echo of it, once you've sung it. */
  const echoOctave = $derived(sung.length > 0 ? Math.round((sung[0]! - phrase.sounding[0]!) / 12) : 0);

  // Singing capture: notes are taken from the microphone only while singing, never while the app plays.
  $effect(() => {
    const live = mic.live;
    if (phase !== 'singing') return;
    untrack(() => {
      if (readAudio.playing) {
        segmenter.mute(performance.now());
        hearing = false;
        return;
      }
      const step = segmenter.push(live);
      hearing = step.open;
      if (step.note !== null) addNote(step.note);
    });
  });

  function addNote(note: SungNote) {
    sung = [...sung, note.midi];
    settles = [...settles, note.settleMs];
    haptic('tap');
    if (sung.length >= phrase.notes.length) {
      finish();
      return;
    }
    const i = sung.length;
    if (moreHelp && Math.abs(phrase.sounding[i]! - phrase.sounding[i - 1]!) > 4) hint();
  }

  async function start() {
    if (mic.status !== 'running') {
      await mic.start();
      // The status changes during the await, which TypeScript can't see.
      if ((mic.status as string) !== 'running') return;
    }
    prompt = null;
    sung = [];
    settles = [];
    helped = [];
    result = null;
    hearing = false;
    phase = 'intro';
    const id = phrase.id;
    await playKeyIntro(phrase);
    if (phase !== 'intro' || phrase.id !== id) return;
    mic.resetTracking();
    segmenter.reset(performance.now());
    startedAt = performance.now();
    phase = 'singing';
  }

  function restart() {
    stopAll();
    readAudio.playing = false;
    void start();
  }

  function next() {
    stopAll();
    phrase = fresh();
    phase = 'ready';
    prompt = null;
    void start();
  }

  function hint() {
    if (phase !== 'singing') return;
    const i = sung.length;
    if (i >= 1) helped[i] = true;
    void playReadNote(phrase.sounding[i]! + 12 * echoOctave);
  }

  function replayGiven() {
    if (phase !== 'singing' && phase !== 'done') return;
    void playReadNote(phrase.sounding[0]! + 12 * echoOctave);
  }

  function finish() {
    phase = 'done';
    hearing = false;
    const level = s.readStrictness;
    const r = scorePhrase(phrase, sung, rules.toleranceCents, helped);
    result = r;
    const ms = performance.now() - startedAt;
    phrases += 1;
    const id = phrase.stage;
    const rule = singRule(id);
    let outcome;
    if (r.intervals.length === 0) {
      // The echo stage: the given note sung back is the whole exercise.
      total += 1;
      if (r.echoOk) right += 1;
      history.add(entryFromReadSing({
        stage: id, clef: phrase.clef, targetMidi: phrase.sounding[0]! + 12 * r.echoOctave, sungMidi: sung[0]!,
        writtenInterval: 0, intervalCents: r.echoCents, correct: r.echoOk, helped: false, driftCents: null, settleMs: settles[0] ?? null, strictness: level, responseMs: ms,
      }));
      outcome = readProgress.record('sing', id, { correct: r.echoOk, ms: 0 }, rule);
    } else {
      let o = null;
      for (const iv of r.intervals) {
        const good = iv.status === 'good';
        total += 1;
        if (good) right += 1;
        const last = iv.index === r.intervals.length;
        history.add(entryFromReadSing({
          stage: id, clef: phrase.clef, targetMidi: phrase.sounding[iv.index]! + 12 * r.echoOctave, sungMidi: sung[iv.index]!,
          writtenInterval: iv.written, intervalCents: iv.cents, correct: good, helped: iv.helped,
          driftCents: last ? r.drift : null, settleMs: settles[iv.index] ?? null, strictness: level, responseMs: ms,
        }));
        o = readProgress.record('sing', id, { correct: good, ms: 0, helped: iv.helped }, rule, [{ id: intervalId(iv.written), correct: good }]);
        if (o.newlyMastered || o.struggling) outcome = o;
      }
      outcome ??= o;
    }
    if (outcome && id === stageId) {
      const after = readProgress.next('sing', stageId);
      const before = readProgress.previous('sing', stageId);
      if (outcome.newlyMastered && after) {
        prompt = { kind: 'mastered', target: after };
        moreHelp = false;
      } else if (outcome.struggling && before) prompt = { kind: 'struggling', target: before };
    }
    haptic(r.intervals.length === 0 ? (r.echoOk ? 'success' : 'error') : r.correct === r.intervals.length ? 'success' : 'error');
  }

  async function hearIt() {
    await playReadLine(phrase.sounding.map((m) => m + 12 * echoOctave), (i) => { playing = i; });
    playing = null;
  }

  async function hearMe() {
    await playReadLine(sung, (i) => { playing = i; });
    playing = null;
  }

  function goTo(id: string) {
    readProgress.setCurrent('sing', id);
    prompt = null;
    next();
  }

  function onkeydown(e: KeyboardEvent) {
    if (shouldIgnoreShortcut(e) || pathOpen || optionsOpen) return;
    if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
      if (phase === 'ready') {
        e.preventDefault();
        void start();
      } else if (phase === 'done') {
        e.preventDefault();
        next();
      }
    } else if ((e.key === 'h' || e.key === 'H') && phase === 'singing') {
      e.preventDefault();
      hint();
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      replayGiven();
    }
  }

  onDestroy(() => {
    session = { phrase, fresh: phase === 'ready' || phase === 'intro', phrases, right, total, moreHelp };
    mic.stop();
    stopAll();
    readAudio.playing = false;
  });

  /** Where a sung pitch sits on the page: moved by the octaves between your voice and the writing. */
  const onPage = (midi: number) => stepForMidi(midi - 12 * echoOctave - phrase.shift, phrase.clef);

  const notes = $derived.by((): StaffNote[] =>
    phrase.notes.map((note, i) => {
      if (i === 0) {
        const state = phase === 'done' && result && result.intervals.length === 0 ? (result.echoOk ? 'good' : 'bad') : 'given';
        return { note, state: playing === 0 ? 'current' : state, caption: phrase.notes.length > 1 ? 'given' : undefined, sung: phase === 'done' || sung.length > 0 ? (sung[0] === undefined ? null : onPage(sung[0])) : null };
      }
      if (phase === 'done' && result) {
        const iv = result.intervals[i - 1];
        const state = !iv ? 'plain' : iv.status === 'good' ? 'good' : iv.status === 'bad' ? 'bad' : 'close';
        return { note, state: playing === i ? 'current' : state, sung: sung[i] === undefined ? null : onPage(sung[i]), caption: iv?.helped ? 'hint' : undefined };
      }
      if (phase === 'singing') {
        return { note, state: i < sung.length ? 'done' : i === sung.length ? 'current' : 'plain', caption: helped[i] ? 'hint' : undefined };
      }
      return { note, state: 'plain' };
    }),
  );

  const live = $derived.by(() => {
    if (!s.readShowPitch || phase !== 'singing' || !mic.live.smoothed || readAudio.playing) return null;
    const midi = mic.live.smoothed.midi;
    const i = sung.length;
    const octave = sung.length > 0 ? echoOctave : Math.round((midi - phrase.sounding[i]!) / 12);
    return stepForMidi(midi - 12 * octave - phrase.shift, phrase.clef);
  });

  const staffLabel = $derived.by(() => {
    const names = phrase.notes.map((n) => letterName(n)).join(', ');
    return `${phrase.clef === 'treble' ? 'Treble' : 'Bass'} clef, ${keyName(phrase.key)}. ${phrase.notes.length === 1 ? 'One note' : `${phrase.notes.length} notes`}: ${names}.`;
  });

  const status = $derived.by(() => {
    if (phase === 'intro') return 'Listen…';
    if (phase !== 'singing') return '';
    if (readAudio.playing) return 'Listening paused while the app plays';
    if (hearing) return rules.moveMs === null ? 'Pause when you’re on the note' : 'Pause, or hold the next note, when you’re on it';
    if (sung.length === 0) return phrase.notes.length === 1 ? 'Sing the note back' : 'Sing the given note back';
    return `Sing note ${sung.length + 1} of ${phrase.notes.length}`;
  });

  const octaveNote = $derived(
    phrase.shift === 0 ? '' : `Sung ${Math.abs(phrase.shift) === 12 ? 'an octave' : 'two octaves'} ${phrase.shift < 0 ? 'lower' : 'higher'} than written`,
  );

  function direction(semitones: number): string {
    return semitones > 0 ? 'up' : 'down';
  }

  /** What went wrong, one line per interval that wasn't right. */
  const misses = $derived.by(() => {
    if (!result) return [];
    return result.intervals
      .filter((iv) => iv.status !== 'good')
      .map((iv) => {
        const from = letterName(phrase.notes[iv.index - 1]!);
        const to = letterName(phrase.notes[iv.index]!);
        const asked = `${intervalName(iv.written)} ${direction(iv.written)}`;
        if (iv.status === 'octave') return `${from} → ${to}: right note, an octave off`;
        const r = Math.round(iv.sung);
        const sang = r === 0 ? 'the same note' : `a ${intervalName(r)} ${direction(r)}`;
        return `${from} → ${to}: a ${asked}; you sang ${iv.status === 'close' ? `it ${signedCents(Math.round(iv.cents))} off` : sang}`;
      });
  });

  /** Notes that took longer to find than the level allows for: worth knowing, never a mark against you. */
  const slow = $derived.by(() => {
    if (!result) return '';
    const names = settles.flatMap((ms, i) =>
      ms > rules.settleMs && phrase.notes[i] ? [`${letterName(phrase.notes[i])} (${(ms / 1000).toFixed(1)} s)`] : [],
    );
    if (names.length === 0) return '';
    return `Took a while to find: ${names.join(', ')}. That doesn’t count against you; landing straight on the note comes with practice.`;
  });

  const promptText = $derived.by(() => {
    if (!prompt) return '';
    const target = singStage(prompt.target);
    return prompt.kind === 'mastered'
      ? `${stage.title} mastered. Next: ${target.title}.`
      : `This stage is hard going right now. Go back to ${target.title}, or stay with hints on leaps?`;
  });
</script>

<svelte:window {onkeydown} />

<div class="stack read">
  <div class="meta">
    <button type="button" class="chip" onclick={() => { pathOpen = true; }} aria-label={`Stage ${stageNumber}: ${stage.title}. Choose a stage`}>
      <span class="num">{stageNumber}</span><span class="title">{stage.title}</span><span class="chev" aria-hidden="true">▾</span>
    </button>
    <span class="tally" aria-label={`This session: ${right} of ${total} intervals right`}>Session {right}/{total}</span>
    <button type="button" class="btn small plain" aria-label="Options" onclick={() => { optionsOpen = true; }}>
      <Icon name="sliders" size={18} /> <span class="label">Options</span>
    </button>
  </div>

  <div class="stage-area">
    <p class="key muted small">
      {[keyName(phrase.key), octaveNote, phrase.stage !== stageId ? `review from ${singStage(phrase.stage).title}` : '', s.readStrictness === 'standard' ? '' : rules.label].filter(Boolean).join(' · ')}
    </p>
    {#key phrase.id}
      <Staff clef={phrase.clef} keySig={phrase.key} label={staffLabel} {notes} {cursor} {live} size="medium" />
    {/key}
    <div class="listen" aria-live="polite">
      {#if status}<p class="status">{status}</p>{/if}
      {#if phase === 'singing'}
        <span class="hearing" class:on={hearing}>{hearing ? 'Hearing you' : 'Listening'}</span>
      {/if}
    </div>
  </div>

  {#if mic.status === 'error'}<div class="mic-error"><MicPanel /></div>{/if}

  <div class="feedback" aria-live="polite">
    {#if phase === 'done' && result}
      {@const all = result.intervals.length}
      <div class="notice verdict" class:good={all === 0 ? result.echoOk : result.correct === all} class:bad={all === 0 ? !result.echoOk : result.correct < all}>
        <p class="title">
          {#if all === 0}
            {result.echoOk ? 'On the note' : `${signedCents(Math.round(result.echoCents))} from the note`}
          {:else}
            {result.correct} of {all} intervals right
          {/if}
        </p>
        {#if all > 0 && !result.echoOk}
          <p class="small">Your first note was {signedCents(Math.round(result.echoCents))} from the given note. Each interval is measured from what you actually sang, so that doesn’t count against you.</p>
        {/if}
        {#if result.echoOctave !== 0}
          <p class="small">You sang an octave {result.echoOctave < 0 ? 'lower' : 'higher'} than played. That’s fine: the phrase was scored in your octave.</p>
        {/if}
        {#each misses as line, i (i)}<p class="small">{line}</p>{/each}
        {#if slow}<p class="small slow">{slow}</p>{/if}
        {#if result.drift !== null && Math.abs(result.drift) > rules.toleranceCents}
          <p class="small">You drifted {signedCents(Math.round(result.drift))} ({result.drift > 0 ? 'sharp' : 'flat'}) by the end. The reading was right; that’s tuning.</p>
        {/if}
      </div>
    {:else if phase === 'ready' && phrases === 0}
      <p class="muted small intro">
        Start plays the home chord and the first note. Sing the first note back, then each note in turn, at your own pace. Take your
        time to find each note, then pause briefly before the next: the end of the note is what counts. Stuck? <strong>Hint</strong>
        plays the next note.
      </p>
    {/if}
    {#if moreHelp && phase !== 'done'}
      <p class="muted small helping">Hints play before leaps larger than a third. <button type="button" class="btn small plain" onclick={() => { moreHelp = false; }}>Turn off</button></p>
    {/if}
    {#if prompt}
      <StagePrompt
        kind={prompt.kind}
        text={promptText}
        accept={prompt.kind === 'mastered' ? 'Continue' : 'Go back'}
        decline={prompt.kind === 'mastered' ? 'Stay' : 'Stay, with hints'}
        onaccept={() => goTo(prompt!.target)}
        ondecline={() => { if (prompt?.kind === 'struggling') moreHelp = true; prompt = null; }}
      />
    {/if}
  </div>

  <div class="action-bar">
    {#if phase === 'ready'}
      <button type="button" class="btn primary" onclick={() => void start()} title="Start (Enter)">
        <Icon name="play" size={16} /> Start
      </button>
    {:else if phase === 'intro'}
      <button type="button" class="btn" disabled>Listen…</button>
    {:else if phase === 'singing'}
      <button type="button" class="btn" onclick={restart} title="Start the phrase again">Start over</button>
      <button type="button" class="btn" onclick={replayGiven} title="Hear the given note again (R)">First note</button>
      {#if phrase.notes.length > 1}
        <button type="button" class="btn" onclick={hint} disabled={sung.length === 0} title="Play the next note (H)">Hint</button>
      {/if}
    {:else}
      <button type="button" class="btn" onclick={() => void hearIt()} title="Hear the phrase as written">Hear it</button>
      <button type="button" class="btn" onclick={() => void hearMe()} title="Hear what you sang">Hear me</button>
      <button type="button" class="btn" onclick={restart} title="Sing it again">Again</button>
      <button type="button" class="btn primary" onclick={next} title="Next phrase (Enter)">Next <Icon name="arrow-right" /></button>
    {/if}
  </div>
</div>

<StagePath
  bind:open={pathOpen}
  path="sing"
  stages={SING_STAGES}
  windowFor={(id) => singRule(id).window ?? 20}
  tip="Each sung interval counts once towards mastery. Intervals sung after a hint are practice and don’t count."
  onchoose={() => { prompt = null; stopAll(); phrase = fresh(); phase = 'ready'; }}
/>
<ReadOptions bind:open={optionsOpen} path="sing" />

<style>
  .read {
    flex: 1;
  }
  .meta {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
    color: var(--text-muted);
  }
  .meta .btn {
    margin-right: -8px;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    min-height: 36px;
    padding: 0 12px 0 4px;
    border: 0;
    border-radius: 999px;
    background: var(--surface-2);
    color: var(--text);
    font-weight: 600;
  }
  .chip .num {
    display: grid;
    place-items: center;
    flex: none;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--accent);
    color: var(--accent-text);
    font-size: var(--text-xs);
  }
  .chip .title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chip .chev {
    color: var(--text-muted);
    font-size: 0.7em;
  }
  @media (max-width: 420px) {
    .meta .label {
      display: none;
    }
  }
  .tally {
    margin-left: auto;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .stage-area {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: var(--space-2);
    min-height: 200px;
  }
  .key {
    text-align: center;
  }
  .listen {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    min-height: 3em;
  }
  .status {
    font-weight: 600;
    text-align: center;
  }
  .hearing {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .hearing::before {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--text-muted);
    opacity: 0.5;
    transition: background 120ms, opacity 120ms, transform 120ms;
  }
  .hearing.on {
    color: var(--text);
  }
  .hearing.on::before {
    background: var(--accent);
    opacity: 1;
    transform: scale(1.3);
  }
  .feedback {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .feedback .notice p + p {
    margin-top: 4px;
  }
  .intro {
    text-align: center;
  }
  .helping {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }
  /* Phones on their side: the staff on the left, feedback and answers on the right, all in view. */
  @media (orientation: landscape) and (max-height: 500px) {
    .read {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
      grid-template-rows: auto 1fr auto;
      align-items: start;
      column-gap: var(--space-5);
      row-gap: var(--space-2);
    }
    .meta {
      grid-column: 1 / -1;
    }
    .stage-area {
      grid-column: 1;
      grid-row: 2 / 4;
      min-height: 0;
      align-self: center;
    }
    .read > :not(.meta, .stage-area, .action-bar) {
      grid-column: 2;
    }
    .read > .action-bar {
      grid-column: 2;
      grid-row: 3;
      align-self: end;
    }
  }
</style>
