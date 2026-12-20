<script lang="ts">
  import { RotateCcw } from '@lucide/svelte';
  import { getViewerContext } from '../context';
  import { t } from '../../core/i18n';
  import PanelCloseButton from './PanelCloseButton.svelte';
  import RangeSlider from './RangeSlider.svelte';

  interface Props {
    redesigned?: boolean;
    onclose?: () => void;
  }

  let { redesigned = false, onclose = undefined }: Props = $props();

  const viewer = getViewerContext();
  const { mediaType } = viewer.derived;
  const { imageFilters } = viewer.state;
  const controller = viewer.controller;

  const isDisabled = $derived($mediaType !== 'image');
  const hasAnyModification = $derived(
    $imageFilters.brightness !== 100 ||
      $imageFilters.contrast !== 100 ||
      $imageFilters.saturation !== 100 ||
      $imageFilters.invert ||
      $imageFilters.grayscale,
  );
</script>

<section class="panel panel--tools" aria-label={$t('viewer.panels.tools.label')}>
  <div class="panel__header">
    <div class="panel__title">{$t('viewer.panels.tools.title')}</div>
    <PanelCloseButton
      lucide={redesigned}
      label={$t('viewer.panels.tools.close')}
      {onclose}
    />
  </div>
  <div class="panel__body">
    {#if isDisabled}
      <div class="tools__note">
        {$t('viewer.panels.tools.note')}
      </div>
    {/if}

    <div class="tools__card">
      <div class="tools__group">
        <div class="tools__label-row">
          <label class="tools__label" for="brightness-slider">
            {$t('viewer.panels.tools.brightness')}
          </label>
          <div class="tools__value-group">
            {#if $imageFilters.brightness !== 100 && !isDisabled}
              <button
                type="button"
                class="tools__inline-reset"
                aria-label={$t('viewer.panels.tools.resetFilter', {
                  label: $t('viewer.panels.tools.brightness'),
                })}
                title={$t('viewer.panels.tools.resetFilter', {
                  label: $t('viewer.panels.tools.brightness'),
                })}
                onclick={() => controller.updateImageFilter('brightness', 100)}
              >
                <RotateCcw aria-hidden="true" />
              </button>
            {/if}
            <span class="tools__value">{$imageFilters.brightness}%</span>
          </div>
        </div>
        <RangeSlider
          id="brightness-slider"
          name="brightness"
          min={0}
          max={200}
          value={$imageFilters.brightness}
          defaultValue={100}
          centerOrigin={true}
          disabled={isDisabled}
          oninput={(value) => controller.updateImageFilter('brightness', value)}
        />
      </div>

      <div class="tools__group">
        <div class="tools__label-row">
          <label class="tools__label" for="contrast-slider">
            {$t('viewer.panels.tools.contrast')}
          </label>
          <div class="tools__value-group">
            {#if $imageFilters.contrast !== 100 && !isDisabled}
              <button
                type="button"
                class="tools__inline-reset"
                aria-label={$t('viewer.panels.tools.resetFilter', {
                  label: $t('viewer.panels.tools.contrast'),
                })}
                title={$t('viewer.panels.tools.resetFilter', {
                  label: $t('viewer.panels.tools.contrast'),
                })}
                onclick={() => controller.updateImageFilter('contrast', 100)}
              >
                <RotateCcw aria-hidden="true" />
              </button>
            {/if}
            <span class="tools__value">{$imageFilters.contrast}%</span>
          </div>
        </div>
        <RangeSlider
          id="contrast-slider"
          name="contrast"
          min={0}
          max={200}
          value={$imageFilters.contrast}
          defaultValue={100}
          centerOrigin={true}
          disabled={isDisabled}
          oninput={(value) => controller.updateImageFilter('contrast', value)}
        />
      </div>

      <div class="tools__group">
        <div class="tools__label-row">
          <label class="tools__label" for="saturation-slider">
            {$t('viewer.panels.tools.saturation')}
          </label>
          <div class="tools__value-group">
            {#if $imageFilters.saturation !== 100 && !isDisabled}
              <button
                type="button"
                class="tools__inline-reset"
                aria-label={$t('viewer.panels.tools.resetFilter', {
                  label: $t('viewer.panels.tools.saturation'),
                })}
                title={$t('viewer.panels.tools.resetFilter', {
                  label: $t('viewer.panels.tools.saturation'),
                })}
                onclick={() => controller.updateImageFilter('saturation', 100)}
              >
                <RotateCcw aria-hidden="true" />
              </button>
            {/if}
            <span class="tools__value">{$imageFilters.saturation}%</span>
          </div>
        </div>
        <RangeSlider
          id="saturation-slider"
          name="saturation"
          min={0}
          max={200}
          value={$imageFilters.saturation}
          defaultValue={100}
          centerOrigin={true}
          disabled={isDisabled}
          oninput={(value) => controller.updateImageFilter('saturation', value)}
        />
      </div>
    </div>

    <div class="tools__divider">{$t('viewer.panels.tools.effects')}</div>

    <label class="tools__toggle" class:tools__toggle--disabled={isDisabled}>
      <span>{$t('viewer.panels.tools.invert')}</span>
      <span class="tools__switch">
        <input
          name="invert"
          type="checkbox"
          checked={$imageFilters.invert}
          disabled={isDisabled}
          onchange={(event) =>
            controller.updateImageFilter(
              'invert',
              (event.currentTarget as HTMLInputElement).checked,
            )
          }
        />
        <span class="tools__switch-track" aria-hidden="true"></span>
      </span>
    </label>

    <label class="tools__toggle" class:tools__toggle--disabled={isDisabled}>
      <span>{$t('viewer.panels.tools.grayscale')}</span>
      <span class="tools__switch">
        <input
          name="grayscale"
          type="checkbox"
          checked={$imageFilters.grayscale}
          disabled={isDisabled}
          onchange={(event) =>
            controller.updateImageFilter(
              'grayscale',
              (event.currentTarget as HTMLInputElement).checked,
            )
          }
        />
        <span class="tools__switch-track" aria-hidden="true"></span>
      </span>
    </label>

    <button
      class="tools__reset"
      type="button"
      disabled={isDisabled || !hasAnyModification}
      onclick={() => controller.resetImageFilters()}
    >
      <RotateCcw aria-hidden="true" />
      <span>{$t('viewer.panels.tools.reset')}</span>
    </button>
  </div>
</section>

<style>
  .tools__note {
    font-size: 12px;
    color: var(--viewer-muted);
    margin-bottom: 12px;
    padding: 8px 10px;
    border-radius: var(--viewer-card-radius, 8px);
    background: var(--viewer-well-bg);
    border: 1px solid var(--viewer-panel-border);
  }

  .tools__card {
    display: grid;
    gap: 12px;
    padding: 12px;
    border-radius: var(--viewer-card-radius, 8px);
    background: var(--viewer-card-bg);
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    margin-bottom: 12px;
  }

  .tools__group {
    display: grid;
    gap: 4px;
  }

  .tools__label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .tools__label {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    color: var(--viewer-muted);
  }

  .tools__value-group {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .tools__inline-reset {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    padding: 0;
    border: 0;
    border-radius: var(--viewer-control-radius, 6px);
    background: transparent;
    color: var(--viewer-accent-2);
    cursor: pointer;
    transition: background-color 140ms ease;
  }

  .tools__inline-reset:hover {
    background: color-mix(in srgb, var(--viewer-accent-2) 14%, transparent);
  }

  .tools__inline-reset :global(svg) {
    width: 12px;
    height: 12px;
    stroke-width: 2;
  }

  .tools__value {
    font-size: 11.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--viewer-text);
    min-width: 34px;
    text-align: right;
  }

  .tools__divider {
    margin: 4px 0 8px;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--viewer-muted);
  }

  .tools__toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 10px;
    border-radius: var(--viewer-card-radius, 8px);
    background: var(--viewer-card-bg);
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    font-size: 12px;
    font-weight: 500;
    color: var(--viewer-text);
    margin-bottom: 8px;
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease;
  }

  .tools__toggle:hover:not(.tools__toggle--disabled) {
    background: var(--viewer-card-hover-bg);
  }

  .tools__toggle--disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .tools__switch {
    position: relative;
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
  }

  .tools__switch input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: inherit;
    z-index: 1;
  }

  .tools__switch-track {
    position: relative;
    display: inline-block;
    width: 34px;
    height: 19px;
    border-radius: 999px;
    background: var(--viewer-slider-track);
    transition: background-color 150ms ease;
  }

  .tools__switch-track::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 15px;
    height: 15px;
    border-radius: 999px;
    background: var(--viewer-surface, #fff);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
    transition: transform 150ms ease;
  }

  .tools__switch input:checked + .tools__switch-track {
    background: var(--viewer-accent-2);
  }

  .tools__switch input:checked + .tools__switch-track::after {
    transform: translateX(15px);
  }

  .tools__switch input:focus-visible + .tools__switch-track {
    outline: 2px solid var(--viewer-focus-ring);
    outline-offset: 2px;
  }

  .tools__reset {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    width: 100%;
    margin-top: 4px;
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    border-radius: var(--viewer-control-radius, 6px);
    padding: 7px 12px;
    background: var(--viewer-card-bg);
    color: var(--viewer-text);
    font: inherit;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease;
  }

  .tools__reset :global(svg) {
    width: 13px;
    height: 13px;
    stroke-width: 2;
  }

  .tools__reset:hover:not(:disabled) {
    background: var(--viewer-card-hover-bg);
    border-color: var(--viewer-accent-2);
  }

  .tools__reset:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  @media (prefers-reduced-motion: reduce) {
    .tools__switch-track,
    .tools__switch-track::after {
      transition: none;
    }
  }
</style>
