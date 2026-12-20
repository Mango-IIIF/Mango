<script lang="ts">
  import {
    ArrowLeftRight,
    Columns2,
    Grid2x2,
    LayoutPanelLeft,
    Link2,
    Rows2,
    SlidersHorizontal,
    Square,
  } from '@lucide/svelte';
  import type { WorkspaceLayoutPreset } from '../../core/types/workspace';
  import { t } from '../../core/i18n';

  interface Props {
    activeLayout: WorkspaceLayoutPreset;
    syncZoom?: boolean;
    syncPages?: boolean;
    splitReadout?: string;
    onlayoutchange?: ((layout: WorkspaceLayoutPreset) => void) | undefined;
    onsynczoomtoggle?: (() => void) | undefined;
    onsyncpagestoggle?: (() => void) | undefined;
    onswappanes?: (() => void) | undefined;
  }

  let {
    activeLayout,
    syncZoom = false,
    syncPages = false,
    splitReadout = '',
    onlayoutchange = undefined,
    onsynczoomtoggle = undefined,
    onsyncpagestoggle = undefined,
    onswappanes = undefined,
  }: Props = $props();

  const layoutButtons: Array<{ value: WorkspaceLayoutPreset; labelKey: string }> = [
    { value: '1x2', labelKey: 'workspace.compare.sideBySide' },
    { value: '2x1', labelKey: 'workspace.compare.stacked' },
    { value: '1x2-panel', labelKey: 'workspace.compare.oneByTwo' },
    { value: '2x2', labelKey: 'workspace.compare.grid' },
    { value: 'curtain', labelKey: 'workspace.compare.curtain' },
  ];
</script>

<div class="compare-bar" role="toolbar" aria-label={$t('workspace.compare.group')}>
  <div class="compare-bar__group">
    {#each layoutButtons as option (option.value)}
      <button
        type="button"
        class="compare-bar__btn"
        class:compare-bar__btn--active={activeLayout === option.value}
        aria-pressed={activeLayout === option.value}
        title={$t(option.labelKey)}
        onclick={() => onlayoutchange?.(option.value)}
      >
        {#if option.value === '1x2'}
          <Columns2 aria-hidden="true" />
        {:else if option.value === '2x1'}
          <Rows2 aria-hidden="true" />
        {:else if option.value === '1x2-panel'}
          <LayoutPanelLeft aria-hidden="true" />
        {:else if option.value === '2x2'}
          <Grid2x2 aria-hidden="true" />
        {:else}
          <SlidersHorizontal aria-hidden="true" />
        {/if}
        <span class="compare-bar__label">{$t(option.labelKey)}</span>
      </button>
    {/each}
  </div>

  {#if splitReadout}
    <span class="compare-bar__readout" aria-live="polite">{splitReadout}</span>
  {/if}

  <div class="compare-bar__group compare-bar__group--end">
    {#if activeLayout !== 'curtain'}
      <button
        type="button"
        class="compare-bar__pill"
        class:compare-bar__pill--active={syncZoom}
        aria-pressed={syncZoom}
        onclick={() => onsynczoomtoggle?.()}
      >
        <Link2 aria-hidden="true" />
        <span>{$t('workspace.compare.syncZoom')}</span>
      </button>
    {/if}

    <button
      type="button"
      class="compare-bar__pill"
      class:compare-bar__pill--active={syncPages}
      aria-pressed={syncPages}
      onclick={() => onsyncpagestoggle?.()}
    >
      <Link2 aria-hidden="true" />
      <span>{$t('workspace.compare.syncPages')}</span>
    </button>

    <button
      type="button"
      class="compare-bar__pill"
      onclick={() => onswappanes?.()}
    >
      <ArrowLeftRight aria-hidden="true" />
      <span>{$t('workspace.compare.swapPanes')}</span>
    </button>

    <button
      type="button"
      class="compare-bar__pill"
      title={$t('workspace.compare.single')}
      onclick={() => onlayoutchange?.('1x1')}
    >
      <Square aria-hidden="true" />
      <span>{$t('workspace.compare.exitCompare')}</span>
    </button>
  </div>
</div>

<style>
  .compare-bar {
    container: compare-bar / inline-size;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 10px;
    border-bottom: 1px solid var(--viewer-panel-border);
    background: var(--viewer-surface);
    color: var(--viewer-text);
  }

  .compare-bar__group {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
  }

  .compare-bar__group--end {
    margin-left: auto;
  }

  .compare-bar__btn,
  .compare-bar__pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 28px;
    padding: 0 9px;
    border: 1px solid var(--viewer-panel-border);
    border-radius: var(--viewer-control-radius, 6px);
    background: var(--viewer-card-bg);
    color: var(--viewer-muted);
    font: inherit;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
  }

  .compare-bar__btn:hover,
  .compare-bar__pill:hover {
    color: var(--viewer-text);
    background: var(--viewer-card-hover-bg);
    border-color: var(--viewer-panel-border-strong, var(--viewer-panel-border));
  }

  .compare-bar__btn--active,
  .compare-bar__pill--active {
    color: var(--viewer-text);
    border-color: var(--viewer-accent-2, #5cc2eb);
    background: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 14%, transparent);
  }

  .compare-bar__btn :global(svg),
  .compare-bar__pill :global(svg) {
    width: 14px;
    height: 14px;
    stroke-width: 1.9;
    flex: none;
  }

  .compare-bar__readout {
    padding: 2px 8px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 15%, transparent);
    color: var(--viewer-accent-2, #5cc2eb);
    font-size: 11px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  @container compare-bar (max-width: 720px) {
    .compare-bar__label {
      display: none;
    }

    .compare-bar__btn {
      padding: 0 7px;
    }
  }
</style>
