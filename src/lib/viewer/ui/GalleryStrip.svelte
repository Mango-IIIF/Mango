<script lang="ts">
  import {
    ArrowRight,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    ImageOff,
    LayoutGrid,
  } from '@lucide/svelte';
  import { t } from '../../core/i18n';
  import type { CanvasSummary } from '../../core/state/manifests';

  /**
   * Page thumbnails: a filmstrip with an integrated fast page scrubber under the
   * stage toolbar, or a responsive thumbnail grid in a sidebar panel.
   */
  interface Props {
    canvases?: CanvasSummary[];
    canvasThumbnails?: Array<string | null>;
    selectedCanvasIndex?: number;
    layout?: 'strip' | 'grid';
    oncanvasSelect?: (payload: { index: number }) => void;
    /** Opens every page in the stage's gallery view. */
    onviewall?: () => void;
  }

  let {
    canvases = [],
    canvasThumbnails = [],
    selectedCanvasIndex = 0,
    layout = 'strip',
    oncanvasSelect = undefined,
    onviewall = undefined,
  }: Props = $props();

  let buttons: HTMLButtonElement[] = $state([]);
  let pages: HTMLElement | undefined = $state();
  let stripCollapsed = $state(false);
  let canScrollLeft = $state(false);
  let canScrollRight = $state(false);

  let isScrubbing = $state(false);
  let scrubIndex = $state(0);

  const totalCanvases = $derived(canvases.length);
  const showScrubber = $derived(layout === 'strip' && totalCanvases > 5);
  const activeScrubIndex = $derived(isScrubbing ? scrubIndex : selectedCanvasIndex);
  const scrubPercent = $derived(
    totalCanvases > 1 ? (activeScrubIndex / (totalCanvases - 1)) * 100 : 0,
  );
  const popoverLeftPercent = $derived(Math.min(88, Math.max(12, scrubPercent)));
  const previewCanvas = $derived(canvases[activeScrubIndex] ?? null);
  const previewThumb = $derived(canvasThumbnails[activeScrubIndex] ?? null);

  const updateScrollButtons = () => {
    const el = pages;
    if (!el || layout !== 'strip') {
      canScrollLeft = false;
      canScrollRight = false;
      return;
    }
    canScrollLeft = el.scrollLeft > 4;
    canScrollRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
  };

  /*
   * Keep the current page in view as it changes. Only the strip scrolls:
   * scrollIntoView would also scroll the sidebar and the host page.
   */
  $effect(() => {
    const button = buttons[selectedCanvasIndex];
    if (layout !== 'strip' || stripCollapsed || !pages || !button) return;
    const start = button.offsetLeft - 14;
    const end = button.offsetLeft + button.offsetWidth + 14 - pages.clientWidth;
    if (start < pages.scrollLeft) pages.scrollLeft = start;
    else if (end > pages.scrollLeft) pages.scrollLeft = end;
    updateScrollButtons();
  });

  $effect(() => {
    const el = pages;
    if (!el || layout !== 'strip' || stripCollapsed) return;
    updateScrollButtons();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => updateScrollButtons());
    observer.observe(el);
    return () => observer.disconnect();
  });

  const scrollStripBy = (delta: number) => {
    pages?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleScrubInput = (event: Event) => {
    const raw = Number((event.currentTarget as HTMLInputElement).value);
    if (!Number.isFinite(raw)) return;
    isScrubbing = true;
    scrubIndex = Math.min(Math.max(0, Math.round(raw)), Math.max(0, totalCanvases - 1));
  };

  const commitScrub = () => {
    if (!isScrubbing) return;
    const target = scrubIndex;
    isScrubbing = false;
    if (target !== selectedCanvasIndex) {
      oncanvasSelect?.({ index: target });
    }
  };

  const handleScrubKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && isScrubbing) {
      isScrubbing = false;
      scrubIndex = selectedCanvasIndex;
    }
  };

  const onkeydown = (event: KeyboardEvent, index: number) => {
    const forward = layout === 'grid' ? ['ArrowRight', 'ArrowDown'] : ['ArrowRight'];
    const back = layout === 'grid' ? ['ArrowLeft', 'ArrowUp'] : ['ArrowLeft'];
    const next = forward.includes(event.key)
      ? index + 1
      : back.includes(event.key)
        ? index - 1
        : -1;
    if (next < 0 || next >= canvases.length) return;
    event.preventDefault();
    buttons[next]?.focus();
  };
</script>

