<script lang="ts">
  import { onDestroy } from 'svelte';
  import { ArrowLeftRight, House, Minus, Plus } from '@lucide/svelte';
  import ViewerLayout from '../viewer/ViewerLayout.svelte';
  import EmptySlotPlaceholder from './EmptySlotPlaceholder.svelte';
  import { fetchManifest, manifestsStore } from '../../core/state/manifests';
  import type { ViewerConfig } from '../../core/types/config';
  import type { ViewBox } from '../../core/types/viewer';
  import type { WindowNode } from '../../core/types/workspace';
  import { t } from '../../core/i18n';
  import iiifIcon from './iiif_bw.svg';

  interface Props {
    primaryWindow: WindowNode;
    secondaryWindow: WindowNode;
    activeWindowId?: string | null;
    onfocuswindow?: ((id: string) => void) | undefined;
    onloadmanifest?: ((detail: { id: string; manifestId: string }) => void) | undefined;
    oncanvaschange?: ((detail: { id: string; canvasIndex: number }) => void) | undefined;
    onopenmanifestmanager?: ((id: string) => void) | undefined;
  }

  let {
    primaryWindow,
    secondaryWindow,
    activeWindowId = null,
    onfocuswindow = undefined,
    onloadmanifest = undefined,
    oncanvaschange = undefined,
    onopenmanifestmanager = undefined,
  }: Props = $props();

  let containerEl: HTMLDivElement | null = $state(null);
  let primaryRef: ReturnType<typeof ViewerLayout> | null = $state(null);
  let secondaryRef: ReturnType<typeof ViewerLayout> | null = $state(null);
  let curtainPercent = $state(50);
  let dragging = $state(false);
  let stopDrag: (() => void) | null = null;
  let syncing = false;

  const layoutConfig: ViewerConfig = {
    showThumbnails: false,
    showContents: false,
    showSearch: false,
    showMetadata: false,
    showAnnotations: false,
    showTools: false,
  };

  const primaryEntry = $derived(
    primaryWindow.manifestId ? $manifestsStore[primaryWindow.manifestId] : undefined,
  );
  const secondaryEntry = $derived(
    secondaryWindow.manifestId ? $manifestsStore[secondaryWindow.manifestId] : undefined,
  );
  const primaryTitle = $derived(
    primaryEntry?.label ||
      primaryWindow.manifestId ||
      $t('workspace.manifestManager.window', { number: 1 }),
  );
  const secondaryTitle = $derived(
    secondaryEntry?.label ||
      secondaryWindow.manifestId ||
      $t('workspace.manifestManager.window', { number: 2 }),
  );

  // Keep both overlapping viewers aligned when panning/zooming
  const mirrorViewport = (
    source: ReturnType<typeof ViewerLayout>,
    target: ReturnType<typeof ViewerLayout>,
    viewBox: ViewBox,
  ) => {
    if (syncing) return;
    const srcSize = source.getContentSize();
    const dstSize = target.getContentSize();
    const mapped: ViewBox =
      srcSize && dstSize && srcSize.width > 0 && srcSize.height > 0 && dstSize.width > 0 && dstSize.height > 0
        ? {
            x: (viewBox.x / srcSize.width) * dstSize.width,
            y: (viewBox.y / srcSize.height) * dstSize.height,
            w: (viewBox.w / srcSize.width) * dstSize.width,
            h: (viewBox.h / srcSize.height) * dstSize.height,
          }
        : viewBox;
    syncing = true;
    target.setViewBox(mapped);
    queueMicrotask(() => {
      syncing = false;
    });
  };

  $effect(() => {
    const a = primaryRef;
    const b = secondaryRef;
    if (!a || !b) return;
    const offA = a.on('viewBoxChange', ({ viewBox }) => mirrorViewport(a, b, viewBox));
    const offB = b.on('viewBoxChange', ({ viewBox }) => mirrorViewport(b, a, viewBox));
    return () => {
      offA();
      offB();
    };
  });

  const updateFromClientX = (clientX: number) => {
    if (!containerEl) return;
    const rect = containerEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    curtainPercent = Math.max(5, Math.min(95, pct));
  };

  const beginDrag = (event: PointerEvent) => {
    event.preventDefault();
    event.stopPropagation();
    dragging = true;
    updateFromClientX(event.clientX);

    const onMove = (moveEvent: PointerEvent) => updateFromClientX(moveEvent.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dragging = false;
      stopDrag = null;
    };

    stopDrag?.();
    stopDrag = onUp;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleKeydown = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 5 : 2;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      curtainPercent = Math.max(5, curtainPercent - step);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      curtainPercent = Math.min(95, curtainPercent + step);
    } else if (event.key === 'Home' || event.key === 'Enter') {
      event.preventDefault();
      curtainPercent = 50;
    }
  };

  const handleLoad = async (id: string, manifestId: string) => {
    if (!manifestId) return;
    await fetchManifest(manifestId);
    onloadmanifest?.({ id, manifestId });
  };

  const zoomBoth = (direction: 'in' | 'out' | 'home') => {
    if (direction === 'home') {
      primaryRef?.goHome();
      secondaryRef?.goHome();
    } else if (direction === 'in') {
      primaryRef?.zoomIn();
      secondaryRef?.zoomIn();
    } else {
      primaryRef?.zoomOut();
      secondaryRef?.zoomOut();
    }
  };

  onDestroy(() => stopDrag?.());
