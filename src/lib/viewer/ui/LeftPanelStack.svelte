<script lang="ts">
  import { getViewerContext } from '../context';
  import { t } from '../../core/i18n';
  import PluginSlot from '../../plugins/PluginSlot.svelte';
  import type { PluginContext, ViewerPlugin } from '../../core/types/plugin';
  import AnnotationsPanel from './AnnotationsPanel.svelte';
  import ToolsPanel from './ToolsPanel.svelte';
  import SearchPanel from './SearchPanel.svelte';
  import ContentsPanel from './ContentsPanel.svelte';
  import SettingsPanel from './SettingsPanel.svelte';
  import LayersPanel from './LayersPanel.svelte';
  import ComparePanel from './ComparePanel.svelte';
  import CollectionPanel from './CollectionPanel.svelte';
  import ThumbnailsPanel from './ThumbnailsPanel.svelte';
  import type { CollectionSelection } from '@mango-iiif/collection-navigator';
  import type { Component } from 'svelte';

  interface Props {
    visible?: boolean;
    showCollection?: boolean;
    showAnnotations?: boolean;
    showTools?: boolean;
    showContents?: boolean;
    showSearch?: boolean;
    showMetadata?: boolean;
    showSettings?: boolean;
    showLayers?: boolean;
    showCompare?: boolean;
    /** Page thumbnails, when configured to show in the sidebar. */
    showThumbnails?: boolean;
    redesigned?: boolean;
    contentsTab?: 'toc' | 'transcript';
    /** Active pane context banner shown during multi-window comparison. */
    activePaneContext?: { number: number; title?: string } | null;
    leftPlugins?: ViewerPlugin[];
    pluginContext: Omit<PluginContext, 'mount'>;
    onpanelToggle?: (panel: 'collection' | 'annotations' | 'tools' | 'search' | 'metadata' | 'contents' | 'settings' | 'layers' | 'compare' | 'thumbnails', open: boolean) => void;
    oncollectionSelect?: (selection: CollectionSelection) => void;
    oncanvasSelect?: (payload: { index: number }) => void;
    onviewall?: () => void;
  }

  let {
    visible = true,
    showCollection = false,
    showAnnotations = false,
    showTools = false,
    showContents = false,
    showSearch = false,
    showMetadata = false,
    showSettings = false,
    showLayers = false,
    showCompare = false,
    showThumbnails = false,
    redesigned = false,
    contentsTab = 'toc',
    activePaneContext = null,
    leftPlugins = [],
    pluginContext,
    onpanelToggle,
    oncollectionSelect,
    oncanvasSelect,
    onviewall,
  }: Props = $props();

  const viewer = getViewerContext();
  const mediaType = viewer.derived.mediaType;
  let MetadataPanel = $state<Component<{
    redesigned?: boolean;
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

  let loaded = $state({
    collection: false,
    contents: false,
    settings: false,
    compare: false,
    annotations: false,
    tools: false,
    search: false,
    metadata: false,
    layers: false,
    thumbnails: false,
  });

  $effect(() => {
    if (showCollection) loaded.collection = true;
    if (showContents) loaded.contents = true;
    if (showSettings) loaded.settings = true;
    if (showCompare) loaded.compare = true;
    if (showAnnotations) loaded.annotations = true;
    if (showTools) loaded.tools = true;
    if (showSearch) loaded.search = true;
    if (showMetadata) {
      loaded.metadata = true;
      void loadMetadataPanel();
    }
    if (showLayers) loaded.layers = true;
    if (showThumbnails) loaded.thumbnails = true;
  });
</script>

<aside
  class="panel-stack panel-stack--left"
  class:panel-stack--redesigned={redesigned}
  hidden={!visible}
  aria-label={$t('viewer.panels.leftLabel')}
>
  {#if activePaneContext && !showCompare && !showSettings}
    <div class="panel-stack__pane-context">
      <span class="panel-stack__pane-pill">
        {$t('workspace.compare.inspectingPane', { number: activePaneContext.number })}
      </span>
      {#if activePaneContext.title}
        <span class="panel-stack__pane-title" title={activePaneContext.title}>
          {activePaneContext.title}
        </span>
      {/if}
    </div>
  {/if}
  {#if loaded.thumbnails}
    <div hidden={!showThumbnails}>
      <ThumbnailsPanel
        {redesigned}
        {oncanvasSelect}
        {onviewall}
        onclose={() => onpanelToggle?.('thumbnails', false)}
      />
    </div>
  {/if}

  {#if loaded.collection}
    <div hidden={!showCollection}>
      <CollectionPanel
        onclose={() => onpanelToggle?.('collection', false)}
        onselect={oncollectionSelect}
      />
    </div>
  {/if}

  {#if loaded.contents}
    <div hidden={!showContents || !($mediaType === 'audio' || $mediaType === 'video')}>
      <ContentsPanel
        {redesigned}
        selectedTab={contentsTab}
        onclose={() => onpanelToggle?.('contents', false)}
      />
    </div>
  {/if}

  {#if loaded.settings}
    <div hidden={!showSettings}>
      <SettingsPanel
        {redesigned}
        onclose={() => onpanelToggle?.('settings', false)}
      />
    </div>
  {/if}

  {#if loaded.compare}
    <div hidden={!showCompare}>
      <ComparePanel onclose={() => onpanelToggle?.('compare', false)} />
    </div>
  {/if}

  {#if loaded.annotations}
    <div hidden={!showAnnotations}>
      <AnnotationsPanel
        {redesigned}
        onclose={() => onpanelToggle?.('annotations', false)}
      />
    </div>
  {/if}

  {#if loaded.tools}
    <div hidden={!showTools}>
      <ToolsPanel
        {redesigned}
        onclose={() => onpanelToggle?.('tools', false)}
      />
    </div>
  {/if}

  {#if loaded.search}
    <div hidden={!showSearch}>
      <SearchPanel
        {redesigned}
        onclose={() => onpanelToggle?.('search', false)}
      />
    </div>
  {/if}

  {#if loaded.metadata}
    <div hidden={!showMetadata}>
      {#if MetadataPanel}
        <MetadataPanel
          {redesigned}
          onclose={() => onpanelToggle?.('metadata', false)}
        />
      {/if}
    </div>
  {/if}

  {#if loaded.layers}
    <div hidden={!showLayers}>
      <LayersPanel
        {redesigned}
        onclose={() => onpanelToggle?.('layers', false)}
      />
    </div>
  {/if}

  {#if leftPlugins.length > 0}
    <PluginSlot slot="left" plugins={leftPlugins} context={pluginContext} />
  {/if}
</aside>

<style>
  .panel-stack {
    display: flex;
    flex-direction: column;
    gap: 16px;
    align-content: start;
    min-height: 0;
  }

  .panel-stack[hidden] {
    display: none !important;
  }

  .panel-stack--left {
    box-sizing: border-box;
    padding: 16px 16px 16px;
    border-radius: var(--viewer-chrome-radius, 0);
    background: var(--viewer-panel, #121922);
    color: var(--viewer-text, #e8edf4);
    border: 1px solid
      var(--viewer-panel-border, rgba(255, 255, 255, 0.08));
    height: 100%;
    min-height: 0;
    max-height: 100%;
    overflow: auto;
    display: flex;
    flex-direction: column;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.02);
    overscroll-behavior: contain;
  }

  .panel-stack--left.panel-stack--redesigned {
    padding: 14px 18px 20px;
    border-radius: 0 var(--viewer-chrome-radius, 0) var(--viewer-chrome-radius, 0) 0;
    background: var(--viewer-panel, #13171f);
    border-color: var(--viewer-panel-border);
    box-shadow: none;
    transform-origin: left center;
    animation: viewer-secondary-panel-enter 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }

  .panel-stack--left.panel-stack--redesigned :global(.panel) {
    gap: 14px;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
  }

  .panel-stack--left.panel-stack--redesigned :global(.panel__header) {
    min-height: 36px;
  }

  .panel-stack--left.panel-stack--redesigned :global(.panel__title) {
    color: var(--viewer-text);
    font-size: 17px;
    font-family: var(--viewer-font-serif, Georgia, 'Times New Roman', serif);
    font-weight: 600;
    letter-spacing: 0;
    text-transform: none;
  }

  .panel-stack--left.panel-stack--redesigned :global(.panel__close) {
    width: 28px;
    height: 28px;
    font-size: 14px;
  }

  .panel-stack--left.panel-stack--redesigned :global(.panel__body) {
    font-size: 12px;
    line-height: 1.48;
  }

  .panel-stack__pane-context {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border-radius: var(--viewer-control-radius, 6px);
    border: 1px solid var(--viewer-panel-border);
    background: var(--viewer-well-bg);
    min-width: 0;
  }

  .panel-stack__pane-pill {
    flex: none;
    padding: 2px 7px;
    border-radius: 999px;
    border: 1px solid var(--viewer-accent-2, #5cc2eb);
    background: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 14%, transparent);
    color: var(--viewer-accent-2, #5cc2eb);
    font-size: 10.5px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .panel-stack__pane-title {
    font-size: 11.5px;
    font-weight: 500;
    color: var(--viewer-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  @keyframes viewer-secondary-panel-enter {
    from {
      opacity: 0;
      transform: translateX(-10px);
    }
    to {
      opacity: 1;
      transform: translateX(0);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .panel-stack--left.panel-stack--redesigned {
      animation: none;
    }
  }

  .panel-stack--left :global(.panel) {
    display: grid;
    gap: 12px;
    padding: 12px;
    border-radius: var(--viewer-chrome-radius, 0);
    background: color-mix(in srgb, var(--viewer-text, #e8edf4) 6%, transparent);
    border: 1px solid transparent;
    box-shadow: none;
    color: var(--viewer-text, #e8edf4);
  }

  .panel-stack--left :global(.panel + .panel) {
    margin-top: 10px;
  }

  .panel-stack--left :global(.panel__header) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .panel-stack--left :global(.panel__title) {
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--viewer-muted, rgba(255, 255, 255, 0.65));
  }

  .panel-stack--left :global(.panel__close) {
    background: var(--viewer-close-button-bg);
    border-color: var(--viewer-close-button-border);
  }

  .panel-stack--left :global(.panel__body) {
    color: var(--viewer-text, #e8edf4);
    line-height: 1.4;
    font-size: 13px;
  }

  .panel-stack--left :global(a) {
    color: var(--viewer-link, var(--viewer-accent-2, #2ac7ff));
    font-weight: 600;
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 2px;
  }

  .panel-stack--left :global(a:visited) {
    color: var(--viewer-link, var(--viewer-accent-2, #2ac7ff));
  }

  .panel-stack--left :global(a:hover),
  .panel-stack--left :global(a:focus-visible) {
    color: var(--viewer-text);
    outline: 2px solid var(--viewer-focus-ring, currentColor);
    outline-offset: 2px;
  }

  .panel-stack--left :global(.panel__subtext),
  .panel-stack--left :global(.panel__empty),
  .panel-stack--left :global(.panel__hint) {
    color: var(--viewer-muted, rgba(255, 255, 255, 0.6));
  }

  :global(.panel) {
    display: grid;
    gap: 10px;
    padding: 14px;
    border-radius: var(--viewer-chrome-radius, 0);
    background: var(--viewer-panel);
    border: 1px solid var(--viewer-panel-border);
    font-size: 13px;
  }

  :global(.panel__header) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  :global(.panel__title) {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.16em;
    color: var(--viewer-muted);
  }

  :global(.panel__close) {
    width: var(--viewer-close-button-size, 28px);
    height: var(--viewer-close-button-size, 28px);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--viewer-close-button-border, rgba(255, 255, 255, 0.18));
    border-radius: var(--viewer-close-button-radius, 10px);
    background: var(--viewer-close-button-bg, rgba(255, 255, 255, 0.1));
    color: var(--viewer-close-button-color, var(--viewer-text));
    font-size: var(--viewer-close-button-glyph-size, 15px);
    line-height: 1;
    cursor: pointer;
    transition:
      background-color 0.18s ease,
      border-color 0.18s ease,
      transform 0.08s ease;
  }

  :global(.panel__close:hover:not(:disabled)) {
    background: var(--viewer-close-button-hover-bg, rgba(255, 255, 255, 0.16));
    border-color: var(--viewer-close-button-hover-border, rgba(255, 255, 255, 0.34));
  }

  :global(.panel__close:focus-visible) {
    outline: 2px solid var(--viewer-close-button-focus-ring, rgba(42, 199, 255, 0.55));
    outline-offset: 2px;
  }

  :global(.panel__close:active:not(:disabled)) {
    transform: translateY(1px);
  }

  :global(.panel__close:disabled) {
    opacity: 0.45;
    cursor: not-allowed;
  }

  :global(.panel__tabs) {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 6px;
    border-radius: var(--viewer-card-radius, 8px);
    border: 1px solid var(--viewer-panel-border);
    background: var(--viewer-well-bg);
  }

  :global(.panel__tab) {
    flex: 1 1 auto;
    border: 1px solid transparent;
    border-radius: var(--viewer-control-radius, 6px);
    padding: 6px 10px;
    font-size: 12px;
    font-weight: 600;
    color: var(--viewer-text);
    background: var(--viewer-card-bg);
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease;
  }

  :global(.panel__tab:hover:not(.panel__tab--active)) {
    background: var(--viewer-card-hover-bg);
    border-color: var(--viewer-card-border);
  }

  :global(.panel__tab--active) {
    border: 1px solid color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 68%, transparent);
    background: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 14%, transparent);
    color: var(--viewer-text);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 8%, transparent);
  }

  :global(.panel__subtext) {
    font-size: 12px;
    color: var(--viewer-muted);
    text-align: center;
  }

  :global(.panel__body) {
    color: var(--viewer-text);
    line-height: 1.4;
  }

  :global(.panel__empty) {
    color: var(--viewer-muted);
    font-size: 12px;
  }

  :global(.panel__hint) {
    margin-top: 8px;
    font-size: 11px;
    color: var(--viewer-muted);
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  @container mango-viewer (max-width: 768px) {
    .panel-stack--left {
      padding: 12px;
    }
  }
</style>
