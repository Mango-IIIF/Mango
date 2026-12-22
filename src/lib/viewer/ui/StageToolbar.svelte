<script lang="ts">
  import { getContext } from 'svelte';
  import {
    Grid2x2,
    House,
    Image,
    Images,
    RotateCcwSquare,
    RotateCwSquare,
  } from '@lucide/svelte';
  import { t } from '../../core/i18n';
  import type { MediaType } from '../../iiif/mediaResolver';
  import type { ViewingDirection } from '../iiif/behaviors';
  import type { ViewportState } from '../../core/state/viewportState.svelte';
  import { VIEWPORT_STATE_CONTEXT_KEY } from '../../core/state/viewportState.svelte';

  interface Props {
    canZoom?: boolean;
    hasSource?: boolean;
    mediaType?: MediaType | null;
    placement?: 'below' | 'above';
    selectedCanvasIndex?: number;
    totalCanvases?: number;
    zoomPercent?: number;
    rotation?: number;
    viewingDirection?: ViewingDirection;
    layoutMode?: 'single' | 'two-page' | 'continuous' | 'gallery';
    onlayoutModeChange?: (mode: 'single' | 'two-page' | 'continuous' | 'gallery') => void;
    onhome?: () => void;
    onzoomIn?: () => void;
    onzoomOut?: () => void;
    onrotate?: (payload: { rotation: number }) => void;
    onprevCanvas?: () => void;
    onnextCanvas?: () => void;
    onsetCanvasIndex?: (payload: { index: number }) => void;
    onsetZoomPercent?: (payload: { percent: number }) => void;
  }

  let {
    canZoom = false,
    hasSource = false,
    mediaType = null,
    placement = 'below',
    selectedCanvasIndex = 0,
    totalCanvases = 0,
    zoomPercent = 100,
    rotation = 0,
    viewingDirection = 'left-to-right',
    layoutMode = 'single',
    onlayoutModeChange = undefined,
    onhome = undefined,
    onzoomIn = undefined,
    onzoomOut = undefined,
    onrotate = undefined,
    onprevCanvas = undefined,
    onnextCanvas = undefined,
    onsetCanvasIndex = undefined,
    onsetZoomPercent = undefined,
  }: Props = $props();
  const viewportState = getContext<ViewportState | undefined>(VIEWPORT_STATE_CONTEXT_KEY);

  /*
   * On a narrow element the row is wider than the element and scrolls sideways.
   * Left-aligned, that puts rotate under the thumb and hides Home off the right
   * edge; centring on load lands on the page and zoom controls instead, with
   * the outer two a short swipe away.
   *
   * Only re-centre when the overflow actually changes — re-running on every
   * render would yank the row back while someone is scrolling it.
   */
  let toolbarElement: HTMLDivElement | null = $state(null);
  let lastOverflow = -1;

  const centreToolbarScroll = () => {
    const element = toolbarElement;
    if (!element) return;
    const overflow = element.scrollWidth - element.clientWidth;
    if (overflow === lastOverflow) return;
    lastOverflow = overflow;
    if (overflow > 0) element.scrollLeft = overflow / 2;
  };

  $effect(() => {
    const element = toolbarElement;
    if (!element) return;
    centreToolbarScroll();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => centreToolbarScroll());
    observer.observe(element);
    return () => observer.disconnect();
  });
  let effectiveSelectedCanvasIndex = $derived(
    viewportState?.selectedCanvasIndex ?? selectedCanvasIndex,
  );

  // Keep canvas navigation available when an image sequence contains an
  // intentionally missing canvas (for example IIIF Cookbook recipe 0283).
  // Image-only controls remain disabled through hasSource/canZoom.
  let isVisible = $derived(mediaType === 'image' || (mediaType === null && totalCanvases > 0));
  let canPrevCanvas = $derived(totalCanvases > 0 && effectiveSelectedCanvasIndex > 0);
  let canNextCanvas = $derived(
    totalCanvases > 0 && effectiveSelectedCanvasIndex < totalCanvases - 1,
  );
  let currentCanvasNumber = $derived(
    totalCanvases > 0
      ? Math.min(Math.max(effectiveSelectedCanvasIndex + 1, 1), totalCanvases)
      : 0,
  );
  const MIN_ZOOM_PERCENT = 10;
  const MAX_ZOOM_PERCENT = 2000;
  let currentZoomPercent = $derived(
    Math.max(
      MIN_ZOOM_PERCENT,
      Number.isFinite(zoomPercent) ? Math.round(zoomPercent) : MIN_ZOOM_PERCENT,
    ),
  );
  let canRotate = $derived(mediaType === 'image' && hasSource);
  let canHome = $derived(mediaType === 'image' && hasSource);
  let isEditingCanvasNumber = $state(false);
  let isEditingZoomPercent = $state(false);
  let canvasNumberInput = $state('');
  let zoomPercentInput = $state('');

  const keepDigits = (value: string): string => value.replace(/\D+/g, '');

  const parseDigits = (value: string): number | null => {
    const digits = keepDigits(value);
    if (!digits) return null;
    const parsed = Number.parseInt(digits, 10);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const resetCanvasNumberInput = () => {
    canvasNumberInput = totalCanvases > 0 ? String(currentCanvasNumber) : '';
  };

  const resetZoomPercentInput = () => {
    zoomPercentInput = String(currentZoomPercent);
  };

  const handleCanvasNumberInput = (event: Event) => {
    const target = event.currentTarget as HTMLInputElement;
    canvasNumberInput = keepDigits(target.value);
  };

  const handleZoomPercentInput = (event: Event) => {
    const target = event.currentTarget as HTMLInputElement;
    zoomPercentInput = keepDigits(target.value);
  };

  const commitCanvasNumberInput = () => {
    isEditingCanvasNumber = false;
    if (totalCanvases <= 0) {
      canvasNumberInput = '';
      return;
    }
    const parsed = parseDigits(canvasNumberInput);
    if (parsed === null) {
      resetCanvasNumberInput();
      return;
    }
    const clamped = Math.min(Math.max(parsed, 1), totalCanvases);
    canvasNumberInput = String(clamped);
    if (clamped !== currentCanvasNumber) {
      onsetCanvasIndex?.({ index: clamped - 1 });
    }
  };

  const commitZoomPercentInput = () => {
    isEditingZoomPercent = false;
    const parsed = parseDigits(zoomPercentInput);
    if (parsed === null) {
      resetZoomPercentInput();
      return;
    }
    const clamped = Math.min(Math.max(parsed, MIN_ZOOM_PERCENT), MAX_ZOOM_PERCENT);
    zoomPercentInput = String(clamped);
    if (clamped !== currentZoomPercent) {
      onsetZoomPercent?.({ percent: clamped });
    }
  };

  const handleCanvasNumberKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      (event.currentTarget as HTMLInputElement).blur();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      isEditingCanvasNumber = false;
      resetCanvasNumberInput();
      (event.currentTarget as HTMLInputElement).blur();
    }
  };

  const handleZoomPercentKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      (event.currentTarget as HTMLInputElement).blur();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      isEditingZoomPercent = false;
      resetZoomPercentInput();
      (event.currentTarget as HTMLInputElement).blur();
    }
  };

  $effect(() => {
    if (!isEditingCanvasNumber) {
      resetCanvasNumberInput();
    }
  });

  $effect(() => {
    if (!isEditingZoomPercent) {
      resetZoomPercentInput();
    }
  });


