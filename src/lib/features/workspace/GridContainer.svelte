<script lang="ts">
  import { onDestroy } from 'svelte';
  import type { ViewBox } from '../../core/types/viewer';
  import type { WorkspaceNode } from '../../core/types/workspace';
  import WorkspaceWindow from './WorkspaceWindow.svelte';
  import GridContainer from './GridContainer.svelte';
  import { getSplitNodeId } from './workspaceStore.svelte';
  import { t } from '../../core/i18n';

  export type SyncedViewportSignal = {
    sourceId: string;
    normalized: { x: number; y: number; w: number; h: number };
    seq: number;
  };

  interface Props {
    node: WorkspaceNode;
    startIndex?: number;
    totalWindows?: number;
    activeWindowId?: string | null;
    syncedViewport?: SyncedViewportSignal | null;
    onfocuswindow?: ((id: string) => void) | undefined;
    onmovewindow?:
      | ((detail: {
          id: string;
          direction: 'left' | 'right' | 'up' | 'down';
        }) => void)
      | undefined;
    onclosewindow?: ((id: string) => void) | undefined;
    onsplitwindow?: ((detail: { id: string; orientation: 'row' | 'column' }) => void) | undefined;
    onmaximizewindow?: ((id: string) => void) | undefined;
    onloadmanifest?: ((detail: { id: string; manifestId: string }) => void) | undefined;
    oncanvaschange?: ((detail: { id: string; canvasIndex: number }) => void) | undefined;
    onresizesplit?: ((detail: { targetId: string; sizes: number[] }) => void) | undefined;
    onresizestate?:
      | ((detail: { active: boolean; primaryPercent: number; secondaryPercent: number }) => void)
      | undefined;
    onopenmanifestmanager?: ((id: string) => void) | undefined;
    onviewportchange?:
      | ((detail: { id: string; normalized: { x: number; y: number; w: number; h: number }; viewBox: ViewBox }) => void)
      | undefined;
  }

  let {
    node,
    startIndex = 1,
    totalWindows = undefined,
    activeWindowId = null,
    syncedViewport = null,
    onfocuswindow = undefined,
    onmovewindow = undefined,
    onclosewindow = undefined,
    onsplitwindow = undefined,
    onmaximizewindow = undefined,
    onloadmanifest = undefined,
    oncanvaschange = undefined,
    onresizesplit = undefined,
    onresizestate = undefined,
    onopenmanifestmanager = undefined,
    onviewportchange = undefined,
  }: Props = $props();

  let gridElement: HTMLDivElement | null = $state(null);
  let draggingIndex: number | null = $state(null);
  let stopDragging: (() => void) | null = null;

  const countWindows = (target: WorkspaceNode): number => {
    if (target.type === 'window') return 1;
    return target.children.reduce((count, child) => count + countWindows(child), 0);
  };

  const resolvedTotalWindows = $derived(totalWindows ?? countWindows(node));

  const sizesForNode = (target: WorkspaceNode): number[] => {
    if (target.type === 'window') return [];
    if (target.sizes?.length === target.children.length) return target.sizes;
    return target.children.map(() => 100 / target.children.length);
  };

  const resetSplitPair = (splitterIndex: number) => {
    if (node.type === 'window') return;
    const sizes = [...sizesForNode(node)];
    const pairTotal = (sizes[splitterIndex] ?? 0) + (sizes[splitterIndex + 1] ?? 0);
    sizes[splitterIndex] = pairTotal / 2;
    sizes[splitterIndex + 1] = pairTotal / 2;
    onresizesplit?.({ targetId: getSplitNodeId(node), sizes });
  };

  const beginResize = (event: PointerEvent, splitterIndex: number) => {
    if (node.type === 'window' || !gridElement) return;
    event.preventDefault();
    event.stopPropagation();

    const startSizes = [...sizesForNode(node)];
    const rect = gridElement.getBoundingClientRect();
    const dimension = node.type === 'column' ? rect.width : rect.height;
    const startPosition = node.type === 'column' ? event.clientX : event.clientY;
    const pairTotal = (startSizes[splitterIndex] ?? 0) + (startSizes[splitterIndex + 1] ?? 0);
    const minimum = Math.min(12, pairTotal / 3);
    const targetId = getSplitNodeId(node);

    draggingIndex = splitterIndex;
    onresizestate?.({
      active: true,
      primaryPercent: Math.round(startSizes[splitterIndex] ?? 50),
      secondaryPercent: Math.round(startSizes[splitterIndex + 1] ?? 50),
    });

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const currentPosition = node.type === 'column' ? moveEvent.clientX : moveEvent.clientY;
      const delta = dimension > 0 ? ((currentPosition - startPosition) / dimension) * 100 : 0;
      const first = Math.max(
        minimum,
        Math.min(pairTotal - minimum, (startSizes[splitterIndex] ?? 0) + delta),
      );
      const nextSizes = [...startSizes];
      nextSizes[splitterIndex] = first;
      nextSizes[splitterIndex + 1] = pairTotal - first;
      onresizesplit?.({ targetId, sizes: nextSizes });
      onresizestate?.({
        active: true,
        primaryPercent: Math.round(first),
        secondaryPercent: Math.round(pairTotal - first),
      });
    };

    const handlePointerUp = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      stopDragging = null;
      draggingIndex = null;
      onresizestate?.({ active: false, primaryPercent: 50, secondaryPercent: 50 });
    };

    stopDragging?.();
    stopDragging = handlePointerUp;
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  };

  const resizeWithKeyboard = (event: KeyboardEvent, splitterIndex: number) => {
    if (node.type === 'window') return;
    if (event.key === 'Enter' || event.key === 'Home') {
      event.preventDefault();
      resetSplitPair(splitterIndex);
      return;
    }
    const isBackward = event.key === 'ArrowLeft' || event.key === 'ArrowUp';
    const isForward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
    if (!isBackward && !isForward) return;
    event.preventDefault();
    const sizes = [...sizesForNode(node)];
    const pairTotal = (sizes[splitterIndex] ?? 0) + (sizes[splitterIndex + 1] ?? 0);
    const step = event.shiftKey ? 5 : 2;
    const nextFirst = Math.max(
      10,
      Math.min(pairTotal - 10, (sizes[splitterIndex] ?? 0) + (isBackward ? -step : step)),
    );
    sizes[splitterIndex] = nextFirst;
    sizes[splitterIndex + 1] = pairTotal - nextFirst;
    onresizesplit?.({ targetId: getSplitNodeId(node), sizes });
  };

  onDestroy(() => stopDragging?.());
