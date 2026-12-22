import {
  AVPlayerController,
  type AVCanvas,
  type AVManifest,
  type AVPlayerConfig,
  type JsonObject,
  type MediaSource as AVMediaSource,
} from '@mango-iiif/av/core';
import { get, writable, type Readable } from 'svelte/store';
import type { ViewerConfig } from '../../core/types/config';
import type { MediaSource } from '../../iiif/mediaResolver';
import { resolvePlaceholderCanvasImage } from '../iiif/thumbnails';
import type { ViewerStateStores } from '../state/viewerState';

export type ViewerAV = {
  controller: AVPlayerController;
  manifest: Readable<AVManifest | undefined>;
  error: Readable<Error | undefined>;
  load: (input: JsonObject | string) => Promise<AVManifest | undefined>;
  reset: () => void;
  destroy: () => void;
};

const preferredLanguages = (config?: ViewerConfig): string[] => {
  if (config?.av?.preferredLanguages?.length) {
    return config.av.preferredLanguages;
  }
  const configured = config?.language?.trim();
  const browserLanguage =
    typeof navigator !== 'undefined' ? navigator.language?.trim() : undefined;
  return Array.from(
    new Set([configured, browserLanguage, 'en', 'none'].filter(Boolean) as string[]),
  );
};

const avConfig = (config?: ViewerConfig): AVPlayerConfig => {
  const {
    layout: _layout,
    showAudioArtwork: _showAudioArtwork,
    height: _height,
    maxPanelHeight: _maxPanelHeight,
    ...playerConfig
  } = config?.av ?? {};
  void _layout;
  void _showAudioArtwork;
  void _height;
  void _maxPanelHeight;
  return {
    ...playerConfig,
    controls: {
      navigation: false,
      autoAdvance: false,
      ...playerConfig.controls,
    },
    audioArt: {
      captions: 'context',
      show: config?.av?.showAudioArtwork !== false,
      ...playerConfig.audioArt,
    },
    preferredLanguages: preferredLanguages(config),
  };
};

