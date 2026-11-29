<script lang="ts" module>
  import type { RendererCapabilities } from '../core/types/renderer';

  export const capabilities: RendererCapabilities = {
    supportsZoom: false,
    supportsFilters: false,
    supportsPan: false,
    supportsViewBox: false,
    supportsRotation: false,
    isInteractive: true,
  };
</script>

<script lang="ts">
  import '@mango-iiif/av/player';
  import type {
    AVPlayerController,
    MangoAVPlayerElement,
  } from '@mango-iiif/av';
  import type { ViewerAVConfig } from '../core/types/config';
  import type { MediaSource } from '../iiif/mediaResolver';

  interface Props {
    controller: AVPlayerController;
    source?: MediaSource;
    avConfig?: ViewerAVConfig;
    onmediaplay?: (payload: { time: number }) => void;
    onmediapause?: (payload: { time: number }) => void;
    onmediatimeupdate?: (payload: { time: number; duration?: number }) => void;
    onmediaseek?: (payload: { from: number; to: number }) => void;
    onmediasegmentend?: () => void;
  }

  let {
    controller,
    source = undefined,
    avConfig = undefined,
    onmediaplay,
    onmediapause,
    onmediatimeupdate,
    onmediaseek,
    onmediasegmentend,
  }: Props = $props();

  let playerElement: MangoAVPlayerElement | null = $state(null);
  let segment: { start: number; end: number } | null = null;
  let segmentEnded = false;

  const showAudioArtwork = $derived(avConfig?.showAudioArtwork !== false);

  const VIEWER_STYLE_ID = 'mango-av-viewer-styles';

  const buildViewerStyles = (showCover: boolean): string => `
    .player {
      height: 100%;
      min-height: 0;
      gap: 0;
    }
    .player[data-kind='video'] {
      justify-content: center;
      background: #000;
    }
    .player[data-kind='video'] .stage {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
      min-height: 0;
      background: #000;
    }
    .player[data-kind='video'] .ramp {
      container-type: size;
      display: grid;
      place-items: center;
      width: 100%;
      height: 100%;
      min-height: 0;
      background: #000;
    }
    .player[data-kind='video'] .ramp > * {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
    }
    .player[data-kind='video'] .ramp .video-js,
    .player[data-kind='video'] .ramp .video-js.vjs-fluid {
      width: 100cqw !important;
      height: 100cqh !important;
      max-width: 100cqw;
      max-height: 100cqh;
      min-height: 0;
      margin-inline: auto;
      padding-top: 0 !important;
      aspect-ratio: auto;
    }
    .player[data-kind='video'] .ramp .video-js video,
    .player[data-kind='video'] .ramp .video-js .vjs-poster,
    .player[data-kind='video'] .ramp .video-js .vjs-poster img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .player[data-kind='audio'] {
      height: auto;
    }
    .player[data-kind='audio'] .stage {
      display: flex;
      flex-direction: column;
      width: 100%;
    }
    ${
      showCover
        ? ''
        : `
    .player[data-kind='audio'] .cover {
      display: none;
    }
    .player[data-kind='audio'] .ramp .vjs-control-bar {
      border-radius: var(--mango-av-radius);
    }`
    }
    .ramp .vjs-control-bar {
      flex-wrap: nowrap;
      align-items: center;
    }
    .ramp .vjs-control-bar .vjs-volume-panel {
      flex: 0 0 auto;
    }
    media-controller:not([audio]) {
      aspect-ratio: var(
        --mango-viewer-av-player-aspect-ratio,
        var(--mango-av-player-aspect-ratio)
      );
      width: min(
        100%,
        var(--mango-viewer-av-player-max-width, 100%)
      );
      margin-inline: auto;
      height: 100%;
    }
    media-controller[audio] {
      height: 100%;
      min-height: 0;
    }
    .audio-art {
      aspect-ratio: var(--mango-viewer-audio-art-aspect-ratio, 16 / 7);
      min-height: var(--mango-viewer-audio-art-min-height, 0);
      box-sizing: border-box;
    }
    media-controller[audio] .audio-art {
      aspect-ratio: auto;
      height: calc(100% - 44px);
    }
    @media (max-width: 480px) {
      media-controller {
        width: 100%;
        max-width: 100%;
        min-width: 0;
      }
      media-control-bar {
        width: 100%;
        max-width: 100%;
        min-width: 0;
        overflow: hidden;
      }
      media-time-range {
        flex: 1 1 48px;
        min-width: 48px;
      }
      media-seek-backward-button,
      media-seek-forward-button,
      media-volume-range,
      media-playback-rate-menu-button {
        display: none;
      }
    }
  `;

  const applyViewerStyles = (element: MangoAVPlayerElement, showCover: boolean): void => {
    const root = element.shadowRoot;
    if (!root) return;
    const css = buildViewerStyles(showCover);
    let style = root.getElementById(VIEWER_STYLE_ID) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement('style');
      style.id = VIEWER_STYLE_ID;
      style.textContent = css;
      root.append(style);
    } else if (style.textContent !== css) {
      style.textContent = css;
    }
  };

  $effect(() => {
    const element = playerElement;
    if (!element) return;
    element.controller = controller;
    // @mango-iiif/av 0.2.0 renders an already-loaded controller without
    // resolving its media URL. A no-op configuration event runs the package's
    // public source-resolution path until that lifecycle bug is fixed upstream.
    if (controller.manifest) controller.configure({});
    applyViewerStyles(element, showAudioArtwork);

    const observer = new MutationObserver(() => applyViewerStyles(element, showAudioArtwork));
    if (element.shadowRoot) {
      observer.observe(element.shadowRoot, { childList: true, subtree: true });
    }
    return () => observer.disconnect();
  });

  $effect(() => {
    const element = playerElement;
    const showCover = showAudioArtwork;
    if (!element) return;
    applyViewerStyles(element, showCover);
  });

  $effect(() => {
    const activeController = controller;
    const unsubscribers = [
      activeController.on('av-play', ({ detail }) => {
        segmentEnded = false;
        onmediaplay?.({ time: detail.time });
      }),
      activeController.on('av-pause', ({ detail }) => {
        onmediapause?.({ time: detail.time });
      }),
      activeController.on('av-timeupdate', ({ detail }) => {
        onmediatimeupdate?.({ time: detail.time, duration: detail.duration });
        if (!segment || segmentEnded || detail.time < segment.end) return;
        segmentEnded = true;
        activeController.pause();
        onmediasegmentend?.();
      }),
      activeController.on('av-seek', ({ detail }) => {
        segmentEnded = false;
        onmediaseek?.({ from: detail.from, to: detail.to });
      }),
      activeController.on('av-canvaschange', () => {
        segment = null;
        segmentEnded = false;
      }),
    ];
    return () => {
      for (const unsubscribe of unsubscribers) unsubscribe();
    };
  });

  export const start = (): void => {
    const startTime = segment?.start ?? controller.source?.segment?.start ?? 0;
    controller.seekTo(startTime);
    void controller.play();
  };

  export const play = (): void => {
    void controller.play();
  };

  export const pause = (): void => controller.pause();

  export const stop = (): void => controller.stop();

  export const seekBy = (delta: number): void => controller.seekBy(delta);

  export const seekTo = (time: number): void => controller.seekTo(time);

  export const setMediaSegment = (start: number, end: number): void => {
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return;
    segment = { start, end };
    segmentEnded = false;
    controller.seekTo(start);
  };
