<script lang="ts">
  /**
   * Grid of every canvas in the manifest, as an alternative to the stage.
   */
  import { ArrowLeft, ImageOff, Search } from '@lucide/svelte';
  import { t } from '../../core/i18n';
  import type { CanvasSummary } from '../../core/state/manifests';

  let {
    canvases = [],
    thumbnails = [],
    selectedCanvasIndex = 0,
    onselect,
    onback,
  }: {
    canvases?: CanvasSummary[];
    /** Resolved thumbnail src per canvas index, sparse while they load. */
    thumbnails?: Array<string | null | undefined>;
    selectedCanvasIndex?: number;
    onselect?: (detail: { index: number }) => void;
    onback?: () => void;
  } = $props();

  let filterQuery = $state('');

  const labelFor = (canvas: CanvasSummary): string =>
    canvas.label || `Page ${canvas.index + 1}`;

  const filteredCanvases = $derived.by(() => {
    const query = filterQuery.trim().toLowerCase();
    if (!query) return canvases;
    return canvases.filter((canvas) => {
      const label = labelFor(canvas).toLowerCase();
      const pageNum = String(canvas.index + 1);
      return label.includes(query) || pageNum.includes(query);
    });
  });
</script>

<div class="stage-gallery-view">
  <header class="stage-gallery-view__bar">
    <div class="stage-gallery-view__bar-start">
      {#if onback}
        <button
          type="button"
          class="stage-gallery-view__back"
          onclick={() => onback?.()}
        >
          <ArrowLeft aria-hidden="true" />
          <span>{$t('viewer.gallery.backToViewer')}</span>
        </button>
      {/if}
      <span class="stage-gallery-view__count">
        {filteredCanvases.length} / {canvases.length}
      </span>
    </div>

    {#if canvases.length > 6}
      <label class="stage-gallery-view__search">
        <Search aria-hidden="true" />
        <input
          type="search"
          name="gallery-filter"
          aria-label={$t('viewer.gallery.filterLabel')}
          placeholder={$t('viewer.gallery.filterPlaceholder')}
          bind:value={filterQuery}
        />
      </label>
    {/if}
  </header>

  {#if filteredCanvases.length === 0}
    <div class="stage-gallery-view__empty">
      {$t('viewer.gallery.noMatches')}
    </div>
  {:else}
    <div class="stage-gallery-view__grid">
      {#each filteredCanvases as canvas (canvas.id)}
        <button
          class="stage-gallery-view__card"
          class:stage-gallery-view__card--active={canvas.index === selectedCanvasIndex}
          type="button"
          onclick={() => onselect?.({ index: canvas.index })}
        >
          <div class="stage-gallery-view__thumb-wrapper">
            {#if thumbnails[canvas.index]}
              <img
                class="stage-gallery-view__img"
                src={thumbnails[canvas.index]}
                alt={labelFor(canvas)}
                loading="lazy"
              />
            {:else}
              <div
                class="stage-gallery-view__placeholder"
                aria-label={$t('viewer.gallery.unavailable')}
              >
                <ImageOff aria-hidden="true" />
                <span class="stage-gallery-view__index">{canvas.index + 1}</span>
              </div>
            {/if}
            <span class="stage-gallery-view__page-badge" aria-hidden="true">
              {canvas.index + 1}
            </span>
          </div>
          <div class="stage-gallery-view__label" title={labelFor(canvas)}>
            {labelFor(canvas)}
          </div>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .stage-gallery-view {
    display: flex;
    flex-direction: column;
    width: 100%;
    min-width: 0;
    height: 100%;
    overflow-y: auto;
    background: var(--viewer-stage, #0d1015);
    border-radius: var(--viewer-chrome-radius, 0);
    box-sizing: border-box;
  }

  .stage-gallery-view__bar {
    position: sticky;
    top: 0;
    z-index: 5;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 20px;
    border-bottom: 1px solid var(--viewer-panel-border);
    background: var(--viewer-surface);
  }

  .stage-gallery-view__bar-start {
    display: inline-flex;
    align-items: center;
    gap: 10px;
  }

  .stage-gallery-view__back {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 30px;
    padding: 0 10px;
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    border-radius: var(--viewer-control-radius, 6px);
    background: var(--viewer-card-bg);
    color: var(--viewer-text);
    font: inherit;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease;
  }

  .stage-gallery-view__back:hover {
    background: var(--viewer-card-hover-bg);
    border-color: var(--viewer-accent-2);
  }

  .stage-gallery-view__back :global(svg) {
    width: 14px;
    height: 14px;
  }

  .stage-gallery-view__count {
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: var(--viewer-muted);
  }

  .stage-gallery-view__search {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0 10px;
    height: 30px;
    border-radius: var(--viewer-control-radius, 6px);
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    background: var(--viewer-card-bg);
    color: var(--viewer-muted);
  }

  .stage-gallery-view__search :global(svg) {
    width: 14px;
    height: 14px;
    flex: none;
  }

  .stage-gallery-view__search input {
    border: 0;
    background: transparent;
    color: var(--viewer-text);
    font: inherit;
    font-size: 12px;
    width: 160px;
    outline: none;
  }

  .stage-gallery-view__search input::placeholder {
    color: var(--viewer-muted);
  }

  .stage-gallery-view__empty {
    padding: 40px 24px;
    text-align: center;
    color: var(--viewer-muted);
    font-size: 13px;
  }

  .stage-gallery-view__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(148px, 1fr));
    gap: 18px;
    width: 100%;
    padding: 20px;
    box-sizing: border-box;
  }

  .stage-gallery-view__card {
    display: flex;
    flex-direction: column;
    align-items: center;
    background: var(--viewer-card-bg);
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    border-radius: var(--viewer-card-radius, 8px);
    padding: 10px;
    cursor: pointer;
    transition: border-color 180ms ease, background-color 180ms ease;
    width: 100%;
    box-sizing: border-box;
    outline: none;
  }

  .stage-gallery-view__card:hover {
    border-color: var(--viewer-accent-2, #5cc2eb);
    background: var(--viewer-card-hover-bg);
  }

  .stage-gallery-view__card:focus-visible {
    outline: 2px solid var(--viewer-focus-ring);
    outline-offset: 2px;
  }

  .stage-gallery-view__card--active {
    border-color: var(--viewer-accent-2, #5cc2eb);
    background: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 10%, var(--viewer-card-bg));
    box-shadow: inset 0 0 0 1px var(--viewer-accent-2, #5cc2eb);
  }

  .stage-gallery-view__thumb-wrapper {
    width: 100%;
    aspect-ratio: 3 / 4;
    border-radius: calc(var(--viewer-control-radius, 6px) - 1px);
    overflow: hidden;
    background: var(--viewer-well-bg);
    display: grid;
    place-items: center;
    position: relative;
    border: 1px solid var(--viewer-panel-border);
    padding: 4px;
    box-sizing: border-box;
  }

  .stage-gallery-view__img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .stage-gallery-view__page-badge {
    position: absolute;
    right: 5px;
    bottom: 5px;
    padding: 1px 6px;
    border-radius: 4px;
    background: var(--viewer-pill-bg);
    border: 1px solid var(--viewer-pill-border);
    color: var(--viewer-text);
    font-size: 10.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .stage-gallery-view__placeholder {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    color: var(--viewer-muted);
    gap: 6px;
  }

  .stage-gallery-view__placeholder :global(svg) {
    width: 28px;
    height: 28px;
    opacity: 0.72;
  }

  .stage-gallery-view__index {
    font-size: 18px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .stage-gallery-view__label {
    margin-top: 9px;
    font-size: 12px;
    font-weight: 500;
    color: var(--viewer-text);
    text-align: center;
    width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
