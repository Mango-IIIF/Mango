<script lang="ts">
  import {
    ArrowLeftRight,
    Columns2,
    House,
    Maximize2,
    Minus,
    Plus,
    RotateCw,
    X,
  } from '@lucide/svelte';
  import ViewerLayout from '../viewer/ViewerLayout.svelte';
  import type { ViewerConfig } from '../../core/types/config';
  import { fetchManifest, manifestsStore } from '../../core/state/manifests';
  import { resolveMedia } from '../../iiif/mediaResolver';
  import { t } from '../../core/i18n';
  import type { WindowNode } from '../../core/types/workspace';
  import type { SyncedViewportSignal } from './GridContainer.svelte';
  import EmptySlotPlaceholder from './EmptySlotPlaceholder.svelte';
  import iiifIcon from './iiif_bw.svg';

  interface Props {
    windowNode: WindowNode;
    windowNumber?: number;
    isActive?: boolean;
    totalWindows?: number;
    syncedViewport?: SyncedViewportSignal | null;
    onfocuswindow?: ((id: string) => void) | undefined;
    onmovewindow?:
      | ((detail: { id: string; direction: 'left' | 'right' | 'up' | 'down' }) => void)
      | undefined;
    onclosewindow?: ((id: string) => void) | undefined;
    onsplitwindow?: ((detail: { id: string; orientation: 'row' | 'column' }) => void) | undefined;
    onmaximizewindow?: ((id: string) => void) | undefined;
    onloadmanifest?: ((detail: { id: string; manifestId: string }) => void) | undefined;
    oncanvaschange?: ((detail: { id: string; canvasIndex: number }) => void) | undefined;
    onopenmanifestmanager?: ((id: string) => void) | undefined;
    onviewportchange?:
      | ((detail: { id: string; zoomRatio: number; nx: number; ny: number }) => void)
      | undefined;
  }

  let {
    windowNode,
    windowNumber = 1,
    isActive = false,
    totalWindows = 1,
    syncedViewport = null,
    onfocuswindow = undefined,
    onmovewindow = undefined,
    onclosewindow = undefined,
    onsplitwindow = undefined,
    onmaximizewindow = undefined,
    onloadmanifest = undefined,
    oncanvaschange = undefined,
    onopenmanifestmanager = undefined,
    onviewportchange = undefined,
  }: Props = $props();

  let viewerRef: ReturnType<typeof ViewerLayout> | null = $state(null);
  let zoomPercent = $state(100);
  let suppressUntil = 0;
  let lastAppliedSyncSeq = -1;
  let lastBroadcast: { zoomRatio: number; nx: number; ny: number } | null = null;
  let osdSyncReadyToken = $state(0);

  const manifestEntry = $derived(
    windowNode.manifestId ? $manifestsStore[windowNode.manifestId] : undefined,
  );
  const windowTitle = $derived(
    manifestEntry?.label ||
      (windowNode.manifestId
        ? windowNode.manifestId
        : $t('workspace.manifestManager.window', { number: windowNumber })),
  );
  const canvasCount = $derived(manifestEntry?.canvases.length ?? 0);
  let pageInput = $state('1');

  $effect(() => {
    pageInput = String(windowNode.canvasIndex + 1);
  });

  const setPageFromInput = () => {
    const requestedPage = Number.parseInt(pageInput, 10);
    const currentPage = windowNode.canvasIndex + 1;
    if (!Number.isFinite(requestedPage)) {
      pageInput = String(currentPage);
      return;
    }

    const page = Math.min(Math.max(requestedPage, 1), Math.max(1, canvasCount));
    pageInput = String(page);
    if (page !== currentPage) {
      oncanvaschange?.({ id: windowNode.id, canvasIndex: page - 1 });
    }
  };

  const isImage = $derived.by(() => {
    const entry = manifestEntry;
    if (!entry?.manifesto) return false;
    const canvas = entry.canvases[windowNode.canvasIndex];
    return (
      resolveMedia(entry.manifesto, canvas?.id, windowNode.canvasIndex).primary?.type === 'image'
    );
  });

  const layoutConfig: ViewerConfig = {
    showThumbnails: false,
    showContents: false,
    showSearch: false,
    showMetadata: false,
    showAnnotations: false,
    showTools: false,
  };

  const handleLoadManifest = async (manifestId: string) => {
    if (!manifestId) return;
    await fetchManifest(manifestId);
    onloadmanifest?.({ id: windowNode.id, manifestId });
  };

  const getOsdViewer = () => {
    const extension = viewerRef?.getRendererExtension?.();
    return extension?.kind === 'image' ? extension.viewer : null;
  };

  // Subscribe to inner viewer zoom readout + rendererReady so we can hook OpenSeadragon directly
  $effect(() => {
    const ref = viewerRef;
    if (!ref || !windowNode.manifestId) return;
    const offZoom = ref.on('zoomChange', (payload) => {
      if (Number.isFinite(payload.zoom) && payload.zoom > 0) {
        zoomPercent = Math.max(10, Math.round(payload.zoom * 100));
      }
    });
    const offReady = ref.on('rendererReady', () => {
      osdSyncReadyToken += 1;
    });
    // Also trigger once in case the renderer was already ready
    osdSyncReadyToken += 1;
    return () => {
      offZoom();
      offReady();
    };
  });

  // Strict single-leader OpenSeadragon animation-frame broadcast (zero echo loop, zero spring fighting)
  $effect(() => {
    void osdSyncReadyToken;
    if (!windowNode.manifestId || !onviewportchange) return;
    const osd = getOsdViewer();
    if (!osd) return;

    const emitCurrentFrame = () => {
      if (!isActive || !onviewportchange) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now < suppressUntil) return;
      const viewport = osd.viewport;
      if (!viewport) return;
      const homeZoom = viewport.getHomeZoom?.();
      const currentZoom = viewport.getZoom?.(false);
      const homeBounds = viewport.getHomeBounds?.();
      const center = viewport.getCenter?.(false);
      if (
        !homeZoom ||
        !(homeZoom > 0) ||
        !Number.isFinite(currentZoom) ||
        !homeBounds ||
        !(homeBounds.width > 0) ||
        !(homeBounds.height > 0) ||
        !center
      ) {
        return;
      }

      const zoomRatio = currentZoom / homeZoom;
      const nx = (center.x - homeBounds.x) / homeBounds.width;
      const ny = (center.y - homeBounds.y) / homeBounds.height;

      if (
        lastBroadcast &&
        Math.abs(zoomRatio - lastBroadcast.zoomRatio) < 0.0004 &&
        Math.abs(nx - lastBroadcast.nx) < 0.0004 &&
        Math.abs(ny - lastBroadcast.ny) < 0.0004
      ) {
        return;
      }
      lastBroadcast = { zoomRatio, nx, ny };
      onviewportchange({ id: windowNode.id, zoomRatio, nx, ny });
    };

    osd.addHandler('animation', emitCurrentFrame);
    osd.addHandler('zoom', emitCurrentFrame);
    osd.addHandler('pan', emitCurrentFrame);
    return () => {
      osd.removeHandler('animation', emitCurrentFrame);
      osd.removeHandler('zoom', emitCurrentFrame);
      osd.removeHandler('pan', emitCurrentFrame);
    };
  });

  // Apply incoming frame-locked viewport signal directly onto OpenSeadragon (immediately = true)
  $effect(() => {
    const signal = syncedViewport;
    if (!signal || signal.sourceId === windowNode.id || signal.seq === lastAppliedSyncSeq) {
      return;
    }
    const osd = getOsdViewer();
    const viewport = osd?.viewport;
    if (!viewport) return;

    const homeZoom = viewport.getHomeZoom?.();
    const homeBounds = viewport.getHomeBounds?.();
    if (!homeZoom || !(homeZoom > 0) || !homeBounds || !(homeBounds.width > 0) || !(homeBounds.height > 0)) {
      return;
    }

    lastAppliedSyncSeq = signal.seq;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    suppressUntil = now + 450;

    const minZoom = viewport.getMinZoom?.() ?? 0.1;
    const maxZoom = viewport.getMaxZoom?.() ?? 40;
    const targetZoom = Math.min(maxZoom, Math.max(minZoom, homeZoom * signal.zoomRatio));
    viewport.zoomTo(targetZoom, undefined, true);

    const targetPoint = viewport.getCenter(true);
    targetPoint.x = homeBounds.x + signal.nx * homeBounds.width;
    targetPoint.y = homeBounds.y + signal.ny * homeBounds.height;
    viewport.panTo(targetPoint, true);
    viewport.applyConstraints?.(true);

    zoomPercent = Math.max(10, Math.round(signal.zoomRatio * 100));
  });

  const handleSwap = (event: MouseEvent) => {
    event.stopPropagation();
    onfocuswindow?.(windowNode.id);
    // Try moving right, then left, then down, then up so swap always has an intuitive neighbor
    onmovewindow?.({
      id: windowNode.id,
      direction: windowNumber % 2 === 1 ? 'right' : 'left',
    });
  };
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
  class="workspace-window"
  class:workspace-window--active={isActive && totalWindows > 1}
  aria-label={$t('workspace.manifestManager.window', { number: windowNumber })}
  onpointerdown={() => {
    lastBroadcast = null;
    onfocuswindow?.(windowNode.id);
  }}
  onwheel={() => {
    if (!isActive) {
      lastBroadcast = null;
      onfocuswindow?.(windowNode.id);
    }
  }}
  onfocusin={() => onfocuswindow?.(windowNode.id)}
