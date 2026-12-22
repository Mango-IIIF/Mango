<script lang="ts">
  import { getViewerContext } from '../context';
  import { t } from '../../core/i18n';
  import PanelCloseButton from './PanelCloseButton.svelte';
  import RangeSlider from './RangeSlider.svelte';

  interface Props {
    redesigned?: boolean;
    onclose?: (() => void) | undefined;
  }

  let { redesigned = false, onclose = undefined }: Props = $props();

  const viewer = getViewerContext();
  const { mediaSources } = viewer.derived;
  const { layerOpacities } = viewer.state;
  const controller = viewer.controller;

  const getOpacity = (id: string): number => {
    if ($layerOpacities[id] !== undefined) return $layerOpacities[id];
    return $mediaSources[0]?.id === id ? 1.0 : 0.0;
  };

  const isSoloLayer = (id: string): boolean =>
    $mediaSources.length > 1 &&
    $mediaSources.every((layer) =>
      layer.id === id ? getOpacity(layer.id) === 1 : getOpacity(layer.id) === 0,
    );

  const soloLayer = (id: string) => {
    for (const layer of $mediaSources) {
      controller.updateLayerOpacity(layer.id, layer.id === id ? 1.0 : 0.0);
    }
  };
</script>

<section class="panel panel--layers" aria-label={$t('viewer.panels.layers.label')}>
  <div class="panel__header">
    <div class="panel__title">
      {redesigned ? $t('workspace.sidebar.imageLayers') : $t('viewer.panels.layers.title')}
    </div>
    <PanelCloseButton
      lucide={redesigned}
      label={$t('viewer.panels.layers.close')}
      {onclose}
    />
  </div>
  <div class="panel__body">
    <div class="layers__list">
      {#each $mediaSources as layer, index (layer.id)}
        {@const opacity = getOpacity(layer.id)}
        {@const layerName =
          layer.label ||
          (index === 0
            ? $t('viewer.panels.layers.baseImage')
            : $t('viewer.panels.layers.layerNumber', { number: index + 1 }))}
        {@const defaultPercent = index === 0 ? 100 : 0}
        {@const solo = isSoloLayer(layer.id)}
        <div class="layers__item">
          <div class="layers__info">
            <span class="layers__name" title={layerName}>{layerName}</span>
            <div class="layers__actions">
              {#if $mediaSources.length > 1}
                <button
                  type="button"
                  class="layers__solo"
                  class:layers__solo--active={solo}
                  aria-pressed={solo}
                  aria-label={$t('viewer.panels.layers.showOnly', { name: layerName })}
                  onclick={() => soloLayer(layer.id)}
                >
                  {$t('viewer.panels.layers.solo')}
                </button>
              {/if}
              <span class="layers__value">{Math.round(opacity * 100)}%</span>
            </div>
          </div>
          <RangeSlider
            name={`layer-opacity-${index}`}
            ariaLabel={layerName}
            min={0}
            max={100}
            value={Math.round(opacity * 100)}
            defaultValue={defaultPercent}
            oninput={(val) => controller.updateLayerOpacity(layer.id, val / 100)}
          />
        </div>
      {/each}
    </div>
  </div>
</section>

<style>
  .layers__list {
    display: grid;
    gap: 10px;
  }

  .layers__item {
    display: grid;
    gap: 6px;
    padding: 10px 12px;
    border-radius: var(--viewer-card-radius, 8px);
    background: var(--viewer-card-bg);
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    transition: background-color 160ms ease, border-color 160ms ease;
  }

  .layers__item:hover {
    background: var(--viewer-card-hover-bg);
  }

  .layers__info {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 11.5px;
  }

  .layers__name {
    font-weight: 600;
    color: var(--viewer-text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  .layers__actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  .layers__solo {
    padding: 2px 7px;
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    border-radius: 999px;
    background: transparent;
    color: var(--viewer-muted);
    font: inherit;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.04em;
    cursor: pointer;
    transition: border-color 140ms ease, color 140ms ease, background-color 140ms ease;
  }

  .layers__solo:hover {
    color: var(--viewer-text);
    border-color: var(--viewer-accent-2);
  }

  .layers__solo--active {
    border-color: var(--viewer-accent-2);
    background: color-mix(in srgb, var(--viewer-accent-2) 15%, transparent);
    color: var(--viewer-text);
  }

  .layers__value {
    font-weight: 600;
    color: var(--viewer-muted);
    font-variant-numeric: tabular-nums;
    min-width: 34px;
    text-align: right;
  }
</style>
