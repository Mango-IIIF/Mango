import { readable, writable } from 'svelte/store';
import { DEFAULT_IMAGE_FILTERS, type ImageFilters } from '../../../../src/lib/core/types/filters';
import type { WorkspaceLayoutPreset } from '../../../../src/lib/core/types/workspace';
import type { MediaSource, MediaType } from '../../../../src/lib/iiif/mediaResolver';
import type { ViewerContext, ViewerSettingsTheme } from '../../../../src/lib/viewer/context';
import { createViewerState } from '../../../../src/lib/viewer/state/viewerState';

export type MockViewerContextOptions = {
  theme?: ViewerSettingsTheme;
  locale?: string;
  mediaType?: MediaType | null;
  layers?: MediaSource[];
  layout?: WorkspaceLayoutPreset;
  layoutMode?: 'single' | 'two-page' | 'continuous' | 'gallery';
  onThemeChange?: (theme: ViewerSettingsTheme) => void;
  onLocaleChange?: (locale: string) => void;
};

const defaultLayers: MediaSource[] = [
  { id: 'layer-rgb', type: 'image', url: '', label: 'Visible Light (RGB)' },
  { id: 'layer-ir', type: 'image', url: '', label: 'Infrared Reflectogram' },
  { id: 'layer-uv', type: 'image', url: '', label: 'UV Fluorescence' },
];

export const createMockViewerContext = (
  options: MockViewerContextOptions = {},
): ViewerContext => {
  const state = createViewerState({
    layoutMode: options.layoutMode ?? 'single',
  });

  const layers = options.layers ?? defaultLayers;
  let currentLayout: WorkspaceLayoutPreset = options.layout ?? '1x1';
  let currentTheme: ViewerSettingsTheme = options.theme ?? 'dark';
  let currentLocale = options.locale ?? 'en';
  let currentLayoutMode: 'single' | 'two-page' | 'continuous' | 'gallery' =
    options.layoutMode ?? 'single';

  const mediaTypeStore = writable<MediaType | null>(options.mediaType ?? 'image');
  const mediaSourcesStore = writable<MediaSource[]>(layers);

  const controller = {
    updateImageFilter: <K extends keyof ImageFilters>(key: K, value: ImageFilters[K]) => {
      state.imageFilters.update((filters) => ({ ...filters, [key]: value }));
    },
    resetImageFilters: () => {
      state.imageFilters.set({ ...DEFAULT_IMAGE_FILTERS });
    },
    updateLayerOpacity: (id: string, opacity: number) => {
      state.layerOpacities.update((current) => ({ ...current, [id]: opacity }));
    },
    setLayoutMode: (mode: 'single' | 'two-page' | 'continuous' | 'gallery') => {
      currentLayoutMode = mode;
      state.layoutMode.set(mode);
    },
    setCanvasByIndex: (index: number) => {
      state.selectedCanvasIndex.set(index);
    },
    setSearchQuery: (query: string) => {
      state.searchQuery.set(query);
    },
    handleSearchResultClick: () => undefined,
  } as unknown as ViewerContext['controller'];

  const derived = {
    mediaType: mediaTypeStore,
    mediaSources: mediaSourcesStore,
    canvases: readable([]),
    canvasThumbnails: readable([]),
    searchHits: readable([]),
    annotations: readable([]),
    overlayAnnotations: readable([]),
    highlightIds: readable([]),
    allowThumbnails: readable(true),
    allowSearch: readable(true),
    allowMetadata: readable(true),
    allowAnnotations: readable(true),
    allowTools: readable(true),
    allowLayers: readable(true),
    viewingDirection: readable('left-to-right'),
    manifestStructures: readable([]),
    bookChaptersAvailable: readable(false),
    canvasMetadata: readable(null),
  } as unknown as ViewerContext['derived'];

  return {
    state,
    derived,
    controller,
    settings: {
      get layout() {
        return currentLayout;
      },
      set layout(value: WorkspaceLayoutPreset) {
        currentLayout = value;
      },
      get theme() {
        return currentTheme;
      },
      set theme(value: ViewerSettingsTheme) {
        currentTheme = value;
        options.onThemeChange?.(value);
      },
      get locale() {
        return currentLocale;
      },
      set locale(value: string) {
        currentLocale = value;
        options.onLocaleChange?.(value);
      },
      get layoutMode() {
        return currentLayoutMode;
      },
      set layoutMode(value) {
        currentLayoutMode = value;
        state.layoutMode.set(value);
      },
    },
  };
};