>
  <header class="workspace-window__header">
    <div class="workspace-window__identity">
      <span
        class="workspace-window__badge"
        class:workspace-window__badge--active={isActive && totalWindows > 1}
        aria-hidden="true"
      >
        {windowNumber}
      </span>
      <span class="workspace-window__title" title={windowTitle}>{windowTitle}</span>
    </div>

    <div class="workspace-window__actions">
      <button
        class="workspace-window__action workspace-window__action--iiif"
        type="button"
        aria-label={$t('workspace.window.replaceManifest')}
        title={$t('workspace.window.replaceManifest')}
        onclick={(event) => {
          event.stopPropagation();
          onfocuswindow?.(windowNode.id);
          onopenmanifestmanager?.(windowNode.id);
        }}
      >
        <img src={iiifIcon} alt="" />
      </button>

      {#if totalWindows > 1 && onmovewindow}
        <button
          class="workspace-window__action"
          type="button"
          aria-label={$t('workspace.window.swapWindow')}
          title={$t('workspace.window.swapWindow')}
          onclick={handleSwap}
        >
          <ArrowLeftRight aria-hidden="true" />
        </button>
      {/if}

      {#if totalWindows < 4 && onsplitwindow}
        <button
          class="workspace-window__action"
          type="button"
          aria-label={$t('workspace.window.splitWindow')}
          title={$t('workspace.window.splitWindow')}
          onclick={(event) => {
            event.stopPropagation();
            onsplitwindow?.({ id: windowNode.id, orientation: 'column' });
          }}
        >
          <Columns2 aria-hidden="true" />
        </button>
      {/if}

      {#if totalWindows > 1 && onmaximizewindow}
        <button
          class="workspace-window__action"
          type="button"
          aria-label={$t('workspace.window.maximizeWindow')}
          title={$t('workspace.window.maximizeWindow')}
          onclick={(event) => {
            event.stopPropagation();
            onmaximizewindow?.(windowNode.id);
          }}
        >
          <Maximize2 aria-hidden="true" />
        </button>
      {/if}

      {#if totalWindows > 1 && onclosewindow}
        <button
          class="workspace-window__action workspace-window__action--close"
          type="button"
          aria-label={$t('workspace.window.closeWindow')}
          title={$t('workspace.window.closeWindow')}
          onclick={(event) => {
            event.stopPropagation();
            onclosewindow?.(windowNode.id);
          }}
        >
          <X aria-hidden="true" />
        </button>
      {/if}
    </div>
  </header>

  <div class="workspace-window__body">
    {#if windowNode.manifestId}
      <ViewerLayout
        bind:this={viewerRef}
        manifestId={windowNode.manifestId}
        config={layoutConfig}
        canvasIndex={windowNode.canvasIndex}
        oncanvaschange={(detail) =>
          oncanvaschange?.({ id: windowNode.id, canvasIndex: detail.canvasIndex })}
      />
      {#if isImage}
        <div
          class="workspace-window__pagination"
          class:workspace-window__pagination--active={isActive}
          aria-label={$t('workspace.window.canvasNavigation')}
        >
          {#if canvasCount > 1}
            <div class="workspace-window__pill-group">
              <button
                type="button"
                aria-label={$t('workspace.window.previousCanvas')}
                disabled={windowNode.canvasIndex <= 0}
                onclick={(event) => {
                  event.stopPropagation();
                  oncanvaschange?.({ id: windowNode.id, canvasIndex: windowNode.canvasIndex - 1 });
                }}>‹</button
              >
              <label class="workspace-window__page-input">
                <span class="workspace-window__visually-hidden">
                  {$t('workspace.window.pageNumber')}
                </span>
                <input
                  type="number"
                  name={`window-${windowNode.id}-page`}
                  min="1"
                  max={canvasCount}
                  value={pageInput}
                  aria-label={$t('workspace.window.pageNumber')}
                  oninput={(event) => (pageInput = event.currentTarget.value)}
                  onclick={(event) => event.stopPropagation()}
                  onkeydown={(event) => {
                    event.stopPropagation();
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      setPageFromInput();
                      event.currentTarget.select();
                    } else if (event.key === 'Escape') {
                      pageInput = String(windowNode.canvasIndex + 1);
                      event.currentTarget.blur();
                    }
                  }}
                  onblur={setPageFromInput}
                />
                <span class="workspace-window__total" aria-hidden="true">/ {canvasCount}</span>
              </label>
              <button
                type="button"
                aria-label={$t('workspace.window.nextCanvas')}
                disabled={windowNode.canvasIndex >= canvasCount - 1}
                onclick={(event) => {
                  event.stopPropagation();
                  oncanvaschange?.({ id: windowNode.id, canvasIndex: windowNode.canvasIndex + 1 });
                }}>›</button
              >
            </div>
            <span class="workspace-window__pill-sep" aria-hidden="true"></span>
          {/if}

          <div class="workspace-window__pill-group">
            <button
              type="button"
              aria-label={$t('viewer.toolbar.zoomOut')}
              title={$t('viewer.toolbar.zoomOut')}
              onclick={(event) => {
                event.stopPropagation();
                lastBroadcast = null;
                onfocuswindow?.(windowNode.id);
                viewerRef?.zoomOut();
              }}
            >
              <Minus aria-hidden="true" />
            </button>
            <span class="workspace-window__zoom-readout">{zoomPercent}%</span>
            <button
              type="button"
              aria-label={$t('viewer.toolbar.zoomIn')}
              title={$t('viewer.toolbar.zoomIn')}
              onclick={(event) => {
                event.stopPropagation();
                lastBroadcast = null;
                onfocuswindow?.(windowNode.id);
                viewerRef?.zoomIn();
              }}
            >
              <Plus aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={$t('viewer.toolbar.home')}
              title={$t('viewer.toolbar.home')}
              onclick={(event) => {
                event.stopPropagation();
                lastBroadcast = null;
                onfocuswindow?.(windowNode.id);
                viewerRef?.goHome();
              }}
            >
              <House aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={$t('viewer.toolbar.rotateRight')}
              title={$t('viewer.toolbar.rotateRight')}
              onclick={(event) => {
                event.stopPropagation();
                viewerRef?.rotateBy?.(90);
              }}
            >
              <RotateCw aria-hidden="true" />
            </button>
          </div>
        </div>
      {/if}
    {:else}
      <EmptySlotPlaceholder
        onloadmanifest={handleLoadManifest}
        onopenmanifestmanager={() => onopenmanifestmanager?.(windowNode.id)}
        showInput={false}
      />
    {/if}
  </div>
</section>

<style>
  .workspace-window {
    position: relative;
    isolation: isolate;
    border-radius: var(--viewer-control-radius, 6px);
    border: 1px solid var(--viewer-panel-border);
    background: var(--viewer-stage);
    color: var(--viewer-text);
    width: 100%;
    height: 100%;
    min-height: 0;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    overflow: hidden;
    transition: border-color 150ms ease, box-shadow 150ms ease;
  }

  .workspace-window--active {
    border-color: var(--viewer-accent-2, #5cc2eb);
    box-shadow: inset 0 2px 0 0 var(--viewer-accent-2, #5cc2eb);
  }

  .workspace-window__header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    min-height: 34px;
    padding: 4px 8px;
    background: var(--viewer-surface);
    border-bottom: 1px solid var(--viewer-panel-border);
  }

  .workspace-window__identity {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    flex: 1;
  }

  .workspace-window__badge {
    display: inline-grid;
    place-items: center;
    flex: none;
    width: 20px;
    height: 20px;
    border-radius: 4px;
    background: var(--viewer-well-bg);
    color: var(--viewer-muted);
    font-size: 11px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .workspace-window__badge--active {
    background: var(--viewer-accent-2, #5cc2eb);
    color: var(--viewer-dock-active-chip-text, #07131b);
  }

  .workspace-window__title {
    font-size: 12px;
    font-weight: 600;
    color: var(--viewer-text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  .workspace-window__actions {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    flex: none;
  }

  .workspace-window__action {
    display: inline-grid;
    place-items: center;
    width: 26px;
    height: 26px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: var(--viewer-control-radius, 6px);
    background: transparent;
    color: var(--viewer-muted);
    cursor: pointer;
    transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
  }

  .workspace-window__action:hover {
    color: var(--viewer-text);
    border-color: var(--viewer-panel-border);
    background: var(--viewer-card-hover-bg);
  }

  .workspace-window__action--close:hover {
    color: var(--viewer-danger);
  }

  .workspace-window__action :global(svg) {
    width: 14px;
    height: 14px;
    stroke-width: 1.9;
  }

  .workspace-window__action--iiif img {
    display: block;
    width: 15px;
    height: 15px;
    object-fit: contain;
    opacity: 0.85;
    filter: invert(1);
  }

  :global(.viewer:is([data-theme='light'], [data-theme='sepia']))
    .workspace-window__action--iiif img {
    filter: none;
  }

  .workspace-window__pagination {
    position: absolute;
    z-index: 4;
    left: 50%;
    bottom: 10px;
    max-width: calc(100% - 16px);
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 6px;
    border: 1px solid var(--viewer-pill-border, var(--viewer-panel-border));
    border-radius: var(--viewer-control-radius, 6px);
    background: var(--viewer-pill-bg, var(--viewer-surface));
    backdrop-filter: blur(8px);
    color: var(--viewer-text);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    opacity: 0.66;
    transition: opacity 160ms ease;
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.22);
  }

  .workspace-window:hover .workspace-window__pagination,
  .workspace-window__pagination:focus-within,
  .workspace-window__pagination--active {
    opacity: 1;
  }

  .workspace-window__pill-group {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }

  .workspace-window__pill-sep {
    width: 1px;
    height: 16px;
    background: var(--viewer-toolbar-separator, var(--viewer-panel-border));
  }

  .workspace-window__pagination button {
    display: inline-grid;
    place-items: center;
    width: 24px;
    height: 24px;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--viewer-text);
    font-size: 16px;
    line-height: 1;
    cursor: pointer;
    transition: background-color 120ms ease;
  }

  .workspace-window__pagination button:hover:not(:disabled) {
    background: var(--viewer-card-hover-bg);
  }

  .workspace-window__pagination button :global(svg) {
    width: 13px;
    height: 13px;
    stroke-width: 2;
  }

  .workspace-window__pagination button:disabled {
    cursor: default;
    opacity: 0.34;
  }

  .workspace-window__zoom-readout {
    min-width: 34px;
    text-align: center;
    font-size: 11px;
    font-weight: 600;
    color: var(--viewer-text);
  }

  .workspace-window__page-input {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .workspace-window__total {
    color: var(--viewer-muted);
  }

  .workspace-window__page-input input {
    box-sizing: border-box;
    width: 36px;
    height: 24px;
    padding: 0 4px;
    border: 1px solid var(--viewer-panel-border);
    border-radius: 4px;
    background: var(--viewer-well-bg);
    color: inherit;
    font: inherit;
    font-size: 11.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    text-align: center;
    outline: none;
    appearance: textfield;
  }

  .workspace-window__page-input input::-webkit-inner-spin-button,
  .workspace-window__page-input input::-webkit-outer-spin-button {
    margin: 0;
    appearance: none;
  }

  .workspace-window__page-input input:focus-visible {
    border-color: var(--viewer-accent-2);
  }

  .workspace-window__visually-hidden {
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

  .workspace-window__body {
    position: relative;
    display: grid;
    grid-template-rows: minmax(0, 1fr);
    min-height: 0;
    height: 100%;
    overflow: hidden;
  }

  .workspace-window__body :global(.viewer) {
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

  .workspace-window__body :global(.viewer__grid) {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) !important;
    height: 100%;
    max-height: none !important;
    min-height: 0;
    row-gap: 0;
  }

  .workspace-window__body :global(.stage),
  .workspace-window__body :global(.stage__container),
  .workspace-window__body :global(.stage__media) {
    height: 100%;
    min-height: 0;
  }

  .workspace-window__body :global(.stage) {
    overflow: hidden;
  }

  .workspace-window__body :global(.stage__primary) {
    height: 100%;
  }

  .workspace-window__body :global(.stage__viewer-frame) {
    padding: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
  }

  .workspace-window__body :global(.stage__viewer-frame .stage__media) {
    border-radius: 0;
  }

  .workspace-window__body :global(.viewer__top-row),
  .workspace-window__body :global(.viewer__header),
  .workspace-window__body :global(.viewer__control-rail),
  .workspace-window__body :global(.viewer__mobile-overlay),
  .workspace-window__body :global(.stage__toolbar),
  .workspace-window__body :global(.stage__bottom) {
    display: none !important;
  }
</style>