const isTranscriptRendering = (id: string, format?: string): boolean => {
  const normalizedFormat = format?.toLowerCase() ?? '';
  const pathname = id.toLowerCase().split(/[?#]/)[0] ?? '';
  return (
    normalizedFormat.startsWith('text/') ||
    normalizedFormat === 'application/json' ||
    /\.(?:vtt|srt|txt|json)$/.test(pathname)
  );
};

/**
 * Deduplicate transcripts with identical `src` URLs (protects against older
 * `@mango-iiif/av` releases and manifests that expose the same VTT in both
 * `annotations` and `rendering`) and include any text Canvas renderings that
 * are not already represented.
 */
const includeRenderingTranscripts = (manifest: AVManifest): void => {
  for (const canvas of manifest.canvases) {
    const unique: typeof canvas.transcripts = [];
    const knownIds = new Set<string>();
    const knownSrcs = new Set<string>();

    for (const transcript of canvas.transcripts) {
      if (knownIds.has(transcript.id)) continue;
      if (transcript.src && knownSrcs.has(transcript.src)) {
        const existing = unique.find((item) => item.src === transcript.src);
        if (existing) {
          if (!existing.language && transcript.language) {
            existing.language = transcript.language;
          }
          if (!existing.format && transcript.format) {
            existing.format = transcript.format;
          }
        }
        continue;
      }
      unique.push(transcript);
      knownIds.add(transcript.id);
      if (transcript.src) knownSrcs.add(transcript.src);
    }

    canvas.transcripts = unique;

    for (const rendering of canvas.rendering) {
      if (
        knownIds.has(rendering.id) ||
        knownSrcs.has(rendering.id) ||
        !isTranscriptRendering(rendering.id, rendering.format)
      ) {
        continue;
      }
      canvas.transcripts.push({
        id: rendering.id,
        src: rendering.id,
        label: rendering.label,
        ...(rendering.format ? { format: rendering.format } : {}),
        machineGenerated: false,
      });
      knownIds.add(rendering.id);
      knownSrcs.add(rendering.id);
    }
  }
};

export const toViewerMediaSource = (
  source: AVMediaSource,
  canvas: AVCanvas,
): MediaSource => ({
  type: source.kind,
  id: source.id,
  src: source.src,
  ...(source.format ? { format: source.format } : {}),
  ...(source.width != null ? { width: source.width } : {}),
  ...(source.height != null ? { height: source.height } : {}),
  ...((source.duration ?? canvas.duration) != null
    ? { duration: source.duration ?? canvas.duration }
    : {}),
  ...(canvas.poster ? { poster: canvas.poster } : {}),
  ...(source.label ? { label: source.label } : {}),
});

export const createViewerAV = (state: ViewerStateStores): ViewerAV => {
  const controller = new AVPlayerController(avConfig(get(state.config)));
  const manifestStore = writable<AVManifest | undefined>(undefined);
  const errorStore = writable<Error | undefined>(undefined);
  const unsubscribers: Array<() => void> = [];
  let loadToken = 0;
  let destroyed = false;
  // While a manifest is loading the controller announces the canvas it starts
  // on, which is always the first one. The viewer's own selection is
  // authoritative at that point — it may come from config.initialCanvasIndex, a
  // deep link, or an early setCanvasByIndex, none of which the controller knows
  // about — so those announcements must not be adopted.
  let loadingManifest = false;

  unsubscribers.push(
    state.config.subscribe((config) => controller.configure(avConfig(config))),
  );

  unsubscribers.push(
    state.selectedCanvasIndex.subscribe((index) => {
      const manifest = controller.manifest;
      if (!manifest || index < 0 || index >= manifest.canvases.length) return;
      if (controller.state.canvasIndex !== index) {
        controller.selectCanvas(index);
      }
    }),
  );

  unsubscribers.push(
    state.selectedMediaIndex.subscribe((index) => {
      const canvas = controller.canvas;
      if (!canvas || index < 0 || index >= canvas.sources.length) return;
      if (controller.state.sourceIndex !== index) {
        controller.selectSource(index);
      }
    }),
  );

  unsubscribers.push(
    controller.on('av-ready', ({ detail }) => {
      manifestStore.set(detail.manifest);
      errorStore.set(undefined);
    }),
    controller.on('av-error', ({ detail }) => errorStore.set(detail.error)),
    controller.on('av-canvaschange', ({ detail }) => {
      if (loadingManifest) return;
      if (get(state.selectedCanvasIndex) !== detail.canvasIndex) {
        state.selectedCanvasIndex.set(detail.canvasIndex);
      }
    }),
    controller.on('av-sourcechange', ({ detail }) => {
      if (get(state.selectedMediaIndex) !== detail.sourceIndex) {
        state.selectedMediaIndex.set(detail.sourceIndex);
      }
    }),
  );

  const load = async (input: JsonObject | string): Promise<AVManifest | undefined> => {
    const token = ++loadToken;
    // AV data is scoped to a single manifest. Clear it before normalization so
    // chapters, transcripts, and sources from the previous manifest cannot
    // remain visible while the next manifest loads or if that load fails.
    manifestStore.set(undefined);
    errorStore.set(undefined);
    // Read the viewer's canvas before the load: the controller emits its own
    // canvas selection while loading, and reading afterwards would see that
    // rather than what the embedder asked for.
    const selectedCanvasIndex = get(state.selectedCanvasIndex);
    loadingManifest = true;
    try {
      const manifest = await controller.load(input);
      includeRenderingTranscripts(manifest);
      if (input && typeof input === 'object') {
        manifest.canvases.forEach((canvas, idx) => {
          if (!canvas.poster) {
            const placeholder = resolvePlaceholderCanvasImage(input, canvas.id, idx);
            if (placeholder) canvas.poster = placeholder;
          }
        });
      }
      if (destroyed || token !== loadToken) return undefined;
      manifestStore.set(manifest);

      if (
        selectedCanvasIndex > 0 &&
        selectedCanvasIndex < manifest.canvases.length &&
        controller.state.canvasIndex !== selectedCanvasIndex
      ) {
        controller.selectCanvas(selectedCanvasIndex);
      }
      return manifest;
    } catch (error) {
      if (destroyed || token !== loadToken) return undefined;
      const resolved = error instanceof Error ? error : new Error(String(error));
      errorStore.set(resolved);
      return undefined;
    } finally {
      loadingManifest = false;
    }
  };

  const destroy = () => {
    destroyed = true;
    loadToken += 1;
    for (const unsubscribe of unsubscribers) unsubscribe();
    controller.destroy();
  };

  const reset = () => {
    // Invalidate in-flight normalization and stop media owned by the resource
    // being left. This also covers transitions to Collections, which never call
    // the AV loader themselves.
    loadToken += 1;
    controller.stop();
    manifestStore.set(undefined);
    errorStore.set(undefined);
  };

  return {
    controller,
    manifest: manifestStore,
    error: errorStore,
    load,
    reset,
    destroy,
  };
};