<div class="gallery-strip gallery-strip--{layout}">
  {#if showScrubber}
    <div class="gallery-scrubber">
      {#if isScrubbing && previewCanvas}
        <div
          class="gallery-scrubber__popover"
          style:left={`${popoverLeftPercent}%`}
          role="status"
          aria-live="polite"
        >
          <div class="gallery-scrubber__popover-thumb">
            {#if previewThumb}
              <img src={previewThumb} alt="" />
            {:else}
              <ImageOff size={16} aria-hidden="true" />
            {/if}
          </div>
          <div class="gallery-scrubber__popover-copy">
            <span class="gallery-scrubber__popover-label">{previewCanvas.label}</span>
            <span class="gallery-scrubber__popover-count">
              {activeScrubIndex + 1} / {totalCanvases}
            </span>
          </div>
        </div>
      {/if}

      <span class="gallery-scrubber__bound" aria-hidden="true">1</span>
      <div class="gallery-scrubber__track-wrap">
        <div class="gallery-scrubber__track" aria-hidden="true">
          <span class="gallery-scrubber__fill" style:width={`${scrubPercent}%`}></span>
        </div>
        <input
          class="gallery-scrubber__input"
          type="range"
          name="gallery-page-scrubber"
          min="0"
          max={Math.max(0, totalCanvases - 1)}
          value={activeScrubIndex}
          aria-label={$t('viewer.gallery.scrubPages')}
          aria-valuetext={previewCanvas
            ? $t('viewer.gallery.page', { n: activeScrubIndex + 1, label: previewCanvas.label })
            : undefined}
          oninput={handleScrubInput}
          onchange={commitScrub}
          onpointerup={commitScrub}
          onblur={commitScrub}
          onkeydown={handleScrubKeydown}
        />
      </div>
      <span class="gallery-scrubber__bound" aria-hidden="true">{totalCanvases}</span>

      <button
        type="button"
        class="gallery-scrubber__toggle"
        aria-label={stripCollapsed
          ? $t('viewer.gallery.expandStrip')
          : $t('viewer.gallery.collapseStrip')}
        title={stripCollapsed
          ? $t('viewer.gallery.expandStrip')
          : $t('viewer.gallery.collapseStrip')}
        aria-expanded={!stripCollapsed}
        onclick={() => (stripCollapsed = !stripCollapsed)}
      >
        {#if stripCollapsed}
          <ChevronUp aria-hidden="true" />
        {:else}
          <ChevronDown aria-hidden="true" />
        {/if}
      </button>
    </div>
  {/if}

  {#if !stripCollapsed || layout === 'grid'}
    <div class="gallery-strip__row">
      {#if layout === 'strip'}
        <button
          type="button"
          class="gallery-strip__scroll-btn gallery-strip__scroll-btn--left"
          aria-label={$t('viewer.gallery.scrollLeft')}
          disabled={!canScrollLeft}
          onclick={() => scrollStripBy(-240)}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
      {/if}

      <nav
        class="gallery-strip__pages"
        bind:this={pages}
        onscroll={updateScrollButtons}
        aria-label={$t('viewer.gallery.label')}
      >
        {#each canvases as canvas (canvas.id)}
          <button
            type="button"
            bind:this={buttons[canvas.index]}
            class="gallery-strip__page"
            class:gallery-strip__page--active={canvas.index === selectedCanvasIndex}
            aria-current={canvas.index === selectedCanvasIndex ? 'page' : undefined}
            aria-label={$t('viewer.gallery.page', { n: canvas.index + 1, label: canvas.label })}
            title={canvas.label}
            onclick={() => oncanvasSelect?.({ index: canvas.index })}
            onkeydown={(event) => onkeydown(event, canvas.index)}
          >
            <span class="gallery-strip__mat">
              {#if canvasThumbnails[canvas.index]}
                <img src={canvasThumbnails[canvas.index]} alt="" loading="lazy" />
              {:else}
                <ImageOff size={18} aria-label={$t('viewer.gallery.unavailable')} />
              {/if}
            </span>
            <span class="gallery-strip__n">{canvas.index + 1}</span>
          </button>
        {/each}
      </nav>

      {#if layout === 'strip'}
        <button
          type="button"
          class="gallery-strip__scroll-btn gallery-strip__scroll-btn--right"
          aria-label={$t('viewer.gallery.scrollRight')}
          disabled={!canScrollRight}
          onclick={() => scrollStripBy(240)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      {/if}

      {#if onviewall}
        <button
          class="gallery-strip__all"
          type="button"
          title={$t('viewer.gallery.viewAll', { count: canvases.length })}
          onclick={() => onviewall?.()}
        >
          <LayoutGrid class="gallery-strip__all-grid" aria-hidden="true" />
          <span>{$t('viewer.gallery.viewAll', { count: canvases.length })}</span>
          <ArrowRight class="gallery-strip__all-arrow" aria-hidden="true" />
        </button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .gallery-strip {
    container: gallery-strip / inline-size;
    display: flex;
    flex-direction: column;
    min-width: 0;
    border-top: 1px solid var(--viewer-panel-border);
    background: var(--viewer-surface);
  }

  .gallery-strip--grid {
    border-top: 0;
    background: transparent;
  }

  /* Fast page scrubber bar */
  .gallery-scrubber {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 12px;
    border-bottom: 1px solid var(--viewer-panel-border);
    background: var(--viewer-surface);
  }

  .gallery-scrubber__bound {
    flex: none;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--viewer-muted);
    min-width: 16px;
    text-align: center;
  }

  .gallery-scrubber__track-wrap {
    position: relative;
    flex: 1;
    display: flex;
    align-items: center;
    height: 20px;
    min-width: 0;
  }

  .gallery-scrubber__track {
    position: relative;
    width: 100%;
    height: 4px;
    border-radius: 999px;
    background: var(--viewer-slider-track, rgba(255, 255, 255, 0.16));
    pointer-events: none;
  }

  .gallery-scrubber__fill {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    border-radius: 999px;
    background: var(--viewer-slider-fill, var(--viewer-accent-2, #5cc2eb));
  }

  .gallery-scrubber__input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    appearance: none;
    -webkit-appearance: none;
    background: transparent;
    cursor: pointer;
    z-index: 2;
  }

  .gallery-scrubber__input::-webkit-slider-runnable-track {
    height: 4px;
    background: transparent;
  }

  .gallery-scrubber__input::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 13px;
    height: 13px;
    margin-top: -4.5px;
    border-radius: 999px;
    background: var(--viewer-slider-thumb-bg, var(--viewer-surface));
    border: 2px solid var(--viewer-slider-thumb-border, var(--viewer-accent-2));
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
    transition: transform 120ms ease;
  }

  .gallery-scrubber__input:hover::-webkit-slider-thumb {
    transform: scale(1.16);
  }

  .gallery-scrubber__input::-moz-range-track {
    height: 4px;
    background: transparent;
  }

  .gallery-scrubber__input::-moz-range-thumb {
    width: 13px;
    height: 13px;
    border-radius: 999px;
    background: var(--viewer-slider-thumb-bg, var(--viewer-surface));
    border: 2px solid var(--viewer-slider-thumb-border, var(--viewer-accent-2));
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
  }

  .gallery-scrubber__toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 24px;
    height: 24px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: var(--viewer-control-radius, 6px);
    background: transparent;
    color: var(--viewer-muted);
    cursor: pointer;
  }

  .gallery-scrubber__toggle:hover {
    color: var(--viewer-text);
    background: var(--viewer-card-hover-bg);
    border-color: var(--viewer-panel-border);
  }

  .gallery-scrubber__toggle :global(svg) {
    width: 15px;
    height: 15px;
  }

  .gallery-scrubber__popover {
    position: absolute;
    bottom: calc(100% + 8px);
    transform: translateX(-50%);
    z-index: 25;
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: 240px;
    padding: 7px 10px 7px 7px;
    border-radius: var(--viewer-card-radius, 8px);
    border: 1px solid var(--viewer-panel-border-strong, var(--viewer-panel-border));
    background: var(--viewer-panel-strong);
    color: var(--viewer-text);
    box-shadow: 0 10px 24px rgba(0, 0, 0, 0.34);
    pointer-events: none;
  }

  .gallery-scrubber__popover-thumb {
    display: grid;
    place-items: center;
    width: 36px;
    height: 46px;
    flex: none;
    overflow: hidden;
    border-radius: 4px;
    background: var(--viewer-well-bg);
    color: var(--viewer-muted);
  }

  .gallery-scrubber__popover-thumb img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .gallery-scrubber__popover-copy {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .gallery-scrubber__popover-label {
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .gallery-scrubber__popover-count {
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--viewer-muted);
  }

  /* Thumbnail strip row */
  .gallery-strip__row {
    display: flex;
    align-items: stretch;
    min-width: 0;
  }

  .gallery-strip--grid .gallery-strip__row {
    display: grid;
    gap: 12px;
  }

  .gallery-strip__scroll-btn {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 28px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--viewer-muted);
    cursor: pointer;
    transition: color 140ms ease, background-color 140ms ease;
  }

  .gallery-strip__scroll-btn--left {
    border-right: 1px solid var(--viewer-panel-border);
  }

  .gallery-strip__scroll-btn--right {
    border-left: 1px solid var(--viewer-panel-border);
  }

  .gallery-strip__scroll-btn:hover:not(:disabled) {
    color: var(--viewer-text);
    background: var(--viewer-card-hover-bg);
  }

  .gallery-strip__scroll-btn:disabled {
    opacity: 0.28;
    cursor: default;
  }

  .gallery-strip__scroll-btn :global(svg) {
    width: 16px;
    height: 16px;
  }

  /* Positioned, so the thumbnails' offsetLeft is measured from it. */
  .gallery-strip__pages {
    position: relative;
    display: flex;
    flex: 1;
    gap: 8px;
    min-width: 0;
    padding: 7px 10px;
    overflow-x: auto;
    scrollbar-width: none;
    scroll-behavior: smooth;
  }

  .gallery-strip__pages::-webkit-scrollbar {
    display: none;
  }

  .gallery-strip--grid .gallery-strip__pages {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(68px, 1fr));
    gap: 10px;
    padding: 0;
    overflow: visible;
  }

  .gallery-strip__all {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 6px;
    align-self: stretch;
    padding: 0 14px;
    border: 0;
    border-left: 1px solid var(--viewer-panel-border);
    background: transparent;
    color: var(--viewer-muted);
    font: inherit;
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
    transition: color 140ms ease, background-color 140ms ease;
  }

  .gallery-strip--grid .gallery-strip__all {
    justify-self: start;
    padding: 6px 0;
    border-left: 0;
  }

  .gallery-strip__all:hover {
    color: var(--viewer-text);
    background: var(--viewer-card-hover-bg);
  }

  .gallery-strip--grid .gallery-strip__all:hover {
    background: transparent;
  }

  .gallery-strip__all :global(svg) {
    width: 15px;
    height: 15px;
  }

  .gallery-strip__all :global(.gallery-strip__all-grid) {
    display: none;
  }

  /* Narrow strips keep their width for thumbnails: View all becomes an icon. */
  @container gallery-strip (width <= 560px) {
    .gallery-strip--strip .gallery-strip__all {
      padding: 0 10px;
    }

    .gallery-strip--strip .gallery-strip__all span,
    .gallery-strip--strip .gallery-strip__all :global(.gallery-strip__all-arrow) {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    .gallery-strip--strip .gallery-strip__all :global(.gallery-strip__all-grid) {
      display: block;
      width: 18px;
      height: 18px;
    }

    .gallery-strip__scroll-btn {
      display: none;
    }
  }

  .gallery-strip__page {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    flex: 0 0 auto;
    width: 60px;
    padding: 3px;
    border: 2px solid transparent;
    border-radius: var(--viewer-control-radius, 6px);
    background: transparent;
    color: var(--viewer-muted);
    cursor: pointer;
    transition: border-color 140ms ease, background-color 140ms ease;
  }

  .gallery-strip--grid .gallery-strip__page {
    width: 100%;
  }

  .gallery-strip__page:hover {
    border-color: var(--viewer-panel-border-strong, var(--viewer-panel-border));
    background: var(--viewer-card-bg);
  }

  .gallery-strip__page--active,
  .gallery-strip__page--active:hover {
    border-color: var(--viewer-accent-2);
    background: color-mix(in srgb, var(--viewer-accent-2) 12%, transparent);
    color: var(--viewer-text);
  }

  .gallery-strip__mat {
    display: grid;
    place-items: center;
    width: 100%;
    height: 58px;
    overflow: hidden;
    border-radius: 4px;
    background: var(--viewer-well-bg);
    border: 1px solid var(--viewer-panel-border);
    box-sizing: border-box;
    padding: 2px;
  }

  .gallery-strip--grid .gallery-strip__mat {
    height: auto;
    aspect-ratio: 3 / 4;
  }

  .gallery-strip__mat img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }

  .gallery-strip__n {
    font-size: 10.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1;
    color: inherit;
  }

  .gallery-strip__page--active .gallery-strip__n {
    color: var(--viewer-accent-2);
  }

  @media (prefers-reduced-motion: reduce) {
    .gallery-strip__pages {
      scroll-behavior: auto;
    }

    .gallery-scrubber__input::-webkit-slider-thumb {
      transition: none;
    }
  }
</style>
