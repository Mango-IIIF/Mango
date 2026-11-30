export type ViewBox = {
  x: number;
  y: number;
  w: number;
  h: number;
};

/** Intrinsic pixel dimensions of the media currently open in the viewer. */
export type ContentSize = {
  width: number;
  height: number;
};

export type ViewerStateSnapshot = {
  manifestId: string;
  canvasId: string | null;
  canvasIndex: number;
  canvasLabel?: string;
  canvases: { id: string; label?: string; index: number }[];
  mediaType: 'image' | 'video' | 'audio' | 'pdf' | 'model' | null;
  viewBox: ViewBox | null;
  zoom: number;
  searchQuery: string;
  annotationCount: number;
  layerOpacities?: Record<string, number>;
};
/**
 * - `'viewer'` (default): full viewer chrome for any media type.
 * - `'workspace'`: multi-pane comparison workspace.
 * - `'av'`: standalone audio/video player. The AV layout is used from the first
 *   paint (no sidebar while the manifest loads) and AV options are read from the
 *   top level of `config` (see `ViewerAVModeConfig`).
 */
export type ViewerMode = 'viewer' | 'workspace' | 'av';
