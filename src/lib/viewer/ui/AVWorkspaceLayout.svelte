<script lang="ts">
  import '@mango-iiif/av/chapters';
  import '@mango-iiif/av/transcript';
  import type {
    MangoAVChaptersElement,
    MangoAVTranscriptElement,
  } from '@mango-iiif/av';
  import type { CollectionSelection } from '@mango-iiif/collection-navigator';
  import {
    ChevronLeft,
    ChevronRight,
    Expand,
    Info,
    ListOrdered,
    ListTree,
    MessageSquare,
    MessageSquareText,
    Search,
    Shrink,
  } from '@lucide/svelte';
  import type { Component, Snippet } from 'svelte';
  import { readable } from 'svelte/store';
  import { t } from '../../core/i18n';
  import type { ViewerAVLayout } from '../../core/types/config';
  import {
    attachCompactChaptersStyles,
    attachCompactTranscriptStyles,
  } from '../av/chaptersStyles';
  import { getViewerContext } from '../context';
  import type { ThumbnailNavItem, ThumbnailNavRange } from '../iiif/structures';
  import AnnotationsPanel from './AnnotationsPanel.svelte';
  import CollectionPanel from './CollectionPanel.svelte';
  import SearchPanel from './SearchPanel.svelte';
  import ThumbnailNav from './ThumbnailNav.svelte';

  type AVPanelId =
    | 'transcript'
    | 'chapters'
    | 'annotations'
    | 'search'
    | 'metadata'
    | 'collection';

  interface Props {
    layout?: Exclude<ViewerAVLayout, 'sidebar'>;
    autoHeight?: boolean;
    maxPanelHeight?: string | number;
    showFullscreen?: boolean;
    isFullscreen?: boolean;
    stage?: Snippet;
    oncanvasSelect?: (payload: { index: number }) => void;
    oncollectionSelect?: (selection: CollectionSelection) => void;
    onfullscreentoggle?: () => void;
  }

  let {
    layout = 'split',
    autoHeight = false,
    maxPanelHeight = undefined,
    showFullscreen = false,
    isFullscreen = false,
    stage = undefined,
    oncanvasSelect = undefined,
    oncollectionSelect = undefined,
    onfullscreentoggle = undefined,
  }: Props = $props();

  const viewer = getViewerContext();
  const { config, manifestId, selectedCanvasIndex } = viewer.state;
  const mediaTime = viewer.state.mediaTime ?? readable(0);
  const {
    av,
    canvases,
    mediaType,
    overlayAnnotations,
    avChaptersAvailable,
    avTranscriptAvailable,
    allowAnnotations,
    allowMetadata,
    allowSearch,
    allowCollection,
    manifestTitle,
    manifestDescription,
    manifestAttribution,
    manifestLicence,
    manifestMetadata,
    manifestProviders,
    manifestGeoLocation,
  } = viewer.derived;
  const manifestHomepages = viewer.derived.manifestHomepages ?? readable([]);
  const manifestSeeAlso = viewer.derived.manifestSeeAlso ?? readable([]);
  const manifestRenderings = viewer.derived.manifestRenderings ?? readable([]);
  const thumbnailNavRange =
    viewer.derived.thumbnailNavRange ?? readable<ThumbnailNavRange | null>(null);
  const thumbnailNavAvailable = viewer.derived.thumbnailNavAvailable ?? readable(false);
  const panelAnnotations = viewer.derived.displayAnnotations ?? overlayAnnotations;
  const avController = av.controller;

  let chaptersElement: MangoAVChaptersElement | null = $state(null);
  let transcriptElement: MangoAVTranscriptElement | null = $state(null);
  let MetadataPanel = $state<Component<{
    redesigned?: boolean;
    embedded?: boolean;
    onclose?: () => void;
  }> | null>(null);
  let metadataPanelLoad: Promise<void> | null = null;

  const loadMetadataPanel = (): Promise<void> => {
    if (MetadataPanel) return Promise.resolve();
    if (!metadataPanelLoad) {
      metadataPanelLoad = import('./MetadataPanel.svelte').then((module) => {
        MetadataPanel = module.default;
      });
    }
    return metadataPanelLoad;
  };

  const panelOverrides = $derived($config?.av?.panels);
  const showAudioArtwork = $derived($config?.av?.showAudioArtwork !== false);
  const isCompactAudio = $derived($mediaType === 'audio' && !showAudioArtwork);
  const maxPanelHeightCss = $derived.by(() => {
    if (typeof maxPanelHeight === 'number' && Number.isFinite(maxPanelHeight) && maxPanelHeight > 0) {
      return `${maxPanelHeight}px`;
    }
    if (typeof maxPanelHeight === 'string' && maxPanelHeight.trim()) {
      return maxPanelHeight.trim();
    }
    return '480px';
  });

  const hasMetadataContent = $derived(
    Boolean(
      $manifestTitle ||
        $manifestDescription ||
        $manifestProviders.length > 0 ||
        $manifestHomepages.length > 0 ||
        $manifestSeeAlso.length > 0 ||
        $manifestRenderings.length > 0 ||
        $manifestAttribution.value ||
        $manifestLicence ||
        $manifestMetadata.length > 0 ||
        $manifestGeoLocation,
    ),
  );

  const availableTabs = $derived.by((): AVPanelId[] => {
    const result: AVPanelId[] = [];
    if ($avTranscriptAvailable && panelOverrides?.transcript !== false) {
      result.push('transcript');
    }
    if (($avChaptersAvailable || $thumbnailNavAvailable) && panelOverrides?.chapters !== false) {
      result.push('chapters');
    }
    if (
      $allowAnnotations &&
      $panelAnnotations.length > 0 &&
      panelOverrides?.annotations !== false
    ) {
      result.push('annotations');
    }
    if ($allowSearch && panelOverrides?.search === true) {
      result.push('search');
    }
    if ($allowMetadata && hasMetadataContent && panelOverrides?.metadata !== false) {
      result.push('metadata');
    }
    if ($allowCollection && panelOverrides?.collection !== false) {
      result.push('collection');
    }
    return result;
  });

  /**
   * All tabs start closed by default (`null`) unless the host explicitly
   * requests an initial `av.activePanel`. Clicking a tab opens it and closes
   * any other open tab; clicking the open tab collapses it again.
   */
  let activeTab = $state<AVPanelId | null>(null);
  let userToggledTab = $state(false);
  let tabButtons: Array<HTMLButtonElement | null> = $state([]);

  const preferredTab = $derived.by((): AVPanelId | undefined => {
    const requested = $config?.av?.activePanel;
    if (
      requested === 'transcript' ||
      requested === 'chapters' ||
      requested === 'annotations' ||
      requested === 'metadata'
    ) {
      return requested;
    }
    return undefined;
  });

  let lastManifestId: string | undefined;
  $effect(() => {
    const current = $manifestId;
    if (lastManifestId === undefined) {
      lastManifestId = current;
      return;
    }
    if (current !== lastManifestId) {
      lastManifestId = current;
      userToggledTab = false;
      activeTab = null;
    }
  });

  $effect(() => {
    const tabs = availableTabs;
    if (tabs.length === 0) {
      activeTab = null;
      return;
    }
    if (!userToggledTab && preferredTab && tabs.includes(preferredTab)) {
      activeTab = preferredTab;
      return;
    }
    if (activeTab !== null && !tabs.includes(activeTab)) {
      activeTab = null;
    }
  });

  $effect(() => {
    if (activeTab === 'metadata') {
      void loadMetadataPanel();
    }
  });

  $effect(() => {
    if (chaptersElement) {
      chaptersElement.controller = avController;
      return attachCompactChaptersStyles(chaptersElement);
    }
  });

  $effect(() => {
    if (transcriptElement) {
      transcriptElement.controller = avController;
      return attachCompactTranscriptStyles(transcriptElement);
    }
  });

  const tabLabel = (id: AVPanelId): string => {
    switch (id) {
      case 'transcript':
        return $t('viewer.panels.contents.transcriptTab');
      case 'chapters':
        return $t('viewer.panels.contents.tocTab');
      case 'annotations':
        return $t('viewer.panels.annotations.title');
      case 'search':
        return $t('viewer.panels.search.title');
      case 'metadata':
        return $t('viewer.panels.metadata.title');
      case 'collection':
        return $t('viewer.panels.collection.title');
    }
  };

  const toggleTab = (id: AVPanelId) => {
    userToggledTab = true;
    activeTab = activeTab === id ? null : id;
  };

  const openTab = (id: AVPanelId) => {
    userToggledTab = true;
    activeTab = id;
  };

  const handleTabKeydown = (event: KeyboardEvent, index: number) => {
    const tabs = availableTabs;
    if (event.key === 'Escape' && activeTab !== null) {
      event.preventDefault();
      userToggledTab = true;
      activeTab = null;
      return;
    }
    if (tabs.length < 2) return;
    let nextIndex = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex < 0) return;
    event.preventDefault();
    if (activeTab !== null) {
      openTab(tabs[nextIndex]);
    }
    tabButtons[nextIndex]?.focus();
  };

  const TEXT_FIELD =
    'input:not([type=button], [type=checkbox], [type=radio], [type=range]), textarea, select, [contenteditable]';

  const guardHotkeys = (event: KeyboardEvent) => {
    if (event.key === 'Escape' || event.key === 'Tab') return;
    const target = event.composedPath()[0];
    if (target instanceof Element && target.matches(TEXT_FIELD)) {
      event.stopPropagation();
    }
  };

  const selectCanvas = (index: number) => {
    if (index < 0 || index >= $canvases.length) return;
    oncanvasSelect?.({ index });
  };

  const handleThumbnailNavSelect = (item: ThumbnailNavItem) => {
    if (item.canvasIndex !== $selectedCanvasIndex) {
      selectCanvas(item.canvasIndex);
    }
    if (item.time) {
      avController.seekTo(item.time.start);
    }
  };
