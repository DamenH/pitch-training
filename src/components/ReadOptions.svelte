<script lang="ts">
  import Sheet from './Sheet.svelte';
  import type { ReadClefChoice } from '../domain/settings';
  import { STRICTNESS, STRICTNESS_LEVELS } from '../domain/noteSegmenter';
  import { clefForVoice } from '../domain/readSing';
  import { noteName } from '../domain/music';
  import { settings } from '../lib/settings.svelte';

  let { open = $bindable(false), path }: { open?: boolean; path: 'name' | 'sing' } = $props();

  const s = $derived(settings.value);
  const autoClef = $derived(clefForVoice({ low: s.vocalLow, high: s.vocalHigh }));
  const CLEFS: [ReadClefChoice, string][] = [['auto', 'Auto'], ['treble', 'Treble'], ['bass', 'Bass']];
</script>

<Sheet bind:open label="Read options">
  <p class="sheet-title">Read options</p>

  {#if path === 'name'}
    <label class="toggle">
      <span class="toggle-copy">
        <strong>Play the note after answering</strong>
        <small>Hearing each note you read links the page to the sound. A wrong answer always plays it.</small>
      </span>
      <input type="checkbox" role="switch" class="switch" checked={s.readPlayOnAnswer}
        onchange={(e) => settings.update({ readPlayOnAnswer: e.currentTarget.checked })} />
    </label>
  {:else}
    <fieldset class="field">
      <legend>Clef</legend>
      <div class="segmented">
        {#each CLEFS as [value, label] (value)}
          <label class:checked={s.readClef === value}>
            <input type="radio" name="read-clef" {value} checked={s.readClef === value}
              onchange={() => settings.update({ readClef: value })} />
            {label}
          </label>
        {/each}
      </div>
    </fieldset>
    <p class="muted small">
      Auto picks {autoClef} clef for your vocal range ({noteName(s.vocalLow, s.spelling)}–{noteName(s.vocalHigh, s.spelling)},
      set in <a href="#/settings">Settings</a>). Phrases are always played in your range, an octave away from the page if needed.
    </p>

    <fieldset class="field">
      <legend>Before each phrase</legend>
      <div class="segmented">
        <label class:checked={s.readKeyReference === 'chord'}>
          <input type="radio" name="read-ref" checked={s.readKeyReference === 'chord'}
            onchange={() => settings.update({ readKeyReference: 'chord' })} />
          Home chord, then first note
        </label>
        <label class:checked={s.readKeyReference === 'note'}>
          <input type="radio" name="read-ref" checked={s.readKeyReference === 'note'}
            onchange={() => settings.update({ readKeyReference: 'note' })} />
          Home note, then first note
        </label>
      </div>
    </fieldset>

    <fieldset class="field">
      <legend>Strictness</legend>
      <div class="segmented">
        {#each STRICTNESS_LEVELS as level (level)}
          <label class:checked={s.readStrictness === level}>
            <input type="radio" name="read-strictness" value={level} checked={s.readStrictness === level}
              onchange={() => settings.update({ readStrictness: level })} />
            {STRICTNESS[level].label}
          </label>
        {/each}
      </div>
    </fieldset>
    <p class="muted small">{STRICTNESS[s.readStrictness].description}</p>

    <label class="toggle">
      <span class="toggle-copy">
        <strong>Show my voice while singing</strong>
        <small>A dot on the staff follows your pitch. Useful at first; reading without it is the goal.</small>
      </span>
      <input type="checkbox" role="switch" class="switch" checked={s.readShowPitch}
        onchange={(e) => settings.update({ readShowPitch: e.currentTarget.checked })} />
    </label>
    <p class="muted small">Headphones help: the microphone can hear the speakers, so it stops listening while the app plays.</p>
  {/if}

  <button type="button" class="btn plain block" onclick={() => { open = false; }}>Done</button>
</Sheet>

<style>
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding-block: var(--space-2);
  }
  .toggle-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .toggle-copy small {
    color: var(--text-muted);
  }
</style>
