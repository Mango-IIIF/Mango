<script lang="ts">
  import { t } from '../../core/i18n';
  interface Props {
    onloadmanifest?: ((url: string) => void) | undefined;
    onopenmanifestmanager?: (() => void) | undefined;
    showInput?: boolean;
  }

  let {
    onloadmanifest = undefined,
    onopenmanifestmanager = undefined,
    showInput = true,
  }: Props = $props();

  let isOver = $state(false);
  let inputUrl = $state('');

  const handleDragOver = (event: DragEvent) => {
    event.preventDefault();
    isOver = true;
  };

  const handleDragLeave = (event: DragEvent) => {
    event.preventDefault();
    isOver = false;
  };

  const handleSubmit = () => {
    const next = inputUrl.trim();
    if (!next) return;
    onloadmanifest?.(next);
    inputUrl = '';
  };

  const parseDroppedFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = String(reader.result ?? '');
        const parsed = JSON.parse(raw) as { id?: string; ['@id']?: string };
        const id = (parsed.id ?? parsed['@id'] ?? '').trim();
        if (id.startsWith('http://') || id.startsWith('https://')) {
          onloadmanifest?.(id);
        }
      } catch {
        // Ignore invalid files.
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    isOver = false;

    const transfer = event.dataTransfer;
    if (!transfer) return;

    const uri = transfer.getData('text/uri-list').trim();
    const plain = transfer.getData('text/plain').trim();
    const dropped = uri || plain;
    if (dropped.startsWith('http://') || dropped.startsWith('https://')) {
      onloadmanifest?.(dropped);
      return;
    }

    const file = transfer.files?.[0];
    if (!file) return;
    const isJson = file.type === 'application/json' || file.name.toLowerCase().endsWith('.json');
    if (!isJson) return;
    parseDroppedFile(file);
  };
</script>

<div
  class="empty-slot"
  class:empty-slot--active={isOver}
  role="region"
  aria-label={$t('workspace.emptySlot.dropZone')}
  ondragover={handleDragOver}
  ondragleave={handleDragLeave}
  ondrop={handleDrop}
>
  <div class="empty-slot__card">
    <div class="empty-slot__icon" aria-hidden="true">📄</div>
    <p class="empty-slot__title">
      {showInput ? $t('workspace.emptySlot.dragOrPaste') : $t('workspace.emptySlot.empty')}
    </p>
    {#if showInput}
      <div class="empty-slot__row">
        <input
          type="text"
          name="manifest-url"
          aria-label={$t('workspace.emptySlot.placeholder')}
          placeholder={$t('workspace.emptySlot.placeholder')}
          bind:value={inputUrl}
          onkeydown={(event) => event.key === 'Enter' && handleSubmit()}
        />
        <button type="button" onclick={handleSubmit}>{$t('workspace.emptySlot.load')}</button>
      </div>
    {:else}
      <button class="empty-slot__library" type="button" onclick={() => onopenmanifestmanager?.()}>
        {$t('workspace.emptySlot.chooseLibrary')}
      </button>
    {/if}
  </div>
</div>

<style>
  .empty-slot {
    height: 100%;
    min-height: 220px;
    border-radius: var(--viewer-chrome-radius, 0);
    border: 1px dashed var(--viewer-panel-border-strong, var(--viewer-panel-border));
    background: var(--viewer-stage, #0d1015);
    padding: 18px;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    transition: border-color 160ms ease, box-shadow 160ms ease, background-color 160ms ease;
  }

  .empty-slot--active {
    border-color: var(--viewer-accent-2, #5cc2eb);
    background: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 8%, var(--viewer-stage, #0d1015));
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 32%, transparent);
  }

  .empty-slot__card {
    width: min(380px, 100%);
    display: grid;
    gap: 12px;
    text-align: center;
    padding: 20px;
    border-radius: var(--viewer-card-radius, 8px);
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    background: var(--viewer-card-bg);
  }

  .empty-slot__icon {
    font-size: 26px;
    opacity: 0.85;
  }

  .empty-slot__title {
    margin: 0;
    color: var(--viewer-text);
    font-size: 13px;
    font-weight: 500;
    line-height: 1.45;
  }

  .empty-slot__row {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 8px;
  }

  input,
  button {
    border-radius: var(--viewer-control-radius, 6px);
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    background: var(--viewer-surface);
    color: var(--viewer-text);
    font: inherit;
    font-size: 12px;
    padding: 8px 12px;
  }

  button {
    cursor: pointer;
    font-weight: 600;
    transition: border-color 140ms ease, background-color 140ms ease;
  }

  button:hover {
    border-color: var(--viewer-accent-2, #5cc2eb);
    background: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 12%, var(--viewer-surface));
  }

  .empty-slot__library {
    justify-self: center;
  }
</style>
