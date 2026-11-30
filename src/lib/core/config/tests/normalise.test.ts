import { describe, expect, it } from 'vitest';
import { toAVModeViewerConfig } from '../normalise';

describe('toAVModeViewerConfig', () => {
  it('moves AV options from the top level into `av` and keeps general options', () => {
    expect(
      toAVModeViewerConfig({
        theme: 'light',
        language: 'en',
        header: { showBrand: false, showTitle: false },
        layout: 'stacked',
        panels: { chapters: true, metadata: false },
        showAudioArtwork: false,
        height: 'auto',
        maxPanelHeight: '480px',
      }),
    ).toEqual({
      theme: 'light',
      language: 'en',
      header: { showBrand: false, showTitle: false },
      av: {
        layout: 'stacked',
        panels: { chapters: true, metadata: false },
        showAudioArtwork: false,
        height: 'auto',
        maxPanelHeight: '480px',
      },
    });
  });

  it('forwards unknown keys to the AV player config', () => {
    const result = toAVModeViewerConfig({
      controls: { playbackRate: true },
      startTime: 12,
    } as never);
    expect(result.av).toMatchObject({ controls: { playbackRate: true }, startTime: 12 });
  });

  it('still accepts a nested `av` object, with top-level keys winning', () => {
    const result = toAVModeViewerConfig({
      height: 'auto',
      av: { height: 'fill', showAudioArtwork: false },
    });
    expect(result.av).toEqual({ height: 'auto', showAudioArtwork: false, layout: 'stacked' });
  });

  it('defaults to the stacked layout and rejects the sidebar layout', () => {
    expect(toAVModeViewerConfig(undefined).av?.layout).toBe('stacked');
    expect(toAVModeViewerConfig({ layout: 'split' }).av?.layout).toBe('split');
    expect(
      toAVModeViewerConfig({ av: { layout: 'sidebar' } }).av?.layout,
    ).toBe('stacked');
  });
});
