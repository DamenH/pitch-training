<script lang="ts" module>
  import type { NameAnswer, NameItem } from '../domain/readName';

  interface Session {
    item: NameItem;
    answer: NameAnswer | null;
    answered: number;
    correct: number;
  }

  // Like the other tabs, Read keeps its note and tally while you visit other screens.
  let session: Session | undefined;
</script>

<script lang="ts">
  import { onDestroy, tick, untrack } from 'svelte';
  import {
    answerText,
    checkName,
    explain,
    NAME_RULE,
    NAME_STAGES,
    nameItemId,
    nameStage,
    nextNameItem,
  } from '../domain/readName';
  import {
    alterSymbol,
    describeStep,
    LETTER_NAMES,
    keyName,
    spelledMidi,
    spokenSpelledName,
    staffStep,
    type Alter,
    type Letter,
  } from '../domain/notation';
  import { entryFromReadName } from '../domain/history';
  import { stopAll } from '../audio/synth';
  import { history } from '../lib/history.svelte';
  import { settings } from '../lib/settings.svelte';
  import { readProgress } from '../lib/readProgress.svelte';
  import { playMidi } from '../lib/playback';
  import { shouldIgnoreShortcut } from '../lib/keys';
  import { haptic, onPress } from '../lib/native';
  import Staff from '../components/Staff.svelte';
  import StagePath from '../components/StagePath.svelte';
  import StagePrompt from '../components/StagePrompt.svelte';
  import ReadOptions from '../components/ReadOptions.svelte';
  import Icon from '../components/Icon.svelte';

  const s = $derived(settings.value);
  const stageId = $derived(readProgress.value.name.current);
  const stage = $derived(nameStage(stageId));
  const stageNumber = $derived(NAME_STAGES.findIndex((x) => x.id === stageId) + 1);

  function fresh(previous?: NameItem): NameItem {
    const p = readProgress.value.name;
    return nextNameItem(p.current, p.weights, Math.random, previous);
  }

  const saved = untrack(() => session);
  // An unanswered note resumes only if it still belongs to the current stage.
  let item = $state<NameItem>(
    untrack(() =>
      saved && !saved.answer && (saved.item.stage === stageId || nameStage(saved.item.stage).answer === stage.answer)
        ? saved.item
        : fresh(saved?.item),
    ),
  );
  let answer = $state<NameAnswer | null>(null);
  let answered = $state(saved?.answered ?? 0);
  let correctCount = $state(saved?.correct ?? 0);
  let shownAt = performance.now();
  let pathOpen = $state(false);
  let optionsOpen = $state(false);
  let prompt = $state<null | { kind: 'mastered' | 'struggling'; target: string }>(null);

  /** The answer kind follows the item (review items keep their own). */
  const kind = $derived(nameStage(item.stage).answer);
  const correct = $derived(answer !== null && checkName(item, answer));
  const explanation = $derived(answer !== null && !correct ? explain(item) : null);

  // Answer pad state for accidentals and octaves.
  let alter = $state<Alter>(0);
  let letter = $state<Letter | null>(null);
  let octave = $state<number | null>(null);
  const OCTAVES = [2, 3, 4, 5, 6];

  let advanceTimer: ReturnType<typeof setTimeout> | undefined;
  let nextButton: HTMLButtonElement | undefined = $state();

  function next() {
    clearTimeout(advanceTimer);
    item = fresh(item);
    answer = null;
    alter = 0;
    letter = null;
    octave = null;
    shownAt = performance.now();
  }

  function submit(a: NameAnswer) {
    if (answer !== null) return;
    const ms = performance.now() - shownAt;
    answer = a;
    const ok = checkName(item, a);
    answered += 1;
    if (ok) correctCount += 1;
    haptic(ok ? 'success' : 'error');
    if (s.readPlayOnAnswer || !ok) void playMidi(spelledMidi(item.note));
    const answerMidi = spelledMidi({ letter: a.letter, alter: a.alter, octave: a.octave ?? item.note.octave });
    history.add(entryFromReadName({ stage: item.stage, clef: item.clef, targetMidi: spelledMidi(item.note), answerMidi, correct: ok, responseMs: ms }));
    // Review items count for their own stage, so mastery stays honest.
    const outcome = readProgress.record('name', item.stage, { correct: ok, ms }, NAME_RULE, [{ id: nameItemId(item), correct: ok }]);
    if (item.stage === stageId) {
      const after = readProgress.next('name', stageId);
      const before = readProgress.previous('name', stageId);
      if (outcome.newlyMastered && after) prompt = { kind: 'mastered', target: after };
      else if (outcome.struggling && before) prompt = { kind: 'struggling', target: before };
    }
    if (ok && !prompt) advanceTimer = setTimeout(next, 1100);
    else void tick().then(() => nextButton?.focus({ preventScroll: true }));
  }

  function chooseLetter(l: Letter) {
    if (answer !== null) return;
    if (kind === 'octave') {
      letter = l;
      if (octave !== null) submit({ letter: l, alter: 0, octave });
      return;
    }
    submit({ letter: l, alter: kind === 'accidental' ? alter : 0 });
  }

  function chooseOctave(o: number) {
    if (answer !== null) return;
    octave = o;
    if (letter !== null) submit({ letter, alter: 0, octave: o });
  }

  function goTo(id: string) {
    readProgress.setCurrent('name', id);
    prompt = null;
    next();
  }

  function onkeydown(e: KeyboardEvent) {
    if (shouldIgnoreShortcut(e) || pathOpen || optionsOpen) return;
    if (e.key === 'Enter' && answer !== null && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      next();
      return;
    }
    if (answer === null) {
      const index = 'CDEFGAB'.indexOf(e.key.toUpperCase());
      if (index >= 0 && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        if (kind === 'accidental' && e.shiftKey) alter = 1;
        chooseLetter(index as Letter);
        return;
      }
      if (kind === 'accidental' && ['#', ']', '-', '[', '='].includes(e.key)) {
        e.preventDefault();
        alter = e.key === '#' || e.key === ']' ? (alter === 1 ? 0 : 1) : e.key === '=' ? 0 : alter === -1 ? 0 : -1;
        return;
      }
      if (kind === 'octave' && /^[2-6]$/.test(e.key)) {
        e.preventDefault();
        chooseOctave(Number(e.key));
      }
    } else if (e.key === ' ' || e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      void playMidi(spelledMidi(item.note));
    }
  }

  onDestroy(() => {
    clearTimeout(advanceTimer);
    session = { item, answer, answered, correct: correctCount };
    stopAll();
  });

  const staffLabel = $derived.by(() => {
    const clefText = item.grand ? 'Grand staff' : `${item.clef === 'treble' ? 'Treble' : 'Bass'} clef`;
    const keyText = item.key.fifths !== 0 ? `, key signature with ${Math.abs(item.key.fifths)} ${item.key.fifths > 0 ? 'sharps' : 'flats'}` : '';
    const acc = kind === 'accidental' && item.key.fifths === 0 && item.note.alter !== 0 ? ` with a ${item.note.alter > 0 ? 'sharp' : 'flat'}` : '';
    const where = item.grand ? `on the ${item.clef} staff, ${describeStep(staffStep(item.note, item.clef))}` : describeStep(staffStep(item.note, item.clef));
    return `${clefText}${keyText}. A note${acc} ${where}.${answer !== null ? ` It is ${spokenSpelledName(item.note, kind === 'octave')}.` : ''}`;
  });

  const promptText = $derived.by(() => {
    if (!prompt) return '';
    const target = nameStage(prompt.target);
    return prompt.kind === 'mastered'
      ? `${stage.title} mastered. Next: ${target.title}.`
      : `This stage is hard going right now. Go back to ${target.title} for a while?`;
  });
