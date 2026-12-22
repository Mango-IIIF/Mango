import type { AVPlayerConfig } from '@mango-iiif/av/core';

/**
 * Presentation layout used when viewing audio or video manifests:
 * - `'sidebar'` (default): standard Mango navigation rail and slide-out panels.
 * - `'split'`: read-only two-column view with the player on the left and a tabbed panel
 *   (Transcript, Chapters, Annotations, Search, Metadata, Collection) on the right.
 * - `'stacked'`: read-only single-column view with the player on top and the tabbed panel underneath.
 */
export type ViewerAVLayout = 'sidebar' | 'split' | 'stacked';

export type ViewerAVPanelsConfig = NonNullable<AVPlayerConfig['panels']> & {
  /** Include the IIIF Content Search tab in AV layouts. Defaults to `false` (opt-in) because Transcript provides inline search. */
  search?: boolean;
  collection?: boolean;
};

export type ViewerAVConfig = Omit<AVPlayerConfig, 'panels'> & {
  layout?: ViewerAVLayout;
  /** Show the cover artwork / title header above the audio player controls. Defaults to `true`. */
  showAudioArtwork?: boolean;
  /**
   * Height behaviour for audio canvases in `split` and `stacked` layouts:
   * - `'auto'`: size the viewer to its audio controls, optional artwork, tab bar,
   *   and open tab panel (scrolling past `maxPanelHeight`).
   * - `'fill'` (default): fill the host element's height.
   */
  height?: 'auto' | 'fill';
  /**
   * Maximum height for an open AV panel when `av.height` is `'auto'` (or `--mango-viewer-height: auto` on audio).
   * Accepts a CSS length string (e.g. `'480px'`) or pixel number. Defaults to `'480px'`.
   */
  maxPanelHeight?: string | number;
  /** Control which tabs appear in the AV panel. Empty tabs are automatically hidden. */
  panels?: ViewerAVPanelsConfig;
};

/**
 * Config accepted when the viewer runs in `mode="av"`. AV options sit at the top
 * level beside the general viewer options instead of under `av`:
 *
 * ```json
 * { "theme": "light", "layout": "stacked", "height": "auto",
 *   "panels": { "metadata": false }, "showAudioArtwork": false }
 * ```
 *
 * Any key that is not a general `ViewerConfig` option is treated as an AV option,
 * so every `@mango-iiif/av` player option works here too. A nested `av` object is
 * still accepted; top-level keys win where both are given.
 */
export type ViewerAVModeConfig = Omit<ViewerConfig, 'av'> &
  Omit<ViewerAVConfig, 'layout'> & {
    /** Defaults to `'stacked'` in `av` mode. */
    layout?: Exclude<ViewerAVLayout, 'sidebar'>;
    av?: ViewerAVConfig;
  };

export type ViewerHeaderConfig = {
  /** Show the entire top bar. Defaults to `true`. */
  visible?: boolean;
  /** Show the Mango brand mark in the top bar. Defaults to `true`. */
  showBrand?: boolean;
  /** Show the manifest title in the top bar. Defaults to `true`. */
  showTitle?: boolean;
  /** Show the fullscreen button in the top bar. Defaults to `true`. */
  showFullscreen?: boolean;
};

export type ViewerConfig = {
  language?: string;
  theme?: 'dark' | 'light' | 'sepia' | 'midnight' | string;
  /** Show the top bar (Mango symbol, manifest title, and fullscreen action). Defaults to `true`. */
  showHeader?: boolean;
  /** Fine-grained top bar visibility options. */
  header?: ViewerHeaderConfig;
  showThumbnails?: boolean;
  /** Where the page thumbnails go: a strip under the toolbar (default) or a sidebar panel. */
  thumbnails?: {
    position?: 'below' | 'sidebar';
  };
  showCollection?: boolean;
  /** Collection navigator options, including `navDate` chronological discovery. */
  collection?: {
    dateDiscovery?: 'collection-only' | 'adaptive' | 'on-demand' | 'all';
    dateDiscoveryLimit?: number;
    sortMode?: 'volume' | 'date';
  };
  showMetadata?: boolean;
  showSearch?: boolean;
  showAnnotations?: boolean;
  annotations?: {
    /**
     * Opt-in fetching of external annotation CSS stylesheets referenced via `stylesheet`
     * (e.g. Cookbook 0045). Fetched CSS is always parsed through Mango's allowlisted
     * parser and never injected as a DOM `<link>` or `<style>`. Defaults to `false`.
     */
    loadExternalStylesheets?: boolean;
  };
  showTools?: boolean;
  showLayers?: boolean;
  showSettings?: boolean;
  plugins?: Record<string, unknown>;
  sidebar?: {
    enabled?: boolean;
    open?: boolean;
    activePanel?: string;
    position?: 'left' | 'right';
  };
  osd?: {
    preserveViewport?: boolean; // If true, maintains viewport state across canvas changes
    showNavigator?: boolean;
    showRotationControl?: boolean;
    clickToZoomEnabled?: boolean;
  };
  /** Raw OpenSeadragon options. Viewer-managed element and tile sources are ignored. */
  osdConfig?: Record<string, unknown>;
  /** Raw attributes/properties applied to the @google/model-viewer element. */
  modelConfig?: Record<string, unknown>;
  pdf?: {
    page?: number;
  };
  /** Audio/video player, layout, controls, transcript, request, and playback options. */
  av?: ViewerAVConfig;
  initialCanvasIndex?: number;
  initialLayoutMode?: 'single' | 'two-page' | 'continuous' | 'gallery';
  initialRotation?: number;
  initialViewBox?: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
};
