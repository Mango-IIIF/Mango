<script lang="ts">
  import '@mango-iiif/collection-navigator';
  import {
    CollectionController,
    type CollectionSelection,
    type CollectionTreeElement,
    type CollectionTreeMessages,
  } from '@mango-iiif/collection-navigator';
  import { t } from '../../core/i18n';
  import { getViewerContext } from '../context';

  interface Props {
    embedded?: boolean;
    onclose?: () => void;
    onselect?: (selection: CollectionSelection) => void;
  }

  let { embedded = false, onclose, onselect }: Props = $props();
  const viewer = getViewerContext();
  const collectionEntry = viewer.derived.collectionEntry;
  const uiLocale = viewer.derived.uiLocale;
  const viewerConfig = viewer.state.config;
  let tree: CollectionTreeElement | undefined = $state();
  let loadedCollectionId = '';
  let error = $state('');

  const resourceTypeOf = (value: Record<string, unknown>): string => {
    const raw = value.type ?? value['@type'];
    return typeof raw === 'string' ? raw.toLowerCase().replace(/^sc:/, '') : '';
  };

  /**
   * Keep Manifest entries in a Collection as clickable leaves rather than
   * expanding their `structures` (chapters) inside the Collection tree.
   * Chapters belong in the dedicated Chapters panel, not the Collection view.
   */
  const stripManifestChapters = (value: unknown): unknown => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    const record = value as Record<string, unknown>;
    const type = resourceTypeOf(record);

    if (type === 'manifest') {
      const rest = { ...record };
      delete rest.structures;
      delete rest.sequences;
      return { ...rest, items: [] };
    }

    if (type !== 'collection') return record;

    const clone: Record<string, unknown> = { ...record };
    for (const key of ['items', 'members', 'collections', 'manifests'] as const) {
      if (Array.isArray(record[key])) {
        clone[key] = (record[key] as unknown[]).map((child) => stripManifestChapters(child));
      }
    }
    return clone;
  };

  const collectionFetch: typeof globalThis.fetch = async (input, init) => {
    const response = await globalThis.fetch(input, init);
    if (!response.ok) return response;
    const data: unknown = await response.json();
    return new Response(JSON.stringify(stripManifestChapters(data)), {
      status: response.status,
      statusText: response.statusText,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const collectionController = new CollectionController({ fetch: collectionFetch });

  const collectionMessages = (): Partial<CollectionTreeMessages> => ({
    viewBy: $t('viewer.panels.collection.messages.viewBy'),
    hierarchy: $t('viewer.panels.collection.messages.hierarchy'),
    date: $t('viewer.panels.collection.messages.date'),
    loadingDateMetadata: $t('viewer.panels.collection.messages.loadingDateMetadata'),
    loadNextDates: $t('viewer.panels.collection.messages.loadNextDates'),
    loadMissingDate: $t('viewer.panels.collection.messages.loadMissingDate'),
    loadMissingDates: $t('viewer.panels.collection.messages.loadMissingDates'),
    dateNotLoaded: $t('viewer.panels.collection.messages.dateNotLoaded'),
    oneDateNotLoaded: $t('viewer.panels.collection.messages.oneDateNotLoaded'),
    datesNotLoaded: $t('viewer.panels.collection.messages.datesNotLoaded'),
    undated: $t('viewer.panels.collection.messages.undated'),
    expand: $t('viewer.panels.collection.messages.expand'),
    collapse: $t('viewer.panels.collection.messages.collapse'),
    retry: $t('viewer.panels.collection.messages.retry'),
    loadingStructure: $t('viewer.panels.collection.messages.loadingStructure'),
    noResource: $t('viewer.panels.collection.messages.noResource'),
    noNavigableItems: $t('viewer.panels.collection.messages.noNavigableItems'),
    navigationLabel: $t('viewer.panels.collection.messages.navigationLabel'),
  });

  $effect(() => {
    const element = tree;
    if (!element) return;

    element.controller = collectionController;
    const handleSelection = (event: Event) => {
      onselect?.((event as CustomEvent<CollectionSelection>).detail);
    };
    element.addEventListener('iiif-collection-select', handleSelection);
    return () => element.removeEventListener('iiif-collection-select', handleSelection);
  });

  $effect(() => {
    const entry = $collectionEntry;
    const element = tree;
    if (!element || !entry?.json) return;

    element.locale = $uiLocale;
    element.messages = collectionMessages();
    const collectionConfig = $viewerConfig?.collection;
    element.dateDiscovery = collectionConfig?.dateDiscovery ?? 'adaptive';
    if (
      typeof collectionConfig?.dateDiscoveryLimit === 'number' &&
      Number.isFinite(collectionConfig.dateDiscoveryLimit)
    ) {
      element.dateDiscoveryLimit = collectionConfig.dateDiscoveryLimit;
    }
    if (collectionConfig?.sortMode) {
      element.sortMode = collectionConfig.sortMode;
    }
    if (entry.id === loadedCollectionId) return;

    loadedCollectionId = entry.id;
    error = '';
    void element
      .load(stripManifestChapters(entry.json) as Record<string, unknown>)
      .catch((cause: unknown) => {
        error = cause instanceof Error ? cause.message : String(cause);
      });
  });
</script>

<section
  class="panel panel--collection"
  class:panel--embedded={embedded}
  aria-label={$t('viewer.panels.collection.label')}
>
  {#if !embedded}
    <div class="panel__header">
      <div class="panel__title">{$t('viewer.panels.collection.title')}</div>
      <button
        class="panel__close"
        type="button"
        aria-label={$t('viewer.panels.collection.close')}
        onclick={() => onclose?.()}>{$t('common.closeGlyph')}</button
      >
    </div>
  {/if}

  {#if error}
    <div class="panel__empty" role="alert">
      {$t('viewer.panels.collection.error')}: {error}
    </div>
  {/if}

  <mango-collection-tree bind:this={tree}></mango-collection-tree>
</section>

<style>
  .panel--collection {
    min-height: 0;
  }

  mango-collection-tree {
    display: block;
    min-height: 0;
    --mango-collection-accent: var(--viewer-accent, #e07a3f);
    --mango-collection-background: var(--viewer-panel, #121922);
    --mango-collection-surface: var(--viewer-panel-strong, #1b242e);
    --mango-collection-text: var(--viewer-text, #e8edf4);
    --mango-collection-muted: var(--viewer-muted, rgba(255, 255, 255, 0.65));
    --mango-collection-border: var(--viewer-panel-border, rgba(255, 255, 255, 0.12));
    --mango-collection-radius: 10px;
    --mango-collection-max-height: none;
  }
</style>
