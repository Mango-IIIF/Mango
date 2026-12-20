<script lang="ts">
  import { Grid2x2, Image, Images, Scroll } from '@lucide/svelte';
  import { getViewerContext, viewerSettingsThemes } from '../context';
  import { supportedLocales, t } from '../../core/i18n';
  import PanelCloseButton from './PanelCloseButton.svelte';

  interface Props {
    redesigned?: boolean;
    onclose?: (() => void) | undefined;
  }

  let { redesigned = false, onclose = undefined }: Props = $props();

  const viewer = getViewerContext();
  const settings = viewer.settings;
  const { layoutMode } = viewer.state;
  const pageLayoutDisabled = $derived(settings.layout !== '1x1');

</script>

<section class="panel" aria-label={$t('workspace.settings')}>
  <div class="panel__header">
    <div class="panel__title">{$t('workspace.settings')}</div>
    <PanelCloseButton lucide={redesigned} label={$t('workspace.closeSettings')} {onclose} />
  </div>

  <div class="panel__body settings-panel">

    <!-- language -->
    <div class="settings-panel__section">
      <div class="settings-panel__label">{$t('workspace.language')}</div>
      <select
        name="viewer-language"
        aria-label={$t('workspace.language')}
        value={settings.locale}
        onchange={(event) => settings.locale = (event.currentTarget as HTMLSelectElement).value}
      >
        {#each supportedLocales as option}
          <option value={option}>{option.toUpperCase()}</option>
        {/each}
      </select>
    </div>

    <!-- theme -->
    <div class="settings-panel__section">
      <div class="settings-panel__label">{$t('workspace.theme')}</div>
      <div class="panel__tabs">
        {#each viewerSettingsThemes as option}
          <button
            type="button"
            class="panel__tab"
            class:panel__tab--active={settings.theme === option}
            onclick={() => (settings.theme = option)}
          >{$t(`workspace.theme${option[0].toUpperCase()}${option.slice(1)}`)}</button>
        {/each}
      </div>
    </div>

    <!-- page layout -->
    <div
      class="settings-panel__section"
      class:settings-panel__section--disabled={pageLayoutDisabled}
      aria-disabled={pageLayoutDisabled}
    >
      <div class="settings-panel__label">{$t('workspace.viewMode')}</div>
      <div class="page-layout-options" role="radiogroup" aria-label={$t('workspace.pageLayout.group')}>
        <button
          type="button"
          role="radio"
          class="page-layout-card"
          class:page-layout-card--selected={$layoutMode === 'single'}
          aria-checked={$layoutMode === 'single'}
          aria-label={$t('workspace.pageLayout.singleAria')}
          disabled={pageLayoutDisabled}
          onclick={() => settings.layoutMode = 'single'}
        >
          <span>{$t('workspace.viewModeSingle')}</span>
          <Image aria-hidden="true" />
        </button>
        <button
          type="button"
          role="radio"
          class="page-layout-card"
          class:page-layout-card--selected={$layoutMode === 'two-page'}
          aria-checked={$layoutMode === 'two-page'}
          aria-label={$t('workspace.pageLayout.sideBySideAria')}
          disabled={pageLayoutDisabled}
          onclick={() => settings.layoutMode = 'two-page'}
        >
          <span>{$t('workspace.viewModePaged')}</span>
          <Images aria-hidden="true" />
        </button>
        <button
          type="button"
          role="radio"
          class="page-layout-card"
          class:page-layout-card--selected={$layoutMode === 'continuous'}
          aria-checked={$layoutMode === 'continuous'}
          aria-label={$t('workspace.pageLayout.continuousAria')}
          disabled={pageLayoutDisabled}
          onclick={() => settings.layoutMode = 'continuous'}
        >
          <span>{$t('workspace.viewModeContinuous')}</span>
          <Scroll aria-hidden="true" />
        </button>
        <button
          type="button"
          role="radio"
          class="page-layout-card"
          class:page-layout-card--selected={$layoutMode === 'gallery'}
          aria-checked={$layoutMode === 'gallery'}
          aria-label={$t('workspace.pageLayout.galleryAria')}
          disabled={pageLayoutDisabled}
          onclick={() => settings.layoutMode = 'gallery'}
        >
          <span>{$t('workspace.viewModeGallery')}</span>
          <Grid2x2 aria-hidden="true" />
        </button>
      </div>
    </div>

    <!-- comparison workspace -->
    <div class="settings-panel__section">
      <div class="settings-panel__label">{$t('workspace.compare.title')}</div>
      <select
        name="comparison-layout"
        aria-label={$t('workspace.compare.group')}
        value={settings.layout}
        onchange={(event) => settings.layout = (event.currentTarget as HTMLSelectElement).value as typeof settings.layout}
      >
        <option value="1x1">{$t('workspace.compare.single')} — 1 × 1</option>
        <option value="1x2">{$t('workspace.compare.sideBySide')} — 1 × 2</option>
        <option value="2x1">{$t('workspace.compare.stacked')} — 2 × 1</option>
        <option value="1x2-panel">{$t('workspace.compare.oneByTwo')} — 1 + 2</option>
        <option value="2x2">{$t('workspace.compare.grid')} — 2 × 2</option>
        <option value="curtain">{$t('workspace.compare.curtain')} — 1 | 2</option>
      </select>
    </div>

  </div>
</section>

<style>
  .settings-panel {
    display: grid;
    gap: 10px;
  }
  .settings-panel__section {
    display: grid;
    gap: 8px;
  }
  .settings-panel__label {
    font-size: 10px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--viewer-muted);
  }
  .settings-panel__section--disabled {
    opacity: 0.48;
  }
  select {
    border-radius: var(--viewer-control-radius, 6px);
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    background: var(--viewer-card-bg);
    color: var(--viewer-text);
    font: inherit;
    font-size: 12px;
    padding: 7px 9px;
  }

  .settings-panel .panel__tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 6px;
    border-radius: var(--viewer-card-radius, 8px);
  }

  .settings-panel .panel__tab {
    flex: 1 1 calc(50% - 6px);
    min-width: 72px;
    border-radius: var(--viewer-control-radius, 6px);
    text-align: center;
  }

  .page-layout-options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .page-layout-card {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px;
    min-height: 48px;
    padding: 8px 10px;
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    border-radius: var(--viewer-card-radius, 8px);
    background: var(--viewer-card-bg);
    color: var(--viewer-text);
    font: inherit;
    font-size: 11.5px;
    font-weight: 600;
    line-height: 1.2;
    text-align: left;
    cursor: pointer;
    transition:
      background-color 160ms ease,
      border-color 160ms ease,
      box-shadow 160ms ease;
  }

  .page-layout-card :global(svg) {
    width: 18px;
    height: 18px;
    color: var(--viewer-muted);
    stroke-width: 1.8;
    transition: color 160ms ease;
  }

  .page-layout-card:hover:not(:disabled):not(.page-layout-card--selected) {
    border-color: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 50%, transparent);
    background: var(--viewer-card-hover-bg);
  }

  .page-layout-card:hover:not(:disabled):not(.page-layout-card--selected) :global(svg),
  .page-layout-card--selected :global(svg) {
    color: var(--viewer-accent-2, #5cc2eb);
  }

  .page-layout-card--selected {
    border-color: var(--viewer-accent-2, #5cc2eb);
    background: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 13%, transparent);
    color: var(--viewer-text);
    box-shadow: inset 0 0 0 1px var(--viewer-accent-2, #5cc2eb);
  }

  .page-layout-card:focus-visible {
    outline: 2px solid var(--viewer-focus-ring);
    outline-offset: 2px;
  }

  .page-layout-card:disabled {
    cursor: not-allowed;
  }

  @container mango-viewer (max-width: 560px) {
    .page-layout-options {
      grid-template-columns: 1fr;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .page-layout-card,
    .page-layout-card :global(svg) {
      transition: none;
    }
  }
</style>
