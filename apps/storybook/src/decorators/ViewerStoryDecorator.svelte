<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { setLocale } from '../../../../src/lib/core/i18n';
  import type { ViewerTheme } from '../../../../src/lib/core/themes';
  import type { MediaSource, MediaType } from '../../../../src/lib/iiif/mediaResolver';
  import { setViewerContext } from '../../../../src/lib/viewer/context';
  import { createMockViewerContext } from './mockViewerContext';

  interface Props {
    theme?: ViewerTheme;
    locale?: string;
    width?: string;
    panelMode?: boolean;
    mediaType?: MediaType | null;
    layers?: MediaSource[] | undefined;
    children: Snippet;
  }

  let {
    theme = 'dark',
    locale = 'en',
    width = 'auto',
    panelMode = false,
    mediaType = 'image',
    layers = undefined,
    children,
  }: Props = $props();

  let activeTheme = $state<ViewerTheme>(untrack(() => theme));
  let activeLocale = $state(untrack(() => locale));

  $effect(() => {
    activeTheme = theme;
  });

  $effect(() => {
    activeLocale = locale;
  });

  $effect(() => {
    setLocale(activeLocale);
  });

  const mockContext = createMockViewerContext({
    theme: untrack(() => theme),
    locale: untrack(() => locale),
    mediaType: untrack(() => mediaType),
    layers: untrack(() => layers),
    onThemeChange: (next) => {
      activeTheme = next;
    },
    onLocaleChange: (next) => {
      activeLocale = next;
    },
  });

  setViewerContext(mockContext);
</script>

<div
  class="viewer story-frame"
  class:story-frame--panel={panelMode}
  data-theme={activeTheme}
  style:width={width === 'auto' ? '100%' : width}
>
  {@render children()}
</div>

<style>
  .story-frame {
    box-sizing: border-box;
    max-width: 100%;
    min-height: 80px;
    padding: 16px;
    border: 1px solid var(--viewer-panel-border);
    border-radius: var(--viewer-card-radius, 8px);
    background: var(--viewer-bg);
    color: var(--viewer-text);
    font-family: var(
      --viewer-font-sans,
      ui-sans-serif,
      system-ui,
      -apple-system,
      'Segoe UI',
      Roboto,
      Helvetica,
      Arial,
      sans-serif
    );
    container: mango-viewer / inline-size;
  }

  .story-frame--panel {
    background: var(--viewer-panel);
  }

  .story-frame--panel :global(.panel) {
    display: grid;
    gap: 14px;
    padding: 0;
    border: 0;
    background: transparent;
  }

  .story-frame--panel :global(.panel__header) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 36px;
  }

  .story-frame--panel :global(.panel__title) {
    color: var(--viewer-text);
    font-size: 17px;
    font-family: var(--viewer-font-serif, Georgia, serif);
    font-weight: 600;
  }

  .story-frame--panel :global(.panel__body) {
    color: var(--viewer-text);
    font-size: 12px;
    line-height: 1.48;
  }

  .story-frame--panel :global(.panel__tabs) {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 6px;
    border-radius: var(--viewer-card-radius, 8px);
    border: 1px solid var(--viewer-panel-border);
    background: var(--viewer-well-bg);
  }

  .story-frame--panel :global(.panel__tab) {
    flex: 1 1 auto;
    border: 1px solid transparent;
    border-radius: var(--viewer-control-radius, 6px);
    padding: 6px 10px;
    font-size: 12px;
    font-weight: 600;
    color: var(--viewer-text);
    background: var(--viewer-card-bg);
    cursor: pointer;
  }

  .story-frame--panel :global(.panel__tab--active) {
    border-color: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 68%, transparent);
    background: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 14%, transparent);
  }

  .story-frame--panel :global(.panel__close) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--viewer-close-button-size, 28px);
    height: var(--viewer-close-button-size, 28px);
    border: 1px solid var(--viewer-close-button-border);
    border-radius: var(--viewer-close-button-radius, 6px);
    background: var(--viewer-close-button-bg);
    color: var(--viewer-close-button-color, var(--viewer-text));
    cursor: pointer;
  }
</style>
