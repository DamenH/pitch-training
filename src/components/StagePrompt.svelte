<script lang="ts">
  let {
    kind,
    text,
    accept,
    decline,
    onaccept,
    ondecline,
  }: {
    kind: 'mastered' | 'struggling';
    text: string;
    accept: string;
    decline: string;
    onaccept: () => void;
    ondecline: () => void;
  } = $props();
</script>

<!-- An offer, never a move: the stage only changes if you accept. -->
<div class="prompt notice verdict" class:good={kind === 'mastered'} role="status">
  <p>{text}</p>
  <div class="row">
    <button type="button" class="btn small" class:primary={kind === 'mastered'} onclick={onaccept}>{accept}</button>
    <button type="button" class="btn small plain" onclick={ondecline}>{decline}</button>
  </div>
</div>

<style>
  .prompt {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .prompt p {
    font-weight: 600;
  }
</style>
