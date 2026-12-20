<script lang="ts">
  import { Info, MessageSquareText, Monitor, Search } from '@lucide/svelte';
  import { manifestsStore } from '../../core/state/manifests';
  import type { ViewerConfig } from '../../core/types/config';
  import type { ViewerPlugin } from '../../core/types/plugin';
  import type { WorkspaceLayoutPreset } from '../../core/types/workspace';
  import { resolveViewerTheme, type ViewerTheme } from '../../core/themes';
  import '../../core/themes.css';
  import GridContainer, { type SyncedViewportSignal } from './GridContainer.svelte';
  import CurtainCompareView from './CurtainCompareView.svelte';
  import CompareToolbar from './CompareToolbar.svelte';
  import SettingsPopover from './SettingsPopover.svelte';
  import { WorkspaceStore } from './workspaceStore.svelte';
  import ManifestManager from './ManifestManager.svelte';
  import iiifIcon from './iiif_bw.svg';
  import { setLocale, t } from '../../core/i18n';

  interface Props {
    manifestId?: string;
    config?: ViewerConfig | undefined;
    plugins?: ViewerPlugin[];
  }

  type SidebarTool = 'viewport' | 'metadata' | 'search' | 'annotations' | 'iiif';

  let { manifestId = '', config = undefined, plugins: _plugins = [] }: Props = $props();

  const createInitialWorkspace = () => new WorkspaceStore(manifestId);
  const initialLocale = () => (config?.language ?? 'en').toLowerCase();
  const initialTheme = (): ViewerTheme => resolveViewerTheme(config?.theme);
  const workspace = createInitialWorkspace();
  let theme = $state<ViewerTheme>(initialTheme());
  let locale = $state(initialLocale());
  let activeLayout = $state<WorkspaceLayoutPreset>('1x1');
  let activeTool = $state<SidebarTool>('viewport');
  let syncZoom = $state(false);
  let syncPages = $state(false);
  let syncedViewport = $state<SyncedViewportSignal | null>(null);
  let syncSeq = 0;
  let splitReadout = $state('');

  const isMultiView = $derived(activeLayout !== '1x1');
  const iiifPanelOpen = $derived(activeTool === 'iiif');
  const drawerOpen = $derived(activeTool !== 'iiif');

  const activeWindowIndex = $derived.by(() => {
    const idx = workspace.windows.findIndex((win) => win.id === workspace.activeWindowId);
    return idx >= 0 ? idx + 1 : 1;
  });

  const handleLayoutChange = (layout: WorkspaceLayoutPreset) => {
    activeLayout = layout;
    workspace.setLayoutPreset(layout);
  };

  const activeManifestEntry = $derived.by(() => {
    const active = workspace.activeWindow;
    if (!active?.manifestId) return null;
    return $manifestsStore[active.manifestId] ?? null;
  });

  const activeManifestTitle = $derived(
    activeManifestEntry?.label ??
      workspace.activeWindow?.manifestId ??
      'No manifest loaded',
  );
  const activeCanvasCount = $derived(activeManifestEntry?.canvases?.length ?? 0);
  const activeCanvasIndex = $derived((workspace.activeWindow?.canvasIndex ?? 0) + 1);

  const activateTool = (tool: SidebarTool) => {
    activeTool = activeTool === tool && tool !== 'viewport' ? 'viewport' : tool;
  };

  const handleCanvasChange = (detail: { id: string; canvasIndex: number }) => {
    const prev = workspace.findWindow(detail.id)?.canvasIndex ?? 0;
    const delta = detail.canvasIndex - prev;
    workspace.setWindowCanvasIndex(detail.id, detail.canvasIndex);
    if (syncPages && delta !== 0) {
      workspace.stepOtherWindows(detail.id, delta, (id) => {
        const entry = $manifestsStore[id];
        return Math.max(0, (entry?.canvases?.length ?? 1) - 1);
      });
    }
  };

  const handleViewportChange = (detail: {
    id: string;
    normalized: { x: number; y: number; w: number; h: number };
  }) => {
    if (!syncZoom) return;
    syncedViewport = {
      sourceId: detail.id,
      normalized: detail.normalized,
      seq: ++syncSeq,
    };
  };

  $effect(() => setLocale(locale));