</script>

{#if node.type === 'row'}
  <div class="workspace-grid workspace-grid--row" bind:this={gridElement}>
    {#each node.children as child, index (`row-${index}`)}
      {@const paneStartIndex =
        startIndex +
        node.children
          .slice(0, index)
          .reduce((count, sibling) => count + countWindows(sibling), 0)}
      <div
        class="workspace-grid__pane"
        style:flex={`${sizesForNode(node)[index] ?? 1} 1 0%`}
      >
        <GridContainer
          node={child}
          startIndex={paneStartIndex}
          totalWindows={resolvedTotalWindows}
          {activeWindowId}
          {syncedViewport}
          {onfocuswindow}
          {onmovewindow}
          {onclosewindow}
          {onsplitwindow}
          {onmaximizewindow}
          {onloadmanifest}
          {oncanvaschange}
          {onresizesplit}
          {onresizestate}
          {onopenmanifestmanager}
          {onviewportchange}
        />
      </div>
      {#if index < node.children.length - 1}
        <!-- WAI-ARIA Window Splitter pattern uses focusable role="separator" -->
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <div
          class="workspace-splitter workspace-splitter--row"
          class:workspace-splitter--dragging={draggingIndex === index}
          role="separator"
          tabindex="0"
          aria-orientation="horizontal"
          aria-label={$t('workspace.resizeRows')}
          aria-valuemin={10}
          aria-valuemax={90}
          aria-valuenow={Math.round(sizesForNode(node)[index] ?? 50)}
          title={$t('workspace.window.resetSplit')}
          onpointerdown={(event) => beginResize(event, index)}
          ondblclick={() => resetSplitPair(index)}
          onkeydown={(event) => resizeWithKeyboard(event, index)}
        >
          <span class="workspace-splitter__grip" aria-hidden="true"></span>
        </div>
      {/if}
    {/each}
  </div>
{:else if node.type === 'column'}
  <div class="workspace-grid workspace-grid--column" bind:this={gridElement}>
    {#each node.children as child, index (`col-${index}`)}
      {@const paneStartIndex =
        startIndex +
        node.children
          .slice(0, index)
          .reduce((count, sibling) => count + countWindows(sibling), 0)}
      <div
        class="workspace-grid__pane"
        style:flex={`${sizesForNode(node)[index] ?? 1} 1 0%`}
      >
        <GridContainer
          node={child}
          startIndex={paneStartIndex}
          totalWindows={resolvedTotalWindows}
          {activeWindowId}
          {syncedViewport}
          {onfocuswindow}
          {onmovewindow}
          {onclosewindow}
          {onsplitwindow}
          {onmaximizewindow}
          {onloadmanifest}
          {oncanvaschange}
          {onresizesplit}
          {onresizestate}
          {onopenmanifestmanager}
          {onviewportchange}
        />
      </div>
      {#if index < node.children.length - 1}
        <!-- WAI-ARIA Window Splitter pattern uses focusable role="separator" -->
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <div
          class="workspace-splitter workspace-splitter--column"
          class:workspace-splitter--dragging={draggingIndex === index}
          role="separator"
          tabindex="0"
          aria-orientation="vertical"
          aria-label={$t('workspace.resizeColumns')}
          aria-valuemin={10}
          aria-valuemax={90}
          aria-valuenow={Math.round(sizesForNode(node)[index] ?? 50)}
          title={$t('workspace.window.resetSplit')}
          onpointerdown={(event) => beginResize(event, index)}
          ondblclick={() => resetSplitPair(index)}
          onkeydown={(event) => resizeWithKeyboard(event, index)}
        >
          <span class="workspace-splitter__grip" aria-hidden="true"></span>
        </div>
      {/if}
    {/each}
  </div>
{:else}
  <WorkspaceWindow
    windowNode={node}
    windowNumber={startIndex}
    isActive={node.id === activeWindowId}
    totalWindows={resolvedTotalWindows}
    {syncedViewport}
    {onfocuswindow}
    {onmovewindow}
    {onclosewindow}
    {onsplitwindow}
    {onmaximizewindow}
    {onloadmanifest}
    {oncanvaschange}
    {onopenmanifestmanager}
    {onviewportchange}
  />
{/if}

<style>
  .workspace-grid {
    display: flex;
    width: 100%;
    height: 100%;
    min-height: 0;
  }

  .workspace-grid--row {
    flex-direction: column;
  }

  .workspace-grid--column {
    flex-direction: row;
  }

  .workspace-grid__pane {
    display: flex;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }

  .workspace-splitter {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 10px;
    touch-action: none;
    user-select: none;
    z-index: 4;
  }

  .workspace-splitter::before {
    content: '';
    position: absolute;
    background: var(--viewer-panel-border, rgba(255, 255, 255, 0.09));
    transition: background-color 140ms ease, width 140ms ease, height 140ms ease;
  }

  .workspace-splitter--column {
    cursor: col-resize;
  }

  .workspace-splitter--column::before {
    top: 0;
    bottom: 0;
    left: 50%;
    width: 1px;
    transform: translateX(-50%);
  }

  .workspace-splitter--row {
    cursor: row-resize;
  }

  .workspace-splitter--row::before {
    left: 0;
    right: 0;
    top: 50%;
    height: 1px;
    transform: translateY(-50%);
  }

  .workspace-splitter__grip {
    position: relative;
    z-index: 1;
    border-radius: 999px;
    background: var(--viewer-muted, #93a0b0);
    opacity: 0.45;
    transition: opacity 140ms ease, background-color 140ms ease, transform 140ms ease;
  }

  .workspace-splitter--column .workspace-splitter__grip {
    width: 4px;
    height: 30px;
  }

  .workspace-splitter--row .workspace-splitter__grip {
    width: 30px;
    height: 4px;
  }

  .workspace-splitter:hover::before,
  .workspace-splitter:focus-visible::before,
  .workspace-splitter--dragging::before {
    background: var(--viewer-accent-2, #5cc2eb);
  }

  .workspace-splitter--column:hover::before,
  .workspace-splitter--column:focus-visible::before,
  .workspace-splitter--column.workspace-splitter--dragging::before {
    width: 2px;
  }

  .workspace-splitter--row:hover::before,
  .workspace-splitter--row:focus-visible::before,
  .workspace-splitter--row.workspace-splitter--dragging::before {
    height: 2px;
  }

  .workspace-splitter:hover .workspace-splitter__grip,
  .workspace-splitter:focus-visible .workspace-splitter__grip,
  .workspace-splitter--dragging .workspace-splitter__grip {
    opacity: 1;
    background: var(--viewer-accent-2, #5cc2eb);
    transform: scale(1.1);
  }

  @media (prefers-reduced-motion: reduce) {
    .workspace-splitter::before,
    .workspace-splitter__grip {
      transition: none;
    }
  }
</style>
