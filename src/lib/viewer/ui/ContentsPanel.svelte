<script lang="ts">
  import '@mango-iiif/av/chapters';
  import '@mango-iiif/av/transcript';
  import type {
    MangoAVChaptersElement,
    MangoAVTranscriptElement,
  } from '@mango-iiif/av';
  import { readable } from 'svelte/store';
  import { getViewerContext } from '../context';
  import { t } from '../../core/i18n';
  import {
    attachCompactChaptersStyles,
    attachCompactTranscriptStyles,
  } from '../av/chaptersStyles';
  import type {
    StructureNode,
    ThumbnailNavItem,
    ThumbnailNavRange,
  } from '../iiif/structures';
  import PanelCloseButton from './PanelCloseButton.svelte';
  import StructureTree from './StructureTree.svelte';
  import ThumbnailNav from './ThumbnailNav.svelte';

  interface Props {
    redesigned?: boolean;
    selectedTab?: 'toc' | 'transcript';
    onclose?: () => void;
    oncanvasSelect?: (payload: {
      index: number;
      xywh?: { x: number; y: number; w: number; h: number };
    }) => void;
  }

  let {
    redesigned = false,
    selectedTab = 'toc',
    onclose = undefined,
    oncanvasSelect = undefined,
  }: Props = $props();

  const viewer = getViewerContext();
  const {
    avChaptersAvailable,
    avTranscriptAvailable,
    mediaType,
  } = viewer.derived;
  const manifestStructures = viewer.derived.manifestStructures ?? readable<StructureNode[]>([]);
  const bookChaptersAvailable = viewer.derived.bookChaptersAvailable ?? readable(false);
  const thumbnailNavRange =
    viewer.derived.thumbnailNavRange ?? readable<ThumbnailNavRange | null>(null);
  const thumbnailNavAvailable = viewer.derived.thumbnailNavAvailable ?? readable(false);
  const { selectedCanvasIndex } = viewer.state;
  const mediaTime = viewer.state.mediaTime ?? readable(0);
  const avController = viewer.derived.av.controller;

  let activeTab = $state<'toc' | 'transcript'>('toc');
  let chaptersElement: MangoAVChaptersElement | null = $state(null);
  let transcriptElement: MangoAVTranscriptElement | null = $state(null);

  let isAV = $derived($mediaType === 'audio' || $mediaType === 'video');
  let hasToc = $derived(
    isAV
      ? $avChaptersAvailable || $thumbnailNavAvailable
      : $bookChaptersAvailable || $thumbnailNavAvailable,
  );
  let hasTranscript = $derived(isAV && $avTranscriptAvailable);

  $effect(() => {
    if (selectedTab === 'transcript' && hasTranscript) {
      activeTab = 'transcript';
    } else if (selectedTab === 'toc' && hasToc) {
      activeTab = 'toc';
    }
  });

  $effect(() => {
    if (!hasToc && hasTranscript) {
      activeTab = 'transcript';
    }
    if (hasToc && !hasTranscript) {
      activeTab = 'toc';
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

  const handleStructureSelect = (node: StructureNode) => {
    if (node.canvasIndex === undefined) return;
    if (oncanvasSelect) {
      oncanvasSelect({
        index: node.canvasIndex,
        ...(node.xywh ? { xywh: node.xywh } : {}),
      });
    } else {
      viewer.controller.setCanvasByIndex(node.canvasIndex);
    }
  };

  const handleThumbnailNavSelect = (item: ThumbnailNavItem) => {
    if (item.canvasIndex !== $selectedCanvasIndex) {
      if (oncanvasSelect) {
        oncanvasSelect({
          index: item.canvasIndex,
          ...(item.xywh ? { xywh: item.xywh } : {}),
        });
      } else {
        viewer.controller.setCanvasByIndex(item.canvasIndex);
      }
    }
    if (isAV && item.time) {
      avController.seekTo(item.time.start);
    }
  };
</script>

<section class="panel panel--contents" aria-label={$t('viewer.panels.contents.label')}>
  <div class="panel__header">
    <div class="panel__title">
      {redesigned
        ? activeTab === 'transcript'
          ? $t('workspace.sidebar.transcription')
          : $t('viewer.panels.contents.tocTab')
        : $t('viewer.panels.contents.title')}
    </div>
    <PanelCloseButton
      lucide={redesigned}
      label={$t('viewer.panels.contents.close')}
      {onclose}
    />
  </div>

  {#if !redesigned && hasToc && hasTranscript}
    <div
      class="panel__tabs"
      role="tablist"
      aria-label={$t('viewer.panels.contents.tabs')}
    >
      <button
        class:panel__tab--active={activeTab === 'toc'}
        class="panel__tab"
        type="button"
        role="tab"
        aria-selected={activeTab === 'toc'}
        onclick={() => (activeTab = 'toc')}
      >
        {$t('viewer.panels.contents.tocTab')}
      </button>
      <button
        class:panel__tab--active={activeTab === 'transcript'}
        class="panel__tab"
        type="button"
        role="tab"
        aria-selected={activeTab === 'transcript'}
        onclick={() => (activeTab = 'transcript')}
      >
        {$t('viewer.panels.contents.transcriptTab')}
      </button>
    </div>
  {/if}

  <div class="panel__body">
    {#if activeTab === 'toc'}
      {#if !hasToc}
        <div class="panel__empty">{$t('viewer.panels.contents.emptyToc')}</div>
      {:else if isAV}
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
      {:else}
        {#if $thumbnailNavAvailable && $thumbnailNavRange}
          <ThumbnailNav
            items={$thumbnailNavRange.items}
            label={$thumbnailNavRange.label}
            layout="grid"
            selectedCanvasIndex={$selectedCanvasIndex}
            onselect={handleThumbnailNavSelect}
          />
        {/if}
        {#if $bookChaptersAvailable}
          <nav class="contents-toc" aria-label={$t('viewer.panels.contents.tocLabel')}>
            <StructureTree
              nodes={$manifestStructures}
              selectedCanvasIndex={$selectedCanvasIndex}
              onselect={handleStructureSelect}
            />
          </nav>
        {/if}
      {/if}
    {:else}
      {#if !hasTranscript}
        <div class="panel__empty">{$t('viewer.panels.contents.emptyTranscript')}</div>
      {:else}
        <mango-av-transcript bind:this={transcriptElement}>
          <span slot="heading" hidden></span>
        </mango-av-transcript>
      {/if}
    {/if}
  </div>
</section>

<style>
  mango-av-chapters,
  mango-av-transcript {
    display: block;
    --mango-av-accent: var(--viewer-accent, #e07a3f);
    --mango-av-accent-contrast: #fff;
    --mango-av-background: transparent;
    --mango-av-surface: rgba(255, 255, 255, 0.06);
    --mango-av-text: var(--viewer-text, #e8edf4);
    --mango-av-muted: var(--viewer-muted, #9aa6b2);
    --mango-av-border: var(--viewer-panel-border, rgba(255, 255, 255, 0.12));
    --mango-av-panel-background: transparent;
    --mango-av-panel-border: 0;
    --mango-av-panel-padding: 0;
    --mango-av-list-height: none;
    --mango-av-radius: 0;
  }

  .contents-toc {
    min-width: 0;
  }
</style>