</script>

<div class="viewer workspace" data-theme={theme} data-locale={locale}>
  <aside class="workspace-rail" aria-label={$t('workspace.sidebar.workspaceTools')}>
    <div class="workspace-rail__top">
      <button
        class="workspace-rail__button"
        class:workspace-rail__button--active={activeTool === 'viewport'}
        type="button"
        aria-label={$t('workspace.activeViewport')}
        title={$t('workspace.activeViewport')}
        onclick={() => activateTool('viewport')}
      >
        <Monitor size={19} />
      </button>
      <button
        class="workspace-rail__button"
        class:workspace-rail__button--active={activeTool === 'metadata'}
        type="button"
        aria-label={$t('viewer.panels.metadata.title')}
        title={$t('viewer.panels.metadata.title')}
        onclick={() => activateTool('metadata')}
      >
        <Info size={19} />
      </button>
      <button
        class="workspace-rail__button"
        class:workspace-rail__button--active={activeTool === 'search'}
        type="button"
        aria-label={$t('viewer.panels.search.title')}
        title={$t('viewer.panels.search.title')}
        onclick={() => activateTool('search')}
      >
        <Search size={19} />
      </button>
      <button
        class="workspace-rail__button"
        class:workspace-rail__button--active={activeTool === 'annotations'}
        type="button"
        aria-label={$t('viewer.panels.annotations.title')}
        title={$t('viewer.panels.annotations.title')}
        onclick={() => activateTool('annotations')}
      >
        <MessageSquareText size={19} />
      </button>
    </div>

    <div class="workspace-rail__bottom">
      <button
        class="workspace-rail__button workspace-rail__button--iiif"
        class:workspace-rail__button--active={iiifPanelOpen}
        type="button"
        aria-label={$t('workspace.sidebar.manageIiif')}
        title={$t('workspace.sidebar.manageIiif')}
        onclick={() => activateTool('iiif')}
      >
        <img src={iiifIcon} alt="" />
      </button>
      <SettingsPopover
        {activeLayout}
        {theme}
        {locale}
        placement="right"
        onlayoutchange={handleLayoutChange}
        onthemechange={(next) => (theme = next)}
        onlocalechange={(next) => {
          locale = next;
          setLocale(next);
        }}
      />
    </div>
  </aside>

  {#if drawerOpen}
    <aside class="workspace-drawer" aria-label={$t('workspace.details')}>
      <div class="workspace-drawer__header">
        <div>
          <span class="workspace-drawer__eyebrow">{$t('workspace.eyebrow')}</span>
          <h2>
            {activeTool === 'viewport'
              ? $t('workspace.activeViewport')
              : activeTool === 'metadata'
                ? $t('viewer.panels.metadata.title')
                : activeTool === 'search'
                  ? $t('viewer.panels.search.title')
                  : $t('viewer.panels.annotations.title')}
          </h2>
        </div>
        {#if isMultiView}
          <span class="workspace-drawer__pane-pill">
            {$t('workspace.compare.inspectingPane', { number: activeWindowIndex })}
          </span>
        {/if}
      </div>

      {#if activeTool === 'viewport'}
        <div class="workspace-drawer__section">
          <span class="workspace-drawer__label">{$t('workspace.selectedWindow')}</span>
          <strong>{$t('workspace.manifestManager.window', { number: activeWindowIndex })}</strong>
          <p>{activeManifestTitle}</p>
          <span class="workspace-drawer__muted">
            {$t('workspace.canvasPosition', {
              current: activeCanvasIndex,
              total: Math.max(1, activeCanvasCount),
            })}
          </span>
        </div>
        {#if isMultiView}
          <p class="workspace-drawer__notice">
            {$t('workspace.activeViewportHint')}
          </p>
        {/if}
      {:else if activeTool === 'metadata'}
        <div class="workspace-drawer__section">
          <span class="workspace-drawer__label">{$t('workspace.manifest')}</span>
          <strong>{activeManifestTitle}</strong>
          <span class="workspace-drawer__muted">{workspace.activeWindow?.manifestId ?? ''}</span>
          <span class="workspace-drawer__muted">
            {$t('workspace.canvasPosition', {
              current: activeCanvasIndex,
              total: Math.max(1, activeCanvasCount),
            })}
          </span>
        </div>
      {:else if activeTool === 'search'}
        <div class="workspace-drawer__section">
          <span class="workspace-drawer__label">{activeManifestTitle}</span>
          <p>{$t('workspace.searchHint')}</p>
        </div>
      {:else}
        <div class="workspace-drawer__section">
          <span class="workspace-drawer__label">{activeManifestTitle}</span>
          <p>{$t('workspace.annotationsHint')}</p>
        </div>
      {/if}
    </aside>
  {/if}

  <main class="workspace__main">
    {#if isMultiView}
      <CompareToolbar
        {activeLayout}
        {syncZoom}
        {syncPages}
        {splitReadout}
        onlayoutchange={handleLayoutChange}
        onsynczoomtoggle={() => (syncZoom = !syncZoom)}
        onsyncpagestoggle={() => (syncPages = !syncPages)}
        onswappanes={() => workspace.swapPrimaryWindows()}
      />
    {/if}

    <div class="workspace__stage">
      {#if activeLayout === 'curtain' && workspace.windows.length >= 2}
        <CurtainCompareView
          primaryWindow={workspace.windows[0]}
          secondaryWindow={workspace.windows[1]}
          activeWindowId={workspace.activeWindowId}
          onfocuswindow={(id) => workspace.setActiveWindow(id)}
          onloadmanifest={(detail) => {
            workspace.setWindowManifest(detail.id, detail.manifestId);
            workspace.setActiveWindow(detail.id);
          }}
          oncanvaschange={handleCanvasChange}
          onopenmanifestmanager={(id) => {
            workspace.setActiveWindow(id);
            activeTool = 'iiif';
          }}
        />
      {:else}
        <GridContainer
          node={workspace.layout}
          activeWindowId={workspace.activeWindowId}
          {syncedViewport}
          onfocuswindow={(id) => workspace.setActiveWindow(id)}
          onmovewindow={(detail) => workspace.moveWindow(detail.id, detail.direction)}
          onclosewindow={(id) => {
            workspace.closeWindow(id);
            if (workspace.windows.length <= 1) activeLayout = '1x1';
          }}
          onsplitwindow={(detail) => {
            workspace.splitWindow(detail.id, detail.orientation);
            if (activeLayout === '1x1') activeLayout = '1x2';
          }}
          onmaximizewindow={(id) => {
            const win = workspace.findWindow(id);
            if (win) {
              workspace.setActiveWindow(id);
              activeLayout = '1x1';
              workspace.setLayoutPreset('1x1');
              if (win.manifestId) workspace.setWindowManifest(workspace.windows[0].id, win.manifestId);
            }
          }}
          onloadmanifest={(detail) => {
            workspace.setWindowManifest(detail.id, detail.manifestId);
            workspace.setActiveWindow(detail.id);
          }}
          oncanvaschange={handleCanvasChange}
          onresizesplit={(detail) => workspace.updateSplitSizes(detail.targetId, detail.sizes)}
          onresizestate={(detail) => {
            splitReadout = detail.active
              ? `${detail.primaryPercent}% / ${detail.secondaryPercent}%`
              : '';
          }}
          onopenmanifestmanager={(id) => {
            workspace.setActiveWindow(id);
            activeTool = 'iiif';
          }}
          onviewportchange={handleViewportChange}
        />
      {/if}
    </div>
  </main>

  {#if iiifPanelOpen}
    <div class="workspace__manifest-overlay">
      <ManifestManager
        {workspace}
        onclose={() => (activeTool = 'viewport')}
      />
    </div>
  {/if}
</div>

<style>
  .workspace {
    position: relative;
    display: flex;
    width: 100%;
    height: 100%;
    min-height: 0;
    color: var(--viewer-text);
    background: var(--viewer-bg);
    font-family: var(--viewer-font-sans, ui-sans-serif, system-ui, -apple-system, sans-serif);
    overflow: hidden;
    border-width: 1px;
    border-style: solid;
    box-sizing: border-box;
  }

  .workspace-rail {
    position: relative;
    z-index: 30;
    flex: 0 0 56px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 10px 8px;
    border-right: 1px solid var(--viewer-panel-border);
    background: var(--viewer-panel);
  }

  .workspace-rail__top,
  .workspace-rail__bottom {
    display: grid;
    gap: 8px;
  }

  .workspace-rail__button {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: var(--viewer-card-radius, 8px);
    color: var(--viewer-muted);
    background: transparent;
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
  }

  .workspace-rail__button:hover:not(:disabled),
  .workspace-rail__button--active {
    border-color: var(--viewer-accent-2);
    background: color-mix(in srgb, var(--viewer-accent-2) 14%, transparent);
    color: var(--viewer-text);
  }

  .workspace-rail__button--iiif img {
    width: 20px;
    height: 20px;
    filter: invert(1);
  }

  .workspace:is([data-theme='light'], [data-theme='sepia']) .workspace-rail__button--iiif img {
    filter: none;
  }

  .workspace-drawer {
    flex: 0 0 264px;
    min-width: 0;
    padding: 16px;
    border-right: 1px solid var(--viewer-panel-border);
    background: var(--viewer-panel);
    overflow: auto;
  }

  .workspace-drawer__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }

  .workspace-drawer__header h2 {
    margin: 0;
    font-size: 17px;
    font-family: var(--viewer-font-serif, Georgia, serif);
    font-weight: 600;
  }

  .workspace-drawer__pane-pill {
    flex: none;
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid var(--viewer-accent-2);
    background: color-mix(in srgb, var(--viewer-accent-2) 14%, transparent);
    color: var(--viewer-accent-2);
    font-size: 11px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .workspace-drawer__eyebrow,
  .workspace-drawer__label {
    display: block;
    margin-bottom: 4px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--viewer-muted);
  }

  .workspace-drawer__section {
    display: grid;
    gap: 8px;
    margin-top: 16px;
    padding: 12px;
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    border-radius: var(--viewer-card-radius, 8px);
    background: var(--viewer-card-bg);
    overflow-wrap: anywhere;
  }

  .workspace-drawer__section p {
    margin: 0;
    font-size: 12.5px;
    line-height: 1.5;
  }

  .workspace-drawer__muted,
  .workspace-drawer__notice {
    font-size: 12px;
    color: var(--viewer-muted);
  }

  .workspace-drawer__notice {
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: var(--viewer-card-radius, 8px);
    border: 1px solid var(--viewer-panel-border);
    background: var(--viewer-well-bg);
    line-height: 1.45;
  }

  .workspace__main {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    height: 100%;
  }

  .workspace__stage {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    padding: 8px;
  }

  .workspace__manifest-overlay {
    position: absolute;
    z-index: 50;
    inset: 0;
    min-width: 0;
  }

  @media (max-width: 820px) {
    .workspace {
      flex-direction: column;
      height: 100vh;
      height: 100dvh;
      min-height: 100vh;
      min-height: 100dvh;
    }

    .workspace-rail {
      order: 2;
      flex: 0 0 auto;
      flex-direction: row;
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      padding: 6px max(8px, env(safe-area-inset-right)) max(6px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left));
      border-top: 1px solid var(--viewer-panel-border);
      border-right: 0;
      overflow-x: auto;
      overflow-y: hidden;
    }

    .workspace-drawer {
      display: none;
    }

    .workspace-rail__top,
    .workspace-rail__bottom {
      display: flex;
      flex: 0 0 auto;
      gap: 6px;
    }

    .workspace-rail__bottom {
      margin-left: auto;
      padding-left: 8px;
    }

    .workspace-rail__button {
      width: 44px;
      height: 44px;
    }

    .workspace__main {
      order: 1;
      height: auto;
      flex: 1 1 auto;
    }

    .workspace__stage {
      padding: 6px;
    }
  }
</style>