</script>

<div class="curtain" bind:this={containerEl}>
  <!-- Base / Right layer (Window 2) -->
  <div class="curtain__layer curtain__layer--secondary">
    {#if secondaryWindow.manifestId}
      <ViewerLayout
        bind:this={secondaryRef}
        manifestId={secondaryWindow.manifestId}
        config={layoutConfig}
        canvasIndex={secondaryWindow.canvasIndex}
        oncanvaschange={(detail) =>
          oncanvaschange?.({ id: secondaryWindow.id, canvasIndex: detail.canvasIndex })}
      />
    {:else}
      <EmptySlotPlaceholder
        onloadmanifest={(url) => handleLoad(secondaryWindow.id, url)}
        onopenmanifestmanager={() => onopenmanifestmanager?.(secondaryWindow.id)}
        showInput={false}
      />
    {/if}
  </div>

  <!-- Clipped / Left layer (Window 1) -->
  <div
    class="curtain__layer curtain__layer--primary"
    style:clip-path={`inset(0 ${100 - curtainPercent}% 0 0)`}
  >
    {#if primaryWindow.manifestId}
      <ViewerLayout
        bind:this={primaryRef}
        manifestId={primaryWindow.manifestId}
        config={layoutConfig}
        canvasIndex={primaryWindow.canvasIndex}
        oncanvaschange={(detail) =>
          oncanvaschange?.({ id: primaryWindow.id, canvasIndex: detail.canvasIndex })}
      />
    {:else}
      <EmptySlotPlaceholder
        onloadmanifest={(url) => handleLoad(primaryWindow.id, url)}
        onopenmanifestmanager={() => onopenmanifestmanager?.(primaryWindow.id)}
        showInput={false}
      />
    {/if}
  </div>

  <!-- Floating Pane Labels -->
  <div class="curtain__badges">
    <div
      class="curtain__badge"
      class:curtain__badge--active={activeWindowId === primaryWindow.id}
    >
      <button
        type="button"
        class="curtain__badge-select"
        onclick={() => onfocuswindow?.(primaryWindow.id)}
      >
        <span class="curtain__badge-num">1</span>
        <span class="curtain__badge-title" title={primaryTitle}>{primaryTitle}</span>
      </button>
      <button
        type="button"
        class="curtain__badge-iiif"
        aria-label={$t('workspace.window.replaceManifest')}
        title={$t('workspace.window.replaceManifest')}
        onclick={() => {
          onfocuswindow?.(primaryWindow.id);
          onopenmanifestmanager?.(primaryWindow.id);
        }}
      >
        <img src={iiifIcon} alt="" />
      </button>
    </div>

    <div
      class="curtain__badge"
      class:curtain__badge--active={activeWindowId === secondaryWindow.id}
    >
      <button
        type="button"
        class="curtain__badge-select"
        onclick={() => onfocuswindow?.(secondaryWindow.id)}
      >
        <span class="curtain__badge-num">2</span>
        <span class="curtain__badge-title" title={secondaryTitle}>{secondaryTitle}</span>
      </button>
      <button
        type="button"
        class="curtain__badge-iiif"
        aria-label={$t('workspace.window.replaceManifest')}
        title={$t('workspace.window.replaceManifest')}
        onclick={() => {
          onfocuswindow?.(secondaryWindow.id);
          onopenmanifestmanager?.(secondaryWindow.id);
        }}
      >
        <img src={iiifIcon} alt="" />
      </button>
    </div>
  </div>

  <!-- Draggable Vertical Wipe Handle -->
  <div
    class="curtain__handle"
    class:curtain__handle--dragging={dragging}
    style:left={`${curtainPercent}%`}
    role="slider"
    tabindex="0"
    aria-label={$t('workspace.compare.curtainHandle')}
    aria-valuemin={5}
    aria-valuemax={95}
    aria-valuenow={Math.round(curtainPercent)}
    title={$t('workspace.window.resetSplit')}
    onpointerdown={beginDrag}
    ondblclick={() => (curtainPercent = 50)}
    onkeydown={handleKeydown}
  >
    <span class="curtain__knob" aria-hidden="true">
      <ArrowLeftRight />
    </span>
  </div>

  <!-- Compact Shared Zoom Pill -->
  <div class="curtain__controls">
    <button
      type="button"
      aria-label={$t('viewer.toolbar.zoomOut')}
      title={$t('viewer.toolbar.zoomOut')}
      onclick={() => zoomBoth('out')}
    >
      <Minus aria-hidden="true" />
    </button>
    <button
      type="button"
      aria-label={$t('viewer.toolbar.home')}
      title={$t('viewer.toolbar.home')}
      onclick={() => zoomBoth('home')}
    >
      <House aria-hidden="true" />
    </button>
    <button
      type="button"
      aria-label={$t('viewer.toolbar.zoomIn')}
      title={$t('viewer.toolbar.zoomIn')}
      onclick={() => zoomBoth('in')}
    >
      <Plus aria-hidden="true" />
    </button>
  </div>
</div>

<style>
  .curtain {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    border-radius: var(--viewer-control-radius, 6px);
    border: 1px solid var(--viewer-panel-border);
    background: var(--viewer-stage);
    user-select: none;
  }

  .curtain__layer {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .curtain__layer--primary {
    z-index: 2;
  }

  .curtain__layer :global(.viewer) {
    border-radius: 0;
    min-height: 0 !important;
    height: 100%;
    max-height: none !important;
    grid-template-rows: minmax(0, 1fr);
    gap: 0;
    padding: 0;
    border: 0;
    box-shadow: none;
  }

  .curtain__layer :global(.viewer__grid) {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) !important;
    height: 100%;
    max-height: none !important;
    min-height: 0;
    row-gap: 0;
  }

  .curtain__layer :global(.stage),
  .curtain__layer :global(.stage__container),
  .curtain__layer :global(.stage__media),
  .curtain__layer :global(.stage__primary) {
    height: 100%;
    min-height: 0;
  }

  .curtain__layer :global(.stage__viewer-frame) {
    padding: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
  }

  .curtain__layer :global(.viewer__top-row),
  .curtain__layer :global(.viewer__header),
  .curtain__layer :global(.viewer__control-rail),
  .curtain__layer :global(.viewer__mobile-overlay),
  .curtain__layer :global(.stage__toolbar),
  .curtain__layer :global(.stage__bottom) {
    display: none !important;
  }

  .curtain__badges {
    position: absolute;
    top: 10px;
    left: 10px;
    right: 10px;
    z-index: 6;
    display: flex;
    justify-content: space-between;
    gap: 10px;
    pointer-events: none;
  }

  .curtain__badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: min(260px, 44%);
    padding: 3px 4px 3px 6px;
    border-radius: var(--viewer-control-radius, 6px);
    border: 1px solid var(--viewer-pill-border, var(--viewer-panel-border));
    background: var(--viewer-pill-bg, var(--viewer-surface));
    backdrop-filter: blur(8px);
    pointer-events: auto;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.22);
  }

  .curtain__badge--active {
    border-color: var(--viewer-accent-2, #5cc2eb);
  }

  .curtain__badge-select {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--viewer-text);
    font: inherit;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
  }

  .curtain__badge-num {
    display: inline-grid;
    place-items: center;
    flex: none;
    width: 18px;
    height: 18px;
    border-radius: 4px;
    background: var(--viewer-accent-2, #5cc2eb);
    color: var(--viewer-dock-active-chip-text, #07131b);
    font-size: 10.5px;
    font-weight: 700;
  }

  .curtain__badge-title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .curtain__badge-iiif {
    display: inline-grid;
    place-items: center;
    flex: none;
    width: 24px;
    height: 24px;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: transparent;
    cursor: pointer;
  }

  .curtain__badge-iiif:hover {
    background: var(--viewer-card-hover-bg);
  }

  .curtain__badge-iiif img {
    width: 14px;
    height: 14px;
    filter: invert(1);
  }

  :global(.viewer:is([data-theme='light'], [data-theme='sepia'])) .curtain__badge-iiif img {
    filter: none;
  }

  .curtain__handle {
    position: absolute;
    top: 0;
    bottom: 0;
    z-index: 8;
    width: 16px;
    transform: translateX(-50%);
    cursor: ew-resize;
    touch-action: none;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .curtain__handle::before {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 2px;
    transform: translateX(-50%);
    background: var(--viewer-accent-2, #5cc2eb);
    box-shadow: 0 0 8px rgba(0, 0, 0, 0.45);
  }

  .curtain__knob {
    position: relative;
    z-index: 1;
    display: inline-grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 999px;
    background: var(--viewer-accent-2, #5cc2eb);
    color: var(--viewer-dock-active-chip-text, #07131b);
    box-shadow: 0 3px 12px rgba(0, 0, 0, 0.4);
    transition: transform 120ms ease;
  }

  .curtain__handle:hover .curtain__knob,
  .curtain__handle--dragging .curtain__knob {
    transform: scale(1.1);
  }

  .curtain__knob :global(svg) {
    width: 15px;
    height: 15px;
    stroke-width: 2.2;
  }

  .curtain__controls {
    position: absolute;
    bottom: 12px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 6;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 4px 6px;
    border-radius: var(--viewer-control-radius, 6px);
    border: 1px solid var(--viewer-pill-border, var(--viewer-panel-border));
    background: var(--viewer-pill-bg, var(--viewer-surface));
    backdrop-filter: blur(8px);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.24);
  }

  .curtain__controls button {
    display: inline-grid;
    place-items: center;
    width: 26px;
    height: 26px;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--viewer-text);
    cursor: pointer;
  }

  .curtain__controls button:hover {
    background: var(--viewer-card-hover-bg);
  }

  .curtain__controls button :global(svg) {
    width: 14px;
    height: 14px;
    stroke-width: 2;
  }
</style>
