<script lang="ts">
  import Sheet from './Sheet.svelte';
  import { accuracy, WINDOW } from '../domain/mastery';
  import { readProgress, type ReadPath } from '../lib/readProgress.svelte';

  let {
    open = $bindable(false),
    path,
    stages,
    windowFor = () => WINDOW,
    tip = '',
    onchoose,
  }: {
    open?: boolean;
    path: ReadPath;
    stages: readonly { id: string; title: string; detail: string }[];
    windowFor?: (id: string) => number;
    tip?: string;
    onchoose?: (id: string) => void;
  } = $props();

  const current = $derived(readProgress.value[path].current);

  function status(id: string): { text: string; ratio: number; mastered: boolean } {
    const st = readProgress.stage(path, id);
    const size = windowFor(id);
    const recent = st.recent.filter((a) => !a.helped).slice(-size);
    const acc = accuracy(recent);
    if (st.mastered) return { text: 'Mastered', ratio: 1, mastered: true };
    if (acc === null) return { text: 'Not started', ratio: 0, mastered: false };
    return {
      text: `${Math.round(acc * 100)}% of the last ${recent.length}${recent.length < size ? ` (of ${size})` : ''}`,
      ratio: acc * (recent.length / size),
      mastered: false,
    };
  }

  function choose(id: string) {
    readProgress.setCurrent(path, id);
    open = false;
    onchoose?.(id);
  }
</script>

<Sheet bind:open label="Stages">
  <p class="sheet-title">Stages</p>
  <p class="muted small">
    Master a stage at 90% over your recent answers and the next one is suggested. Any stage can be chosen at any time.
  </p>
  <ol class="path">
    {#each stages as stage, i (stage.id)}
      {@const st = status(stage.id)}
      <li>
        <button type="button" class="stage" class:current={stage.id === current} aria-current={stage.id === current ? 'step' : undefined} onclick={() => choose(stage.id)}>
          <span class="ring" class:mastered={st.mastered} style:--p={st.ratio} aria-hidden="true">
            {#if st.mastered}✓{:else}{i + 1}{/if}
          </span>
          <span class="copy">
            <strong>{stage.title}</strong>
            <small>{stage.detail}</small>
            <small class="status">{st.text}</small>
          </span>
        </button>
      </li>
    {/each}
  </ol>
  {#if tip}<p class="muted small">{tip}</p>{/if}
  <button type="button" class="btn plain block" onclick={() => { open = false; }}>Done</button>
</Sheet>

<style>
  .path {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
    max-height: min(60vh, 560px);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .stage {
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    width: 100%;
    padding: var(--space-2);
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    text-align: left;
  }
  .stage.current {
    background: var(--accent-soft);
  }
  @media (hover: hover) {
    .stage:not(.current):hover {
      background: var(--surface-2);
    }
  }
  .ring {
    flex: none;
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    font-size: var(--text-sm);
    font-weight: 700;
    color: var(--text-muted);
    background:
      radial-gradient(closest-side, var(--surface) 76%, transparent 78%),
      conic-gradient(var(--accent) calc(var(--p) * 1turn), var(--surface-3) 0);
  }
  .stage.current .ring {
    background:
      radial-gradient(closest-side, var(--accent-soft) 76%, transparent 78%),
      conic-gradient(var(--accent) calc(var(--p) * 1turn), var(--surface-3) 0);
  }
  .ring.mastered {
    background: var(--accent);
    color: var(--accent-text);
  }
  .copy {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
  }
  .copy small {
    color: var(--text-muted);
  }
  .status {
    font-variant-numeric: tabular-nums;
  }
</style>