</script>

{#if isVisible}
  <div
    class:stage__toolbar--above={placement === 'above'}
    class:stage__toolbar--below={placement === 'below'}
    class="stage__toolbar"
    aria-label={$t('viewer.toolbar.label')}
    bind:this={toolbarElement}
  >
    <div class="stage__toolbar-group">
      <button
        class="stage__toolbar-button"
        type="button"
        aria-label={$t('viewer.toolbar.rotateLeft')}
        title={$t('viewer.toolbar.rotateLeft')}
        disabled={!canRotate}
        onclick={() => onrotate?.({ rotation: (rotation + 270) % 360 })}
      >
        <RotateCcwSquare
          class="stage__toolbar-icon"
          aria-hidden="true"
          strokeWidth={1.8}
        />
      </button>
      <button
        class="stage__toolbar-button"
        type="button"
        aria-label={$t('viewer.toolbar.rotateRight')}
        title={$t('viewer.toolbar.rotateRight')}
        disabled={!canRotate}
        onclick={() => onrotate?.({ rotation: (rotation + 90) % 360 })}
      >
        <span
          class="stage__toolbar-rotate-icon"
          style:transform={`rotate(${rotation}deg)`}
        >
          <RotateCwSquare
            class="stage__toolbar-icon"
            aria-hidden="true"
            strokeWidth={1.8}
          />
        </span>
      </button>
    </div>

    <span class="stage__toolbar-separator" aria-hidden="true"></span>

    <div
      class="stage__toolbar-group"
      class:stage__toolbar-group--rtl={viewingDirection === 'right-to-left'}
    >
      <button
        class="stage__toolbar-button"
        type="button"
        aria-label={$t('viewer.stage.nav.prev')}
        disabled={!canPrevCanvas}
        onclick={() => onprevCanvas?.()}
      >
        <svg class="stage__toolbar-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M14.5 5.5L7.5 12l7 6.5"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
      <span class="stage__toolbar-value stage__toolbar-value--canvas">
        <input
          class="stage__toolbar-input stage__toolbar-input--canvas"
          type="text"
          name="canvas-number"
          inputmode="numeric"
          pattern="[0-9]*"
          aria-label={$t('viewer.toolbar.canvasNumber')}
          value={canvasNumberInput}
          style={`width: ${Math.max(2, String(Math.max(totalCanvases, currentCanvasNumber, 1)).length)}ch;`}
          disabled={totalCanvases <= 0}
          onfocus={() => (isEditingCanvasNumber = true)}
          oninput={handleCanvasNumberInput}
          onblur={commitCanvasNumberInput}
          onkeydown={handleCanvasNumberKeydown}
        />
        <span class="stage__toolbar-input-divider" aria-hidden="true">/</span>
        <span class="stage__toolbar-input-suffix">{totalCanvases}</span>
      </span>
      <button
        class="stage__toolbar-button"
        type="button"
        aria-label={$t('viewer.stage.nav.next')}
        disabled={!canNextCanvas}
        onclick={() => onnextCanvas?.()}
      >
        <svg class="stage__toolbar-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M9.5 5.5l7 6.5-7 6.5"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
    </div>

    <span class="stage__toolbar-separator" aria-hidden="true"></span>

    <div class="stage__toolbar-group">
      <button
        class="stage__toolbar-button"
        type="button"
        aria-label={$t('viewer.toolbar.zoomOut')}
        title={$t('viewer.toolbar.zoomOut')}
        disabled={!hasSource || !canZoom}
        onclick={() => onzoomOut?.()}
      >
        <svg class="stage__toolbar-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M6.5 12h11"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
          />
        </svg>
      </button>
      <span class="stage__toolbar-value stage__toolbar-value--zoom">
        <input
          class="stage__toolbar-input stage__toolbar-input--zoom"
          type="text"
          name="zoom-percent"
          inputmode="numeric"
          pattern="[0-9]*"
          aria-label={$t('viewer.toolbar.zoomPercent')}
          value={zoomPercentInput}
          disabled={!hasSource || !canZoom}
          onfocus={() => (isEditingZoomPercent = true)}
          oninput={handleZoomPercentInput}
          onblur={commitZoomPercentInput}
          onkeydown={handleZoomPercentKeydown}
        />
        <span class="stage__toolbar-input-suffix">%</span>
      </span>
      <button
        class="stage__toolbar-button"
        type="button"
        aria-label={$t('viewer.toolbar.zoomIn')}
        title={$t('viewer.toolbar.zoomIn')}
        disabled={!hasSource || !canZoom}
        onclick={() => onzoomIn?.()}
      >
        <svg class="stage__toolbar-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 6.5v11M6.5 12h11"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
          />
        </svg>
      </button>
    </div>

    <span class="stage__toolbar-separator" aria-hidden="true"></span>

    <div class="stage__toolbar-group stage__toolbar-group--single">
      <button
        class="stage__toolbar-button stage__toolbar-button--single"
        type="button"
        aria-label={$t('viewer.toolbar.home')}
        title={$t('viewer.toolbar.home')}
        disabled={!canHome}
        onclick={() => onhome?.()}
      >
        <House
          class="stage__toolbar-icon"
          aria-hidden="true"
          strokeWidth={1.8}
        />
      </button>
    </div>

    {#if onlayoutModeChange && totalCanvases > 1}
      <span class="stage__toolbar-separator" aria-hidden="true"></span>

      <div class="stage__toolbar-group" role="group" aria-label={$t('workspace.pageLayout.group')}>
        <button
          class="stage__toolbar-button"
          class:stage__toolbar-button--active={layoutMode === 'single'}
          type="button"
          aria-label={$t('workspace.pageLayout.singleAria')}
          title={$t('workspace.viewModeSingle')}
          aria-pressed={layoutMode === 'single'}
          onclick={() => onlayoutModeChange?.('single')}
        >
          <Image class="stage__toolbar-icon" aria-hidden="true" strokeWidth={1.8} />
        </button>
        <button
          class="stage__toolbar-button"
          class:stage__toolbar-button--active={layoutMode === 'two-page'}
          type="button"
          aria-label={$t('workspace.pageLayout.sideBySideAria')}
          title={$t('workspace.viewModePaged')}
          aria-pressed={layoutMode === 'two-page'}
          onclick={() => onlayoutModeChange?.('two-page')}
        >
          <Images class="stage__toolbar-icon" aria-hidden="true" strokeWidth={1.8} />
        </button>
        <button
          class="stage__toolbar-button"
          class:stage__toolbar-button--active={layoutMode === 'gallery'}
          type="button"
          aria-label={$t('workspace.pageLayout.galleryAria')}
          title={$t('workspace.viewModeGallery')}
          aria-pressed={layoutMode === 'gallery'}
          onclick={() => onlayoutModeChange?.('gallery')}
        >
          <Grid2x2 class="stage__toolbar-icon" aria-hidden="true" strokeWidth={1.8} />
        </button>
      </div>
    {/if}
  </div>
{/if}

<style>
  .stage__toolbar {
    --stage-toolbar-gap: 5px;
    --stage-toolbar-button-width: 34px;
    --stage-toolbar-button-height: 32px;
    --stage-toolbar-group-height: calc(var(--stage-toolbar-button-height) + 2px);
    --stage-toolbar-value-width: 78px;
    --stage-toolbar-zoom-width: 68px;
    --stage-toolbar-zoom-input-width: 3.6ch;
    --stage-toolbar-value-font-size: 11.5px;
    --stage-toolbar-value-gap: 4px;
    --stage-toolbar-value-padding: 6px;
    --stage-toolbar-icon-size: 16px;
    --stage-toolbar-radius: var(--viewer-control-radius, 6px);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: nowrap;
    row-gap: 5px;
    gap: var(--stage-toolbar-gap);
    width: 100%;
    max-width: 100%;
    box-sizing: border-box;
    margin-inline: auto;
    padding: 3px;
    border-radius: 0;
    border: none;
    background: transparent;
    box-shadow: none;
    margin-top: 0;
    container-type: inline-size;
  }

  .stage__toolbar--below {
    --stage-toolbar-button-width: 34px;
    --stage-toolbar-button-height: 32px;
    --stage-toolbar-group-height: 34px;
    --stage-toolbar-value-width: 78px;
    --stage-toolbar-zoom-width: 68px;
    --stage-toolbar-icon-size: 16px;
    /*
     * Clear of the media, not tucked into it. This was -6px, which pulled the
     * bar up over the stage panel's bottom edge so the buttons straddled its
     * border. Every surface that lays the bar out statically had to override
     * that away, making compact embedded layouts difficult to use.
     */
    margin-top: 4px;
  }

  .stage__toolbar--above {
    margin-bottom: 6px;
  }

  .stage__toolbar-separator {
    width: 1px;
    height: 22px;
    background: var(--viewer-toolbar-separator, rgba(255, 255, 255, 0.14));
  }

  .stage__toolbar-group {
    display: inline-flex;
    align-items: center;
    flex: 0 0 auto;
    max-width: 100%;
    min-width: 0;
    box-sizing: border-box;
    border: 1px solid var(--viewer-toolbar-group-border, rgba(255, 255, 255, 0.1));
    border-radius: var(--stage-toolbar-radius);
    overflow: hidden;
    /* Unfilled by default; embedders can still paint it via the variable. */
    background: var(--viewer-toolbar-group-bg, transparent);
    min-height: var(--stage-toolbar-group-height);
  }

  .stage__toolbar-group--single {
    border-radius: var(--stage-toolbar-radius);
  }

  .stage__toolbar-group--rtl {
    flex-direction: row-reverse;
  }

  .stage__toolbar-group--rtl .stage__toolbar-button svg {
    transform: scaleX(-1);
  }

  .stage__toolbar-button {
    border: 0;
    width: var(--stage-toolbar-button-width);
    min-width: var(--stage-toolbar-button-width);
    height: var(--stage-toolbar-button-height);
    min-height: var(--stage-toolbar-button-height);
    padding: 0;
    flex: 0 0 var(--stage-toolbar-button-width);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--viewer-toolbar-button-bg, rgba(255, 255, 255, 0.03));
    /*
     * Separate from --viewer-text so a theme can fill these controls with a
     * strong colour and still pick a glyph that reads on it. Falls back to the
     * body text colour, which is right whenever the fill is a subtle wash.
     */
    color: var(--viewer-toolbar-button-color, var(--viewer-text));
    cursor: pointer;
    transition: background-color 0.2s ease;
  }

  .stage__toolbar-button:hover:not(:disabled) {
    background: var(--viewer-toolbar-button-hover-bg, rgba(255, 255, 255, 0.08));
  }

  .stage__toolbar-button--active {
    background: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 18%, transparent);
    color: var(--viewer-accent-2, #5cc2eb);
  }

  .stage__toolbar-button:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  .stage__toolbar-button--single {
    width: var(--stage-toolbar-button-width);
    height: var(--stage-toolbar-button-height);
    border: 0;
    border-radius: 0;
    background: var(--viewer-toolbar-button-bg, rgba(255, 255, 255, 0.03));
  }

  .stage__toolbar-value {
    min-width: var(--stage-toolbar-value-width);
    max-width: 100%;
    min-height: var(--stage-toolbar-button-height);
    box-sizing: border-box;
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--stage-toolbar-value-gap);
    padding-inline: var(--stage-toolbar-value-padding);
    font-size: var(--stage-toolbar-value-font-size);
    font-weight: 600;
    letter-spacing: 0.01em;
    color: var(--viewer-toolbar-value-text, rgba(230, 236, 246, 0.96));
    background: var(--viewer-toolbar-value-bg, transparent);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .stage__toolbar-value--zoom {
    width: var(--stage-toolbar-zoom-width);
    min-width: var(--stage-toolbar-zoom-width);
    flex-basis: var(--stage-toolbar-zoom-width);
  }

  .stage__toolbar-input {
    border: none;
    background: transparent;
    color: inherit;
    font: inherit;
    font-weight: inherit;
    line-height: 1;
    padding: 0;
    margin: 0;
    outline: none;
    text-align: right;
    font-variant-numeric: tabular-nums;
    max-width: 7ch;
    min-width: 2ch;
  }

  .stage__toolbar-input--zoom {
    width: var(--stage-toolbar-zoom-input-width);
    min-width: var(--stage-toolbar-zoom-input-width);
    max-width: var(--stage-toolbar-zoom-input-width);
    flex: 0 0 var(--stage-toolbar-zoom-input-width);
  }

  .stage__toolbar-input:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .stage__toolbar-input-divider {
    opacity: 0.7;
  }

  .stage__toolbar-input-suffix {
    opacity: 0.95;
  }

  .stage__toolbar-icon {
    width: var(--stage-toolbar-icon-size);
    height: var(--stage-toolbar-icon-size);
    display: block;
    overflow: visible;
  }

  .stage__toolbar-rotate-icon {
    display: grid;
    width: var(--stage-toolbar-icon-size);
    height: var(--stage-toolbar-icon-size);
    place-items: center;
    transform-origin: center;
    transition: transform 220ms cubic-bezier(0.4, 0, 0.2, 1);
  }

  .stage__toolbar-rotate-icon :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }

  .stage__toolbar-button > :global(svg.stage__toolbar-icon) {
    width: var(--stage-toolbar-icon-size);
    height: var(--stage-toolbar-icon-size);
  }

  @media (prefers-reduced-motion: reduce) {
    .stage__toolbar-rotate-icon {
      transition: none;
    }
  }

  @container (max-width: 500px) {
    .stage__toolbar--below {
      /* Scale the controls down with the container so the row fits without
         horizontal scrolling on narrow/mobile widths. Widths track the
         container (cqw) between sensible min/max bounds; button height stays
         tap-friendly. overflow-x below remains only as a safety net for
         extremely narrow viewports. */
      --stage-toolbar-gap: clamp(2px, 1cqw, 4px);
      /* Height carries the tap target to the 44px guideline, which costs
         nothing here — width is the constrained axis. Widening the buttons too
         pushed the row past the frame on a 375px phone and hid controls behind
         a scroll, so width still tracks the container. */
      --stage-toolbar-button-width: clamp(30px, 9.4cqw, 44px);
      --stage-toolbar-button-height: 44px;
      --stage-toolbar-group-height: calc(var(--stage-toolbar-button-height) + 2px);
      --stage-toolbar-value-width: clamp(44px, 15cqw, 58px);
      --stage-toolbar-zoom-width: clamp(40px, 14cqw, 54px);
      --stage-toolbar-zoom-input-width: 3.6ch;
      --stage-toolbar-value-font-size: clamp(10px, 3.4cqw, 12px);
      --stage-toolbar-value-gap: clamp(2px, .8cqw, 4px);
      --stage-toolbar-value-padding: clamp(3px, 1.2cqw, 6px);
      --stage-toolbar-icon-size: clamp(15px, 5.2cqw, 18px);
      --stage-toolbar-radius: var(--viewer-control-radius, 6px);
      width: 100%;
      max-width: 100%;
      position: relative;
      left: 50%;
      transform: translateX(-50%);
      margin-inline: auto;
      padding: 0;
      /* This row fits at common phone widths. Ultra-narrow embeds switch to
         start alignment below so every control remains reachable by scrolling. */
      justify-content: center;
      overflow-x: auto;
      overflow-y: hidden;
      overscroll-behavior-x: contain;
      scrollbar-width: thin;
      touch-action: pan-x;
      -webkit-overflow-scrolling: touch;
    }

    .stage__toolbar--below .stage__toolbar-separator {
      display: none;
    }

    .stage__toolbar--below .stage__toolbar-group {
      min-height: var(--stage-toolbar-group-height);
      border-radius: var(--stage-toolbar-radius);
    }

    .stage__toolbar--below .stage__toolbar-group--single {
      min-height: var(--stage-toolbar-group-height);
    }

    .stage__toolbar--below .stage__toolbar-button {
      width: var(--stage-toolbar-button-width);
      height: var(--stage-toolbar-button-height);
      min-height: var(--stage-toolbar-button-height);
    }

    .stage__toolbar--below .stage__toolbar-button--single {
      width: var(--stage-toolbar-button-width);
      height: var(--stage-toolbar-button-height);
      min-height: var(--stage-toolbar-button-height);
      border-radius: 0;
    }

    .stage__toolbar--below .stage__toolbar-value {
      min-width: var(--stage-toolbar-value-width);
      min-height: var(--stage-toolbar-button-height);
      font-size: var(--stage-toolbar-value-font-size);
      gap: var(--stage-toolbar-value-gap);
      padding-inline: var(--stage-toolbar-value-padding);
    }

    .stage__toolbar--below .stage__toolbar-value--zoom {
      width: var(--stage-toolbar-zoom-width);
      min-width: var(--stage-toolbar-zoom-width);
      flex-basis: var(--stage-toolbar-zoom-width);
    }

    .stage__toolbar--below .stage__toolbar-icon {
      width: var(--stage-toolbar-icon-size);
      height: var(--stage-toolbar-icon-size);
    }

  }

  @container (max-width: 300px) {
    .stage__toolbar--below {
      justify-content: flex-start;
    }
  }

  /*
   * Narrow and tall (portrait phones under ~380px): the row cannot fit on one
   * line — 53px short at 320px — and a scroll port here caused a visible jump.
   * Tapping the rightmost control (Home) focused a partly off-screen button, so
   * the browser scrolled it into view and the whole bar appeared to slide left.
   * Wrapping keeps every control on screen with nothing to scroll, so the bar
   * never moves under the finger. Short elements keep the single row (they are
   * wide enough for it) because height is the scarce resource there.
   */
  /*
   * Width alone decides this: under ~380px the row physically cannot fit on one
   * line (it is ~53px short at 320px). It was previously also gated on
   * `min-height: 501px`, and real iOS Safari lands just under that once its
   * chrome is subtracted — so on an actual iPhone the row fell back to a scroll
   * port and the zoom controls sat clipped past the right edge. Landscape phones
   * are all wider than 380px, so they never reach this rule anyway.
   */
  /*
   * Narrow elements: the controls do not fit on one line — 53px short at 320px.
   * Rather than wrap them into stacked rows, keep the single line and let it
   * scroll sideways. The row is centred on load (see `centreToolbarScroll`), so
   * the page and zoom controls are what you land on and the outer controls are
   * a short swipe away in either direction.
   */
  @container mango-viewer (max-width: 380px) {
    .stage__toolbar--below {
      flex-wrap: nowrap;
      justify-content: flex-start;
      overflow-x: auto;
      overflow-y: hidden;
      overscroll-behavior-x: contain;
      scrollbar-width: none;
      -webkit-overflow-scrolling: touch;
    }

    .stage__toolbar--below::-webkit-scrollbar {
      display: none;
    }

    /* Flex children in a scroll port must not be squeezed below their size. */
    .stage__toolbar--below .stage__toolbar-group {
      flex: 0 0 auto;
    }
  }

  /*
   * Very short elements: give the height back to the image. The row stays above
   * the 38px comfortable-tap floor and only applies where vertical space is the
   * binding constraint.
   */
  @container mango-viewer (max-height: 360px) {
    .stage__toolbar--below {
      --stage-toolbar-button-height: 32px;
      --stage-toolbar-group-height: 34px;
    }
  }

</style>
