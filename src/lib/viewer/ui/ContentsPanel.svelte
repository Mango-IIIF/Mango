<script lang="ts">
  import '@mango-iiif/av/chapters';
  import '@mango-iiif/av/transcript';
  import type {
    MangoAVChaptersElement,
    MangoAVTranscriptElement,
  } from '@mango-iiif/av';
  import { getViewerContext } from '../context';
  import { t } from '../../core/i18n';
  import { attachCompactChaptersStyles } from '../av/chaptersStyles';
  import PanelCloseButton from './PanelCloseButton.svelte';

  interface Props {
    redesigned?: boolean;
    selectedTab?: 'toc' | 'transcript';
    onclose?: () => void;
  }

  let {
    redesigned = false,
    selectedTab = 'toc',
    onclose = undefined,
  }: Props = $props();

  const viewer = getViewerContext();
  const { avChaptersAvailable, avTranscriptAvailable } = viewer.derived;
  const avController = viewer.derived.av.controller;

  let activeTab = $state<'toc' | 'transcript'>('toc');
  let chaptersElement: MangoAVChaptersElement | null = $state(null);
  let transcriptElement: MangoAVTranscriptElement | null = $state(null);

  let hasToc = $derived($avChaptersAvailable);
  let hasTranscript = $derived($avTranscriptAvailable);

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
    if (transcriptElement) transcriptElement.controller = avController;
  });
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
      {:else}
        <mango-av-chapters bind:this={chaptersElement}>
          <span slot="heading" hidden></span>
        </mango-av-chapters>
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
</style>