</script>

<div
  class="av-renderer"
  class:av-renderer--video={source?.type === 'video'}
  class:av-renderer--audio={source?.type === 'audio'}
  class:av-renderer--audio-compact={source?.type === 'audio' && !showAudioArtwork}
>
  <mango-av-player bind:this={playerElement}></mango-av-player>
</div>

<style>
  .av-renderer {
    box-sizing: border-box;
    container-type: size;
    display: grid;
    height: 100%;
    min-height: 0;
    width: 100%;
    place-items: stretch;
  }

  .av-renderer--audio {
    container-type: inline-size;
    height: auto;
    align-content: start;
  }

  mango-av-player {
    display: block;
    height: 100%;
    min-height: 0;
    width: 100%;
    --mango-av-accent: var(--viewer-accent, #e07a3f);
    --mango-av-accent-contrast: #fff;
    /*
     * The audio artwork visualizer takes its own colour and strength rather
     * than following `--mango-av-accent` alone. The artwork panel keeps the AV
     * package's near-black backdrop in every theme, so the pulse runs on the
     * brighter `--viewer-accent-2` — the primary accent is a fill colour chosen
     * to carry white text, and it reads as muted against that backdrop.
     * Embedders retune both through the `--mango-viewer-av-visualizer-*`
     * variables, which nothing inside the viewer reassigns and which therefore
     * inherit from the host element.
     */
    --mango-av-visualizer-color: var(
      --mango-viewer-av-visualizer-color,
      var(--viewer-accent-2, #2ac7ff)
    );
    --mango-av-visualizer-intensity: var(--mango-viewer-av-visualizer-intensity, 1);
    --mango-av-background: var(--viewer-stage, #111720);
    --mango-av-surface: var(--viewer-panel, #121922);
    --mango-av-text: var(--viewer-text, #e8edf4);
    --mango-av-muted: var(--viewer-muted, #9aa6b2);
    --mango-av-border: var(--viewer-panel-border, rgba(255, 255, 255, 0.12));
    --mango-av-radius: var(--mango-viewer-media-radius, var(--viewer-chrome-radius, 0));
    --media-primary-color: var(--viewer-text, #e8edf4);
    --media-secondary-color: var(--viewer-stage, #111720);
  }

  .av-renderer--audio mango-av-player {
    height: auto;
  }

  .av-renderer--video {
    background: #000;
    place-items: center;
  }

  .av-renderer--video mango-av-player {
    height: 100%;
  }
</style>