</script>

<div
  class="av-workspace"
  class:av-workspace--split={layout === 'split'}
  class:av-workspace--stacked={layout === 'stacked'}
  class:av-workspace--audio={$mediaType === 'audio'}
  class:av-workspace--audio-compact={isCompactAudio}
  class:av-workspace--auto-height={autoHeight}
  class:av-workspace--collapsed={activeTab === null && availableTabs.length > 0}
  class:av-workspace--no-panel={availableTabs.length === 0}
  style:--mango-av-max-panel-height={autoHeight ? maxPanelHeightCss : undefined}
>
  <main class="av-workspace__stage" aria-label={$t('viewer.stage.label')}>
    {#if showFullscreen && availableTabs.length === 0}
      <button
        type="button"
        class="av-workspace__fullscreen-btn av-workspace__fullscreen-btn--floating"
        aria-label={isFullscreen
          ? $t('viewer.stage.controls.closeFullscreen')
          : $t('viewer.stage.controls.enterFullscreen')}
        title={isFullscreen
          ? $t('viewer.stage.controls.closeFullscreen')
          : $t('viewer.stage.controls.enterFullscreen')}
        onclick={() => onfullscreentoggle?.()}
      >
        {#if isFullscreen}
          <Shrink aria-hidden="true" />
        {:else}
          <Expand aria-hidden="true" />
        {/if}
      </button>
    {/if}
    <div class="av-workspace__player">
      {@render stage?.()}
    </div>
    {#if $thumbnailNavAvailable && $thumbnailNavRange}
      <ThumbnailNav
        items={$thumbnailNavRange.items}
        label={$thumbnailNavRange.label}
        layout="strip"
        selectedCanvasIndex={$selectedCanvasIndex}
        mediaTime={$mediaTime}
        isAV={true}
        onselect={handleThumbnailNavSelect}
      />
    {/if}
    {#if $canvases.length > 1}
      <nav class="av-workspace__canvases" aria-label={$t('viewer.stage.nav.label')}>
        <button
          type="button"
          class="av-workspace__nav-btn"
          disabled={$selectedCanvasIndex <= 0}
          aria-label={$t('viewer.stage.nav.prev')}
          title={$t('viewer.stage.nav.prev')}
          onclick={() => selectCanvas($selectedCanvasIndex - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <select
          class="av-workspace__canvas-select"
          aria-label={$t('viewer.toolbar.canvasNumber')}
          value={$selectedCanvasIndex}
          onchange={(event) =>
            selectCanvas(Number((event.currentTarget as HTMLSelectElement).value))}
        >
          {#each $canvases as canvas (canvas.id)}
            <option value={canvas.index}>
              {canvas.label || $t('viewer.gallery.canvasAlt', { index: canvas.index + 1 })}
            </option>
          {/each}
        </select>
        <button
          type="button"
          class="av-workspace__nav-btn"
          disabled={$selectedCanvasIndex >= $canvases.length - 1}
          aria-label={$t('viewer.stage.nav.next')}
          title={$t('viewer.stage.nav.next')}
          onclick={() => selectCanvas($selectedCanvasIndex + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </nav>
    {/if}
  </main>

  {#if availableTabs.length > 0}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <aside
      class="av-workspace__side"
      class:av-workspace__side--collapsed={activeTab === null}
      aria-label={$t('viewer.panels.contents.label')}
      onkeydown={guardHotkeys}
    >
      <div class="av-workspace__bar">
        <div
          class="av-workspace__tabs"
          role="tablist"
          aria-orientation={layout === 'split' && activeTab === null && !isCompactAudio
            ? 'vertical'
            : 'horizontal'}
          aria-label={$t('viewer.panels.contents.tabs')}
        >
          {#each availableTabs as tabId, index (tabId)}
            {@const isSelected = activeTab === tabId}
            <button
              bind:this={tabButtons[index]}
              id="av-tab-{tabId}"
              type="button"
              role="tab"
              class="av-workspace__tab"
              class:av-workspace__tab--active={isSelected}
              aria-selected={isSelected}
              aria-expanded={isSelected}
              aria-controls={isSelected ? `av-tabpanel-${tabId}` : undefined}
              tabindex={isSelected || (activeTab === null && index === 0) ? 0 : -1}
              onclick={() => toggleTab(tabId)}
              onkeydown={(event) => handleTabKeydown(event, index)}
            >
              <span class="av-workspace__tab-icon" aria-hidden="true">
                {#if tabId === 'transcript'}
                  <MessageSquareText />
                {:else if tabId === 'chapters'}
                  <ListOrdered />
                {:else if tabId === 'annotations'}
                  <MessageSquare />
                {:else if tabId === 'search'}
                  <Search />
                {:else if tabId === 'metadata'}
                  <Info />
                {:else if tabId === 'collection'}
                  <ListTree />
                {/if}
              </span>
              <span class="av-workspace__tab-label">{tabLabel(tabId)}</span>
              {#if tabId === 'annotations' && $panelAnnotations.length > 0}
                <span class="av-workspace__count">{$panelAnnotations.length}</span>
              {/if}
            </button>
          {/each}
        </div>
        {#if showFullscreen}
          <button
            type="button"
            class="av-workspace__fullscreen-btn"
            aria-label={isFullscreen
              ? $t('viewer.stage.controls.closeFullscreen')
              : $t('viewer.stage.controls.enterFullscreen')}
            title={isFullscreen
              ? $t('viewer.stage.controls.closeFullscreen')
              : $t('viewer.stage.controls.enterFullscreen')}
            onclick={() => onfullscreentoggle?.()}
          >
            {#if isFullscreen}
              <Shrink aria-hidden="true" />
            {:else}
              <Expand aria-hidden="true" />
            {/if}
            <span>
              {isFullscreen
                ? $t('viewer.stage.controls.closeFullscreen')
                : $t('viewer.stage.controls.fullscreen')}
            </span>
          </button>
        {/if}
      </div>

      {#if activeTab !== null}
        <div
          id="av-tabpanel-{activeTab}"
          class="av-workspace__body"
          role="tabpanel"
          aria-labelledby="av-tab-{activeTab}"
        >
          {#if activeTab === 'transcript'}
            <mango-av-transcript bind:this={transcriptElement}>
              <span slot="heading" hidden></span>
            </mango-av-transcript>
          {:else if activeTab === 'chapters'}
            {#if $thumbnailNavAvailable && $thumbnailNavRange}
              <ThumbnailNav
                items={$thumbnailNavRange.items}
                label={$thumbnailNavRange.label}
                layout="grid"
                selectedCanvasIndex={$selectedCanvasIndex}
                mediaTime={$mediaTime}
                isAV={true}
                onselect={handleThumbnailNavSelect}
              />
            {/if}
            {#if $avChaptersAvailable}
              <mango-av-chapters bind:this={chaptersElement}>
                <span slot="heading" hidden></span>
              </mango-av-chapters>
            {/if}
          {:else if activeTab === 'annotations'}
            <AnnotationsPanel redesigned embedded />
          {:else if activeTab === 'search'}
            <SearchPanel redesigned embedded />
          {:else if activeTab === 'metadata'}
            {#if MetadataPanel}
              <MetadataPanel redesigned embedded />
            {/if}
          {:else if activeTab === 'collection'}
            <CollectionPanel embedded onselect={oncollectionSelect} />
          {/if}
        </div>
      {/if}
    </aside>
  {/if}
</div>

<style>
  .av-workspace {
    display: grid;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    border-top: 1px solid var(--viewer-panel-border);
  }

  /* Split: two-column side-by-side workspace (player left, panel/rail right). */
  .av-workspace--split {
    grid-template-columns: minmax(0, 1fr) minmax(300px, 420px);
    grid-template-rows: minmax(0, 1fr);
    grid-template-areas: 'stage side';
  }

  /* Split when all tabs are closed: slim right-hand tab rail beside the player. */
  .av-workspace--split.av-workspace--collapsed:not(.av-workspace--audio-compact) {
    grid-template-columns: minmax(0, 1fr) 168px;
    grid-template-rows: minmax(0, 1fr);
    grid-template-areas: 'stage side';
  }

  /* Stacked (and compact audio): single column with player on top, tabs underneath. */
  .av-workspace--stacked,
  .av-workspace--split.av-workspace--audio-compact {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-areas:
      'stage'
      'side';
    overflow: hidden;
  }

  .av-workspace--stacked.av-workspace--collapsed,
  .av-workspace--split.av-workspace--audio-compact.av-workspace--collapsed {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) auto;
    grid-template-areas:
      'stage'
      'side';
    overflow: hidden;
  }

  .av-workspace--stacked.av-workspace--audio.av-workspace--collapsed,
  .av-workspace--split.av-workspace--audio-compact.av-workspace--collapsed {
    grid-template-rows: auto auto;
    align-content: start;
    background: var(--viewer-panel);
  }

  .av-workspace--no-panel,
  .av-workspace--split.av-workspace--no-panel,
  .av-workspace--stacked.av-workspace--no-panel {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    grid-template-areas: 'stage';
    overflow: hidden;
  }

  .av-workspace__stage {
    position: relative;
    grid-area: stage;
    display: grid;
    grid-template-rows: minmax(0, 1fr);
    grid-auto-rows: auto;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    background: var(--viewer-stage);
  }

  .av-workspace:not(.av-workspace--audio) .av-workspace__stage {
    background: #000;
  }

  .av-workspace--audio .av-workspace__stage {
    grid-template-rows: auto auto;
    align-content: start;
    overflow: visible;
    background: var(--viewer-panel);
  }

  .av-workspace__player {
    position: relative;
    min-width: 0;
    min-height: 0;
    height: 100%;
    overflow: hidden;
  }

  .av-workspace--stacked:not(.av-workspace--collapsed):not(.av-workspace--no-panel):not(
      .av-workspace--audio
    )
    .av-workspace__player {
    height: clamp(220px, min(calc(100cqw * 9 / 16), 54cqh), 520px);
    width: 100%;
  }

  /* Auto-height mode (audio): shrink-wrap to content and cap open panel with internal scrolling. */
  .av-workspace--auto-height,
  .av-workspace--split.av-workspace--auto-height,
  .av-workspace--stacked.av-workspace--auto-height,
  .av-workspace--collapsed.av-workspace--auto-height {
    height: auto;
    overflow: visible;
  }

  .av-workspace--auto-height .av-workspace__body {
    max-height: var(--mango-av-max-panel-height, 480px);
    overflow-y: auto;
  }

  .av-workspace--auto-height.av-workspace--split:not(.av-workspace--collapsed) {
    align-items: start;
  }

  .av-workspace--stacked.av-workspace--collapsed:not(.av-workspace--audio)
    .av-workspace__player,
  .av-workspace--no-panel:not(.av-workspace--audio) .av-workspace__player {
    height: 100%;
    width: 100%;
  }

  .av-workspace--audio .av-workspace__player,
  .av-workspace--stacked.av-workspace--audio .av-workspace__player {
    height: auto;
    min-height: 0;
    overflow: visible;
  }

  .av-workspace__player :global(.stage__container),
  .av-workspace__player :global(.stage__media) {
    min-width: 0;
    min-height: 0;
    height: 100%;
  }

  .av-workspace__player :global(.stage__media) {
    border: 0;
    border-radius: 0;
  }

  /* Audio player sizes intrinsically to its cover + bar (or slim bar alone when compact). */
  .av-workspace--audio .av-workspace__player :global(.stage__container) {
    container-type: inline-size;
    height: auto;
  }

  .av-workspace--audio .av-workspace__player :global(.stage__media) {
    height: auto;
    overflow: visible;
    background: transparent;
  }

  .av-workspace__canvases {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    border-top: 1px solid var(--viewer-panel-border);
    background: var(--viewer-panel);
  }

  .av-workspace__nav-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    flex: 0 0 auto;
    border: 1px solid var(--viewer-panel-border);
    border-radius: var(--viewer-control-radius, 6px);
    background: var(--viewer-toolbar-button-bg);
    color: var(--viewer-text);
    cursor: pointer;
  }

  .av-workspace__nav-btn:hover:not(:disabled) {
    background: var(--viewer-toolbar-button-hover-bg);
  }

  .av-workspace__nav-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .av-workspace__nav-btn :global(svg) {
    width: 16px;
    height: 16px;
  }

  .av-workspace__canvas-select {
    flex: 1 1 auto;
    min-width: 0;
    height: 32px;
    padding: 0 10px;
    border: 1px solid var(--viewer-panel-border);
    border-radius: var(--viewer-control-radius, 6px);
    background: var(--viewer-well-bg);
    color: var(--viewer-text);
    font: inherit;
    font-size: 13px;
  }

  .av-workspace__side {
    grid-area: side;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    min-width: 0;
    min-height: 0;
    border-left: 1px solid var(--viewer-panel-border);
    background: var(--viewer-panel);
    color: var(--viewer-text);
  }

  .av-workspace__side--collapsed {
    grid-template-rows: auto;
    align-content: start;
  }

  .av-workspace--stacked .av-workspace__side,
  .av-workspace--split.av-workspace--audio-compact .av-workspace__side {
    border-left: 0;
    border-top: 1px solid var(--viewer-panel-border);
  }

  .av-workspace__bar {
    display: flex;
    align-items: stretch;
    gap: 6px;
    min-width: 0;
    padding: 6px 12px 0;
    border-bottom: 1px solid var(--viewer-panel-border);
    background: var(--viewer-panel);
  }

  .av-workspace__tabs {
    display: flex;
    align-items: stretch;
    flex: 1 1 auto;
    min-width: 0;
    gap: 2px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .av-workspace__fullscreen-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    flex: 0 0 auto;
    align-self: center;
    margin-left: auto;
    height: 30px;
    padding: 0 8px;
    border: 0;
    border-radius: var(--viewer-control-radius, 6px);
    background: transparent;
    color: var(--viewer-muted);
    font: inherit;
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
    transition: color 140ms ease, background-color 140ms ease;
  }

  .av-workspace__fullscreen-btn:hover {
    color: var(--viewer-text);
    background: var(--viewer-well-bg);
  }

  .av-workspace__fullscreen-btn :global(svg) {
    width: 15px;
    height: 15px;
    flex: 0 0 auto;
  }

  .av-workspace__fullscreen-btn--floating {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 10;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 1px solid var(--viewer-panel-border);
    background: var(--viewer-panel);
    color: var(--viewer-text);
  }

  .av-workspace--stacked .av-workspace__side--collapsed .av-workspace__bar,
  .av-workspace--split.av-workspace--audio-compact
    .av-workspace__side--collapsed
    .av-workspace__bar {
    padding: 4px 12px;
    border-bottom: 0;
  }

  /* Split collapsed rail: stack tab buttons cleanly down the right side. */
  .av-workspace--split.av-workspace--collapsed:not(.av-workspace--audio-compact)
    .av-workspace__bar {
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
    padding: 10px;
    border-bottom: 0;
    overflow: hidden;
  }

  .av-workspace--split.av-workspace--collapsed:not(.av-workspace--audio-compact)
    .av-workspace__tabs {
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    overflow-x: hidden;
    overflow-y: auto;
  }

  .av-workspace--split.av-workspace--collapsed:not(.av-workspace--audio-compact)
    .av-workspace__fullscreen-btn {
    width: 100%;
    height: auto;
    margin-left: 0;
    padding: 8px 10px;
    justify-content: flex-start;
    border: 1px solid var(--viewer-panel-border);
    background: var(--viewer-well-bg);
    color: var(--viewer-text);
  }

  .av-workspace__tabs::-webkit-scrollbar {
    display: none;
  }

  .av-workspace__tab {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: 0 0 auto;
    margin-bottom: -1px;
    padding: 8px 10px;
    border: 0;
    border-bottom: 2px solid transparent;
    background: transparent;
    color: var(--viewer-muted);
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: color 140ms ease, border-color 140ms ease, background-color 140ms ease;
  }

  .av-workspace__tab-icon {
    display: none;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
  }

  .av-workspace__tab-icon :global(svg) {
    width: 15px;
    height: 15px;
  }

  .av-workspace--stacked .av-workspace__side--collapsed .av-workspace__tab,
  .av-workspace--split.av-workspace--audio-compact
    .av-workspace__side--collapsed
    .av-workspace__tab {
    margin-bottom: 0;
  }

  .av-workspace--split.av-workspace--collapsed:not(.av-workspace--audio-compact)
    .av-workspace__tab {
    width: 100%;
    margin-bottom: 0;
    padding: 9px 10px;
    border: 1px solid var(--viewer-panel-border);
    border-radius: var(--viewer-control-radius, 6px);
    background: var(--viewer-well-bg);
    color: var(--viewer-text);
    justify-content: flex-start;
  }

  .av-workspace--split.av-workspace--collapsed:not(.av-workspace--audio-compact)
    .av-workspace__tab-icon {
    display: inline-flex;
    color: var(--viewer-muted);
  }

  .av-workspace--split.av-workspace--collapsed:not(.av-workspace--audio-compact)
    .av-workspace__tab:hover {
    background: var(--viewer-toolbar-button-hover-bg, var(--viewer-well-bg));
    border-color: var(--viewer-accent-2, var(--viewer-panel-border));
  }

  .av-workspace--split.av-workspace--collapsed:not(.av-workspace--audio-compact)
    .av-workspace__count {
    margin-left: auto;
  }

  .av-workspace__tab:hover {
    color: var(--viewer-text);
  }

  .av-workspace__tab--active {
    border-bottom-color: var(--viewer-accent-2, #2ac7ff);
    color: var(--viewer-text);
  }

  .av-workspace__count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 999px;
    background: var(--viewer-well-bg);
    color: var(--viewer-muted);
    font-size: 11px;
    font-weight: 600;
    line-height: 1;
  }

  .av-workspace__tab--active .av-workspace__count {
    color: var(--viewer-text);
  }

  .av-workspace__body {
    min-width: 0;
    min-height: 0;
    padding: 14px 16px 20px;
    overflow: auto;
    overscroll-behavior: contain;
  }

  .av-workspace__body :global(.panel--embedded) {
    display: grid;
    gap: 12px;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
    color: var(--viewer-text);
  }

  .av-workspace__body :global(.panel__body) {
    color: var(--viewer-text);
    font-size: 13px;
    line-height: 1.48;
  }

  .av-workspace__body :global(.panel__empty),
  .av-workspace__body :global(.panel__subtext),
  .av-workspace__body :global(.panel__hint) {
    color: var(--viewer-muted);
    font-size: 12px;
  }

  .av-workspace__body :global(.annotation-list__item) {
    border-color: var(--viewer-panel-border);
    background: var(--viewer-well-bg);
  }

  .av-workspace__body :global(a) {
    color: var(--viewer-link, var(--viewer-accent-2, #2ac7ff));
  }

  .av-workspace__body :global(mango-av-chapters),
  .av-workspace__body :global(mango-av-transcript) {
    display: block;
    --mango-av-accent: var(--viewer-link, var(--viewer-accent-2, #2ac7ff));
    --mango-av-accent-contrast: #fff;
    --mango-av-accent-tint: color-mix(in srgb, var(--viewer-accent-2, #2ac7ff) 14%, transparent);
    --mango-av-background: transparent;
    --mango-av-surface: var(--viewer-well-bg);
    --mango-av-text: var(--viewer-text, #e8edf4);
    --mango-av-muted: var(--viewer-muted, #9aa6b2);
    --mango-av-border: var(--viewer-panel-border, rgba(255, 255, 255, 0.12));
    --mango-av-panel-background: transparent;
    --mango-av-panel-border: 0;
    --mango-av-panel-padding: 0;
    --mango-av-list-height: none;
    --mango-av-radius: 0;
    --mango-av-font: inherit;
  }

  /* Tablet & medium embeds: tighten side panel before stacking. */
  @container mango-viewer (max-width: 1120px) and (min-width: 901px) {
    .av-workspace--split:not(.av-workspace--collapsed) {
      grid-template-columns: minmax(0, 1fr) minmax(280px, 340px);
    }
  }

  /* Narrow container: collapse split view into a stacked layout with bottom tabs. */
  @container mango-viewer (max-width: 900px) {
    .av-workspace--split:not(.av-workspace--no-panel) {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr);
      grid-template-areas:
        'stage'
        'side';
      overflow: hidden;
    }

    .av-workspace--split.av-workspace--collapsed:not(.av-workspace--no-panel) {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr) auto;
    }

    .av-workspace--split.av-workspace--audio.av-workspace--collapsed {
      grid-template-rows: auto auto;
      align-content: start;
      background: var(--viewer-panel);
    }

    .av-workspace--split:not(.av-workspace--no-panel):not(.av-workspace--collapsed):not(
        .av-workspace--audio
      )
      .av-workspace__player {
      height: clamp(200px, min(calc(100cqw * 9 / 16), 48cqh), 420px);
    }

    .av-workspace--split .av-workspace__side {
      border-left: 0;
      border-top: 1px solid var(--viewer-panel-border);
    }

    .av-workspace--split.av-workspace--collapsed .av-workspace__bar {
      flex-direction: row;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      border-bottom: 0;
    }

    .av-workspace--split.av-workspace--collapsed .av-workspace__tabs {
      flex-direction: row;
      gap: 2px;
      overflow-x: auto;
      overflow-y: hidden;
    }

    .av-workspace--split.av-workspace--collapsed .av-workspace__fullscreen-btn {
      width: auto;
      height: 30px;
      margin-left: auto;
      padding: 0 8px;
      border: 0;
      background: transparent;
      color: var(--viewer-muted);
    }

    .av-workspace--split.av-workspace--collapsed .av-workspace__tab {
      width: auto;
      padding: 8px 10px;
      border: 0;
      border-bottom: 2px solid transparent;
      border-radius: 0;
      background: transparent;
      color: var(--viewer-muted);
    }

    .av-workspace--split.av-workspace--collapsed .av-workspace__tab-icon {
      display: none;
    }

    .av-workspace--split.av-workspace--collapsed .av-workspace__count {
      margin-left: 0;
    }
  }

  /* Phone-width embeds: tighter chrome so every tab and cue fits comfortably. */
  @container mango-viewer (max-width: 520px) {
    .av-workspace--stacked:not(.av-workspace--audio):not(.av-workspace--collapsed)
      .av-workspace__player,
    .av-workspace--split:not(.av-workspace--no-panel):not(.av-workspace--collapsed):not(
        .av-workspace--audio
      )
      .av-workspace__player {
      height: clamp(180px, min(calc(100cqw * 9 / 16), 44cqh), 320px);
    }

    .av-workspace__bar {
      padding: 4px 8px 0;
    }

    .av-workspace__side--collapsed .av-workspace__bar {
      padding: 4px 8px;
    }

    .av-workspace__fullscreen-btn {
      width: 30px;
      padding: 0;
    }

    .av-workspace__fullscreen-btn span {
      display: none;
    }

    .av-workspace__tab {
      padding: 7px 8px;
      font-size: 12px;
    }

    .av-workspace__body {
      padding: 10px 12px 16px;
    }
  }

  /* Short wide embeds: keep split side-by-side even down to 640px wide so video keeps height. */
  @container mango-viewer (max-height: 520px) and (min-width: 640px) {
    .av-workspace--split:not(.av-workspace--no-panel):not(.av-workspace--collapsed):not(
        .av-workspace--audio-compact
      ) {
      grid-template-columns: minmax(0, 1fr) minmax(260px, 340px);
      grid-template-rows: minmax(0, 1fr);
      grid-template-areas: 'stage side';
    }

    .av-workspace--split:not(.av-workspace--no-panel):not(.av-workspace--collapsed):not(
        .av-workspace--audio-compact
      )
      .av-workspace__player {
      height: 100%;
    }

    .av-workspace--split:not(.av-workspace--no-panel):not(.av-workspace--collapsed):not(
        .av-workspace--audio-compact
      )
      .av-workspace__side {
      border-top: 0;
      border-left: 1px solid var(--viewer-panel-border);
    }
  }
</style>
