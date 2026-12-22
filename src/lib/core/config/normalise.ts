import type { ViewerAVConfig, ViewerAVModeConfig, ViewerConfig } from '../types/config';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * General (non-AV) viewer options. Typed against `ViewerConfig` so adding a new
 * top-level option without listing it here is a compile error rather than a
 * silent misroute into the AV player config.
 */
const GENERAL_VIEWER_KEYS = {
  language: true,
  theme: true,
  showHeader: true,
  header: true,
  showThumbnails: true,
  thumbnails: true,
  showCollection: true,
  collection: true,
  showMetadata: true,
  showSearch: true,
  showAnnotations: true,
  annotations: true,
  showTools: true,
  showLayers: true,
  showSettings: true,
  plugins: true,
  sidebar: true,
  osd: true,
  osdConfig: true,
  modelConfig: true,
  pdf: true,
  initialCanvasIndex: true,
  initialLayoutMode: true,
  initialRotation: true,
  initialViewBox: true,
} as const satisfies Record<keyof Omit<ViewerConfig, 'av'>, true>;

const isGeneralViewerKey = (key: string): key is keyof typeof GENERAL_VIEWER_KEYS =>
  Object.prototype.hasOwnProperty.call(GENERAL_VIEWER_KEYS, key);

/**
 * Translate the flat `mode="av"` config into the internal `ViewerConfig` shape:
 * general options stay at the top level and everything else moves into `av`.
 * The layout defaults to `'stacked'`; `'sidebar'` is not available in `av` mode.
 */
export const toAVModeViewerConfig = (
  value?: ViewerAVModeConfig | ViewerConfig | null,
): ViewerConfig => {
  if (!isRecord(value)) return { av: { layout: 'stacked' } };
  const general: Record<string, unknown> = {};
  const flatAV: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (key === 'av') continue;
    if (isGeneralViewerKey(key)) general[key] = entry;
    else flatAV[key] = entry;
  }
  const nested = isRecord(value.av) ? (value.av as ViewerAVConfig) : {};
  const av = { ...nested, ...flatAV } as ViewerAVConfig;
  if (av.layout !== 'split' && av.layout !== 'stacked') av.layout = 'stacked';
  return { ...(general as ViewerConfig), av };
};

export const parseViewerConfig = (
  value: string | ViewerConfig | ViewerAVModeConfig | undefined,
  onError?: (error: unknown) => void,
): ViewerConfig | undefined => {
  if (!value) return undefined;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as ViewerConfig;
    } catch (error) {
      onError?.(error);
      return undefined;
    }
  }
  /* A flat `av`-mode config passes through as-is; `Viewer` translates it. */
  return value as ViewerConfig;
};

export const normaliseViewerConfig = (
  value?: ViewerConfig | null,
): ViewerConfig => {
  if (!isRecord(value)) return {};
  if (value.plugins === undefined) return value as ViewerConfig;
  if (!isRecord(value.plugins)) {
    return { ...(value as ViewerConfig), plugins: {} };
  }
  return value as ViewerConfig;
};
