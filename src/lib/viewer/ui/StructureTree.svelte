<script lang="ts">
  import { ChevronDown, ChevronRight } from '@lucide/svelte';
  import { t } from '../../core/i18n';
  import { structureNodeContainsCanvas, type StructureNode } from '../iiif/structures';
  import StructureTree from './StructureTree.svelte';

  interface Props {
    nodes: StructureNode[];
    selectedCanvasIndex: number;
    depth?: number;
    onselect: (node: StructureNode) => void;
  }

  let { nodes, selectedCanvasIndex, depth = 0, onselect }: Props = $props();

  let collapsedIds = $state<Record<string, boolean>>({});

  const singleRootWrapper = $derived(
    depth === 0 &&
      nodes.length === 1 &&
      nodes[0].canvasIndex === undefined &&
      nodes[0].children.length > 0
      ? nodes[0]
      : null,
  );
  const displayNodes = $derived(singleRootWrapper ? singleRootWrapper.children : nodes);

  const isCollapsed = (id: string): boolean => Boolean(collapsedIds[id]);

  const toggleCollapse = (id: string) => {
    collapsedIds = { ...collapsedIds, [id]: !collapsedIds[id] };
  };
</script>

{#if singleRootWrapper?.label}
  <div class="toc-tree__heading">{singleRootWrapper.label}</div>
{/if}

<ul class="toc-tree" class:toc-tree--nested={depth > 0} role={depth === 0 ? 'tree' : 'group'}>
  {#each displayNodes as node (node.id)}
    {@const hasChildren = node.children.length > 0}
    {@const collapsed = hasChildren && isCollapsed(node.id)}
    {@const isDirectTarget = node.canvasIndex !== undefined}
    {@const isGroupOnly = !isDirectTarget && hasChildren}
    {@const isActive = node.canvasIndices.includes(selectedCanvasIndex)}
    {@const isCollapsedActiveAncestor =
      !isActive && collapsed && structureNodeContainsCanvas(node, selectedCanvasIndex)}
    <li class="toc-tree__item" role="treeitem" aria-expanded={hasChildren ? !collapsed : undefined} aria-selected={isActive}>
      <div class="toc-tree__row">
        {#if hasChildren}
          <button
            type="button"
            class="toc-tree__toggle"
            aria-label={collapsed
              ? $t('viewer.panels.collection.messages.expand', { label: node.label || $t('viewer.panels.contents.fallback') })
              : $t('viewer.panels.collection.messages.collapse', { label: node.label || $t('viewer.panels.contents.fallback') })}
            onclick={() => toggleCollapse(node.id)}
          >
            {#if collapsed}
              <ChevronRight aria-hidden="true" />
            {:else}
              <ChevronDown aria-hidden="true" />
            {/if}
          </button>
        {:else}
          <span class="toc-tree__spacer" aria-hidden="true"></span>
        {/if}

        <button
          type="button"
          class="toc-tree__button"
          class:toc-tree__button--group={isGroupOnly}
          class:toc-tree__button--active={isActive}
          class:toc-tree__button--ancestor-active={isCollapsedActiveAncestor}
          disabled={!isDirectTarget && !hasChildren}
          onclick={() => (isDirectTarget ? onselect(node) : toggleCollapse(node.id))}
        >
          <span class="toc-tree__label">
            {node.label || $t('viewer.panels.contents.fallback')}
          </span>
          {#if isDirectTarget && node.canvasIndex !== undefined}
            <span class="toc-tree__page" aria-hidden="true">{node.canvasIndex + 1}</span>
          {/if}
        </button>
      </div>

      {#if hasChildren && !collapsed}
        <StructureTree
          nodes={node.children}
          {selectedCanvasIndex}
          depth={depth + 1}
          {onselect}
        />
      {/if}
    </li>
  {/each}
</ul>

<style>
  .toc-tree__heading {
    margin: 0 0 8px;
    padding: 0 4px 6px;
    border-bottom: 1px solid var(--viewer-panel-border, rgba(255, 255, 255, 0.1));
    color: var(--viewer-muted);
    font-size: 11px;
    font-weight: 600;
    line-height: 1.35;
  }

  .toc-tree {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 2px;
  }

  .toc-tree--nested {
    margin-top: 2px;
    padding-left: 16px;
    border-left: 1px solid var(--viewer-panel-border, rgba(255, 255, 255, 0.1));
    margin-left: 9px;
  }

  .toc-tree__item {
    min-width: 0;
  }

  .toc-tree__row {
    display: flex;
    align-items: center;
    gap: 2px;
    min-width: 0;
  }

  .toc-tree__toggle {
    display: inline-grid;
    place-items: center;
    flex: none;
    width: 20px;
    height: 24px;
    padding: 0;
    border: 0;
    border-radius: var(--viewer-control-radius, 6px);
    background: transparent;
    color: var(--viewer-muted);
    cursor: pointer;
  }

  .toc-tree__toggle:hover {
    color: var(--viewer-text);
    background: color-mix(in srgb, var(--viewer-text) 8%, transparent);
  }

  .toc-tree__toggle :global(svg) {
    width: 14px;
    height: 14px;
  }

  .toc-tree__spacer {
    flex: none;
    width: 20px;
    height: 24px;
  }

  .toc-tree__button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex: 1;
    min-width: 0;
    padding: 6px 8px;
    border: 1px solid transparent;
    border-radius: var(--viewer-control-radius, 6px);
    background: transparent;
    color: var(--viewer-text);
    font: inherit;
    font-size: 12px;
    line-height: 1.35;
    text-align: left;
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease;
  }

  .toc-tree__button:hover:not(:disabled) {
    background: color-mix(in srgb, var(--viewer-text) 6%, transparent);
  }

  .toc-tree__button--group {
    font-weight: 600;
    color: var(--viewer-muted);
  }

  .toc-tree__button--ancestor-active {
    color: var(--viewer-accent-2, #2ac7ff);
  }

  .toc-tree__button--active {
    border-color: color-mix(in srgb, var(--viewer-accent-2, #2ac7ff) 55%, transparent);
    background: color-mix(in srgb, var(--viewer-accent-2, #2ac7ff) 12%, transparent);
    font-weight: 600;
  }

  .toc-tree__button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .toc-tree__label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  .toc-tree__page {
    flex: none;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--viewer-muted);
  }

  .toc-tree__button--active .toc-tree__page {
    color: var(--viewer-accent-2, #2ac7ff);
  }
</style>
