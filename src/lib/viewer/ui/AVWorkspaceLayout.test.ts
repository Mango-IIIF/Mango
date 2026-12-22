import { mount, unmount, flushSync } from 'svelte';
import { writable } from 'svelte/store';
import { afterEach, describe, expect, it } from 'vitest';
import type { ViewerConfig } from '../../core/types/config';
import { VIEWER_CONTEXT_KEY } from '../context';
import AVWorkspaceLayout from './AVWorkspaceLayout.svelte';

const mounted: Array<ReturnType<typeof mount>> = [];
const targets: HTMLElement[] = [];

afterEach(() => {
  mounted.splice(0).forEach((component) => unmount(component));
  targets.splice(0).forEach((target) => target.remove());
});

const renderWorkspace = ({
  config = {},
  mediaType = 'audio',
  allowSearch = true,
  avTranscriptAvailable = true,
  avChaptersAvailable = true,
  annotations = [{ id: 'a1', text: 'Margaret Young', time: { start: 10 } }],
  layout = 'stacked',
  autoHeight = false,
  maxPanelHeight,
  showFullscreen = false,
  isFullscreen = false,
  onfullscreentoggle,
}: {
  config?: ViewerConfig;
  mediaType?: 'audio' | 'video';
  allowSearch?: boolean;
  avTranscriptAvailable?: boolean;
  avChaptersAvailable?: boolean;
  annotations?: Array<{ id: string; text: string; time?: { start: number } }>;
  layout?: 'split' | 'stacked';
  autoHeight?: boolean;
  maxPanelHeight?: string | number;
  showFullscreen?: boolean;
  isFullscreen?: boolean;
  onfullscreentoggle?: () => void;
} = {}) => {
  const target = document.createElement('div');
  document.body.appendChild(target);
  targets.push(target);

  const context = new Map<unknown, unknown>([
    [
      VIEWER_CONTEXT_KEY,
      {
        state: {
          config: writable(config),
          manifestId: writable('https://example.org/manifest'),
          selectedCanvasIndex: writable(0),
        },
        derived: {
          av: {
            controller: {
              manifest: undefined,
              canvas: undefined,
              state: { currentTime: 0 },
              config: {},
              addEventListener: () => undefined,
              removeEventListener: () => undefined,
            },
          },
          canvases: writable([{ id: 'https://example.org/canvas/1', index: 0, label: 'Canvas 1' }]),
          mediaType: writable(mediaType),
          overlayAnnotations: writable(annotations),
          displayAnnotations: writable(annotations),
          avChaptersAvailable: writable(avChaptersAvailable),
          avTranscriptAvailable: writable(avTranscriptAvailable),
          allowAnnotations: writable(annotations.length > 0),
          allowMetadata: writable(true),
          allowSearch: writable(allowSearch),
          allowCollection: writable(false),
          manifestTitle: writable('Test recording'),
          manifestDescription: writable(''),
          manifestAttribution: writable({}),
          manifestLicence: writable(''),
          manifestMetadata: writable([]),
          manifestProviders: writable([]),
          manifestHomepages: writable([]),
          manifestSeeAlso: writable([]),
          manifestRenderings: writable([]),
          manifestThumbnail: writable(null),
          manifestGeoLocation: writable(null),
        },
      },
    ],
  ]);

  mounted.push(
    mount(AVWorkspaceLayout, {
      target,
      context,
      props: { layout, autoHeight, maxPanelHeight, showFullscreen, isFullscreen, onfullscreentoggle },
    }),
  );
  return target;
};

describe('AVWorkspaceLayout tabs and sizing', () => {
  it('omits the Search tab by default on recordings and includes it only when opted in', () => {
    const defaultTarget = renderWorkspace({ allowSearch: true });
    const defaultTabs = Array.from(defaultTarget.querySelectorAll('[role="tab"]')).map((el) =>
      el.textContent?.trim(),
    );
    expect(defaultTabs).not.toContain('Search');
    expect(defaultTabs).toContain('Transcript');
    expect(defaultTabs).toContain('Chapters');

    const optInTarget = renderWorkspace({
      allowSearch: true,
      config: { av: { panels: { search: true } } },
    });
    const optInTabs = Array.from(optInTarget.querySelectorAll('[role="tab"]')).map((el) =>
      el.textContent?.trim(),
    );
    expect(optInTabs).toContain('Search');
  });

  it('starts with all tabs closed and toggles a single tab open and closed', () => {
    const target = renderWorkspace();
    expect(target.querySelector('[role="tabpanel"]')).toBeNull();

    const chaptersTab = target.querySelector('#av-tab-chapters') as HTMLButtonElement;
    chaptersTab.click();
    flushSync();
    expect(target.querySelector('#av-tabpanel-chapters')).toBeTruthy();

    chaptersTab.click();
    flushSync();
    expect(target.querySelector('[role="tabpanel"]')).toBeNull();
  });

  it('applies auto-height class and custom maxPanelHeight for audio canvases', () => {
    const target = renderWorkspace({
      mediaType: 'audio',
      layout: 'stacked',
      autoHeight: true,
      maxPanelHeight: '360px',
    });
    const root = target.querySelector('.av-workspace') as HTMLElement;
    expect(root.classList.contains('av-workspace--auto-height')).toBe(true);
    expect(root.style.getPropertyValue('--mango-av-max-panel-height')).toBe('360px');
  });

  it('renders an inline fullscreen toggle beside the tabs when requested without a header', () => {
    let toggled = 0;
    const target = renderWorkspace({
      mediaType: 'video',
      layout: 'stacked',
      showFullscreen: true,
      onfullscreentoggle: () => {
        toggled += 1;
      },
    });
    const btn = target.querySelector('.av-workspace__bar .av-workspace__fullscreen-btn') as HTMLButtonElement | null;
    expect(btn).toBeTruthy();
    expect(target.querySelector('[role="tablist"] .av-workspace__fullscreen-btn')).toBeNull();
    btn!.click();
    expect(toggled).toBe(1);
  });
});
