<script lang="ts">
  import {
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    ImageOff,
    LayoutGrid,
  } from '@lucide/svelte';
  import { t } from '../../core/i18n';
  import type { CanvasSummary } from '../../core/state/manifests';
  import type { ViewingDirection } from '../iiif/behaviors';

  /**
   * Page thumbnails: a horizontal filmstrip under the stage toolbar,
   * or a responsive thumbnail grid in a sidebar panel.
   */
  interface Props {
    canvases?: CanvasSummary[];
    canvasThumbnails?: Array<string | null>;
    selectedCanvasIndex?: number;
    layout?: 'strip' | 'grid';
    viewingDirection?: ViewingDirection;
    oncanvasSelect?: (payload: { index: number }) => void;
    /** Opens every page in the stage's gallery view. */
    onviewall?: () => void;
  }

  let {
    canvases = [],
    canvasThumbnails = [],
    selectedCanvasIndex = 0,
    layout = 'strip',
    viewingDirection = 'left-to-right',
    oncanvasSelect = undefined,
    onviewall = undefined,
  }: Props = $props();

  let buttons: HTMLButtonElement[] = $state([]);
  let pages: HTMLElement | undefined = $state();
  let canScrollLeft = $state(false);
  let canScrollRight = $state(false);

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
    if (layout !== 'strip' || !pages || !button) return;
    const start = button.offsetLeft - 14;
    const end = button.offsetLeft + button.offsetWidth + 14 - pages.clientWidth;
    if (start < pages.scrollLeft) pages.scrollLeft = start;
    else if (end > pages.scrollLeft) pages.scrollLeft = end;
    updateScrollButtons();
  });

  $effect(() => {
    const el = pages;
    if (!el || layout !== 'strip') return;
    updateScrollButtons();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => updateScrollButtons());
    observer.observe(el);
    return () => observer.disconnect();
  });

  const scrollStripBy = (delta: number) => {
    pages?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const onkeydown = (event: KeyboardEvent, index: number) => {
    const isRtl = viewingDirection === 'right-to-left';
    const forwardKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
    const backKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
    const forward = layout === 'grid' ? [forwardKey, 'ArrowDown'] : [forwardKey];
    const back = layout === 'grid' ? [backKey, 'ArrowUp'] : [backKey];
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
      dir={viewingDirection === 'right-to-left' ? 'rtl' : undefined}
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
  }
</style>
