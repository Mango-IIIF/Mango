<script lang="ts">
  import {
    Columns2,
    Grid2x2,
    LayoutPanelLeft,
    Rows2,
    SlidersHorizontal,
    Square,
  } from '@lucide/svelte';
  import type { WorkspaceLayoutPreset } from '../../core/types/workspace';
  import { getViewerContext } from '../context';
  import { t } from '../../core/i18n';
  import PanelCloseButton from './PanelCloseButton.svelte';

  interface Props {
    onclose?: (() => void) | undefined;
  }

  type LayoutOption = {
    value: WorkspaceLayoutPreset;
    label: string;
    dimensions: string;
    accessibleName: string;
    announcement: string;
  };

  let { onclose = undefined }: Props = $props();

  const viewer = getViewerContext();
  const settings = viewer.settings;
  const layouts: LayoutOption[] = $derived([
    {
      value: '1x1',
      label: $t('workspace.compare.single'),
      dimensions: '1 × 1',
      accessibleName: $t('workspace.compare.singleAria'),
      announcement: $t('workspace.compare.singleAnnouncement'),
    },
    {
      value: '1x2',
      label: $t('workspace.compare.sideBySide'),
      dimensions: '1 × 2',
      accessibleName: $t('workspace.compare.sideBySideAria'),
      announcement: $t('workspace.compare.sideBySideAnnouncement'),
    },
    {
      value: '2x1',
      label: $t('workspace.compare.stacked'),
      dimensions: '2 × 1',
      accessibleName: $t('workspace.compare.stackedAria'),
      announcement: $t('workspace.compare.stackedAnnouncement'),
    },
    {
      value: '1x2-panel',
      label: $t('workspace.compare.oneByTwo'),
      dimensions: '1 + 2',
      accessibleName: $t('workspace.compare.oneByTwoAria'),
      announcement: $t('workspace.compare.oneByTwoAnnouncement'),
    },
    {
      value: '2x2',
      label: $t('workspace.compare.grid'),
      dimensions: '2 × 2',
      accessibleName: $t('workspace.compare.gridAria'),
      announcement: $t('workspace.compare.gridAnnouncement'),
    },
    {
      value: 'curtain',
      label: $t('workspace.compare.curtain'),
      dimensions: 'A | B',
      accessibleName: $t('workspace.compare.curtainAria'),
      announcement: $t('workspace.compare.curtainAnnouncement'),
    },
  ]);

  let announcement = $state('');

  const selectLayout = (option: LayoutOption) => {
    if (settings.layout === option.value) return;
    settings.layout = option.value;
    announcement = option.announcement;
  };

  const handleLayoutKeydown = (event: KeyboardEvent, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % layouts.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + layouts.length) % layouts.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = layouts.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    const option = layouts[nextIndex];
    selectLayout(option);
    const group = (event.currentTarget as HTMLButtonElement).closest('[role="radiogroup"]');
    group?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[nextIndex]?.focus();
  };
</script>

<section class="panel" aria-label={$t('workspace.compare.title')}>
  <div class="panel__header">
    <div class="panel__title">{$t('workspace.compare.title')}</div>
    <PanelCloseButton lucide={true} label={$t('workspace.compare.close')} {onclose} />
  </div>

  <div class="panel__body compare-panel">
    <div class="compare-panel__intro">
      <div class="compare-panel__label">{$t('workspace.layout')}</div>
      <p>{$t('workspace.compare.description')}</p>
    </div>

    <div class="compare-panel__options" role="radiogroup" aria-label={$t('workspace.compare.group')}>
      {#each layouts as option, index (option.value)}
        <button
          type="button"
          role="radio"
          class="layout-card"
          class:layout-card--selected={settings.layout === option.value}
          aria-checked={settings.layout === option.value}
          aria-label={option.accessibleName}
          tabindex={settings.layout === option.value ? 0 : -1}
          onclick={() => selectLayout(option)}
          onkeydown={(event) => handleLayoutKeydown(event, index)}
        >
          <span class="layout-card__icon" aria-hidden="true">
            {#if option.value === '1x1'}
              <Square />
            {:else if option.value === '2x1'}
              <Rows2 />
            {:else if option.value === '2x2'}
              <Grid2x2 />
            {:else if option.value === '1x2-panel'}
              <LayoutPanelLeft />
            {:else if option.value === 'curtain'}
              <SlidersHorizontal />
            {:else}
              <Columns2 />
            {/if}
          </span>
          <span class="layout-card__copy">
            <span class="layout-card__label">{option.label}</span>
            <span class="layout-card__dimensions">{option.dimensions}</span>
          </span>
        </button>
      {/each}
    </div>

    <div class="compare-panel__status" aria-live="polite" aria-atomic="true">
      {announcement}
    </div>
  </div>
</section>

<style>
  .compare-panel {
    display: grid;
    gap: 14px;
  }

  .compare-panel__intro {
    display: grid;
    gap: 4px;
  }

  .compare-panel__label {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--viewer-muted);
  }

  .compare-panel__intro p {
    margin: 0;
    color: var(--viewer-muted);
    font-size: 12px;
    line-height: 1.45;
  }

  .compare-panel__options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .layout-card {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px;
    min-height: 66px;
    padding: 10px;
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    border-radius: var(--viewer-card-radius, 8px);
    background: var(--viewer-card-bg);
    color: var(--viewer-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition:
      background-color 160ms ease,
      border-color 160ms ease,
      box-shadow 160ms ease;
  }

  .layout-card:hover:not(:disabled):not(.layout-card--selected) {
    border-color: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 50%, transparent);
    background: var(--viewer-card-hover-bg);
  }

  .layout-card--selected {
    border-color: var(--viewer-accent-2, #5cc2eb);
    background: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 13%, transparent);
    box-shadow: inset 0 0 0 1px var(--viewer-accent-2, #5cc2eb);
  }

  .layout-card:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  .layout-card__icon {
    order: 2;
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    color: var(--viewer-muted);
    transition: color 160ms ease;
  }

  .layout-card__icon :global(svg) {
    width: 20px;
    height: 20px;
    stroke-width: 1.8;
  }

  .layout-card:hover:not(:disabled):not(.layout-card--selected) .layout-card__icon,
  .layout-card--selected .layout-card__icon {
    color: var(--viewer-accent-2, #5cc2eb);
  }

  .layout-card__copy {
    order: 1;
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .layout-card__label {
    color: var(--viewer-text);
    font-size: 11.5px;
    font-weight: 600;
    line-height: 1.2;
  }

  .layout-card__dimensions {
    color: var(--viewer-muted);
    font-size: 10.5px;
    font-variant-numeric: tabular-nums;
    line-height: 1.2;
  }

  .compare-panel__status {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  @container mango-viewer (max-width: 560px) {
    .compare-panel__options {
      grid-template-columns: 1fr;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .layout-card,
    .layout-card__icon {
      transition: none;
    }
  }
</style>