</script>

<svelte:window {onkeydown} />

<div class="stack read">
  <div class="meta">
    <button type="button" class="chip" onclick={() => { pathOpen = true; }} aria-label={`Stage ${stageNumber}: ${stage.title}. Choose a stage`}>
      <span class="num">{stageNumber}</span><span class="title">{stage.title}</span><span class="chev" aria-hidden="true">▾</span>
    </button>
    <span class="tally" aria-label={`This session: ${correctCount} correct out of ${answered}`}>Session {correctCount}/{answered}</span>
    <button type="button" class="btn small plain" aria-label="Options" onclick={() => { optionsOpen = true; }}>
      <Icon name="sliders" size={18} /> <span class="label">Options</span>
    </button>
  </div>

  <div class="stage-area">
    {#key item}
      <Staff
        clef={item.grand ? 'grand' : item.clef}
        keySig={item.key}
        label={staffLabel}
        notes={[{ note: item.note, clef: item.clef, state: answer === null ? 'plain' : correct ? 'good' : 'bad' }]}
        walk={explanation?.walk ?? null}
      />
    {/key}
    {#if item.stage !== stageId}<p class="review muted small">Review from {nameStage(item.stage).title}</p>{/if}
    {#if item.key.fifths !== 0 && answer !== null}<p class="review muted small">{keyName(item.key)}</p>{/if}
  </div>

  <div class="feedback" aria-live="polite">
    {#if answer !== null}
      {#if correct}
        <p class="verdict-line good">✓ {answerText(item)}</p>
      {:else}
        <div class="notice bad verdict">
          <p class="title">It’s {answerText(item)}</p>
          <p class="small">{explanation?.text}</p>
        </div>
      {/if}
    {/if}
    {#if prompt}
      <StagePrompt
        kind={prompt.kind}
        text={promptText}
        accept={prompt.kind === 'mastered' ? 'Continue' : 'Go back'}
        decline={prompt.kind === 'mastered' ? 'Stay' : 'Keep going'}
        onaccept={() => goTo(prompt!.target)}
        ondecline={() => { prompt = null; if (answer !== null && correct) next(); }}
      />
    {/if}
  </div>

  {#if answer === null}
    <div class="action-bar pad" role="group" aria-label="Answer">
      {#if kind === 'accidental'}
        <div class="segmented accidentals" role="radiogroup" aria-label="Accidental">
          {#each [[-1, '♭', 'Flat'], [0, '♮', 'Natural'], [1, '♯', 'Sharp']] as const as [value, sym, name] (value)}
            <label class:checked={alter === value} title={name}>
              <input type="radio" name="read-alter" checked={alter === value} onchange={() => { alter = value; }} aria-label={name} />
              {sym}
            </label>
          {/each}
        </div>
      {/if}
      <div class="letters">
        {#each LETTER_NAMES as name, i (name)}
          <button
            type="button"
            class="btn letter"
            class:chosen={kind === 'octave' && letter === i}
            aria-pressed={kind === 'octave' ? letter === i : undefined}
            onclick={() => chooseLetter(i as Letter)}
            aria-label={kind === 'accidental' && alter !== 0 ? `${name} ${alter > 0 ? 'sharp' : 'flat'}` : name}
          >
            {name}{kind === 'accidental' ? alterSymbol(alter) : ''}
          </button>
        {/each}
      </div>
      {#if kind === 'octave'}
        <div class="letters octaves" role="group" aria-label="Octave">
          {#each OCTAVES as o (o)}
            <button type="button" class="btn letter" class:chosen={octave === o} aria-pressed={octave === o} onclick={() => chooseOctave(o)} aria-label={`Octave ${o}`}>
              {letter === null ? '' : LETTER_NAMES[letter]}{o}
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {:else}
    <div class="action-bar">
      <button type="button" class="btn" {...onPress(() => void playMidi(spelledMidi(item.note)))} title="Hear the note (Space)">
        <Icon name="play" size={16} /> Hear it
      </button>
      <button type="button" class="btn primary" bind:this={nextButton} onclick={next} title="Next note (Enter)">
        Next <Icon name="arrow-right" />
      </button>
    </div>
  {/if}
</div>

<StagePath
  bind:open={pathOpen}
  path="name"
  stages={NAME_STAGES}
  tip="Mnemonics, if they help: treble lines Every Good Boy Does Fine, spaces FACE; bass lines Good Boys Do Fine Always, spaces All Cows Eat Grass."
  onchoose={() => { prompt = null; next(); }}
/>
<ReadOptions bind:open={optionsOpen} path="name" />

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
  }
  .stage-area {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: var(--space-2);
    min-height: 180px;
    padding-block: var(--space-2);
  }
  .review {
    text-align: center;
  }
  .feedback {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-height: 2.5em;
  }
  .verdict-line {
    text-align: center;
    font-size: var(--text-lg);
    font-weight: 700;
    animation: rise 220ms var(--ease);
  }
  .verdict-line.good {
    color: var(--good);
  }
  .pad {
    flex-direction: column;
  }
  .letters {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 6px;
  }
  .letters.octaves {
    grid-template-columns: repeat(5, 1fr);
  }
  .pad .letter {
    min-width: 0;
    min-height: 52px;
    padding: 0;
    font-size: var(--text-lg);
    font-weight: 700;
  }
  .octaves .letter {
    font-size: var(--text-base);
    min-height: 44px;
  }
  .letter.chosen {
    background: var(--accent);
    color: var(--accent-text);
  }
  .accidentals label {
    font-size: var(--text-lg);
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
    .pad .letter {
      min-height: 40px;
    }
    .octaves .letter {
      min-height: 36px;
    }
  }
</style>
