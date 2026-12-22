<script lang="ts">
  import { getViewerContext } from '../context';
  import { t } from '../../core/i18n';
  import PanelCloseButton from './PanelCloseButton.svelte';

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
    // Default: base layer (first in list) is 1.0 (100% visible), others are 0.0 (0% visible)
    return $mediaSources[0]?.id === id ? 1.0 : 0.0;
  };

  const isSoloLayer = (id: string): boolean =>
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
        {@const layerName = layer.label || (index === 0 ? $t('viewer.panels.layers.baseImage') : $t('viewer.panels.layers.layerNumber', { number: index + 1 }))}
        {@const solo = isSoloLayer(layer.id)}
        <div class="layers__item">
          <div class="layers__info">
            <span class="layers__name">{layerName}</span>
            <div class="layers__actions">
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
              <span class="layers__value">{Math.round(opacity * 100)}%</span>
            </div>
          </div>
          <input
            class="layers__slider"
            type="range"
            name={`layer-opacity-${index}`}
            aria-label={layerName}
            min="0"
            max="100"
            value={Math.round(opacity * 100)}
            oninput={(event) =>
              controller.updateLayerOpacity(
                layer.id,
                Number((event.currentTarget as HTMLInputElement).value) / 100,
              )
            }
          />
        </div>
      {/each}
    </div>
  </div>
</section>

<style>
  .layers__list {
    display: grid;
    gap: 12px;
  }

  .layers__item {
    display: grid;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.03);
    transition: background-color 0.2s ease, border-color 0.2s ease;
  }

  .layers__item:hover {
    background: rgba(255, 255, 255, 0.06);
    border-color: rgba(255, 255, 255, 0.06);
  }

  .layers__info {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  .layers__name {
    font-weight: 700;
    color: var(--viewer-text, #e8edf4);
  }

  .layers__actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .layers__solo {
    padding: 2px 7px;
    border: 1px solid var(--viewer-panel-border, rgba(255, 255, 255, 0.16));
    border-radius: 999px;
    background: transparent;
    color: var(--viewer-muted, #9aa6b2);
    font: inherit;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .layers__solo:hover {
    color: var(--viewer-text, #e8edf4);
    border-color: var(--viewer-accent-2, #2ac7ff);
  }

  .layers__solo--active {
    border-color: var(--viewer-accent-2, #2ac7ff);
    background: color-mix(in srgb, var(--viewer-accent-2, #2ac7ff) 18%, transparent);
    color: var(--viewer-text, #e8edf4);
  }

  .layers__value {
    font-weight: 600;
    color: var(--viewer-muted, #9aa6b2);
    font-variant-numeric: tabular-nums;
  }

  .layers__slider {
    width: 100%;
    accent-color: var(--viewer-layer-accent, var(--viewer-accent-2, #2ac7ff));
    cursor: pointer;
    background: rgba(255, 255, 255, 0.1);
    height: 4px;
    border-radius: 2px;
    outline: none;
    transition: opacity 0.2s ease;
  }

  .layers__slider::-webkit-slider-runnable-track {
    background: transparent;
  }

  .layers__slider::-moz-range-track {
    background: transparent;
  }
</style>
