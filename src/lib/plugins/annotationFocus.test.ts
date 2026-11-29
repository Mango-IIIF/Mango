import { describe, expect, it, vi } from 'vitest';
import { createEventBus } from '../core/events/eventBus';
import type { ViewerApi } from '../core/types/viewer-api';
import { createAnnotationFocusPlugin } from './annotationFocus';

describe('createAnnotationFocusPlugin', () => {
  it('seeks the media player when selecting a temporal annotation on audio or video', () => {
    const events = createEventBus();
    const seekTo = vi.fn();
    const setViewBox = vi.fn();
    const plugin = createAnnotationFocusPlugin();

    plugin.init({
      viewer: {
        getMediaType: () => 'video',
        seekTo,
        getViewBox: () => null,
        setViewBox,
      } as unknown as ViewerApi,
      events,
      config: {},
    });

    events.emit('annotationSelect', {
      id: 'https://example.org/anno/1',
      annotation: {
        id: 'https://example.org/anno/1',
        canvasId: 'https://example.org/canvas/1',
        text: 'Chorus begins',
        time: { start: 42.5, end: 58 },
      },
    });

    expect(seekTo).toHaveBeenCalledWith(42.5);
    expect(setViewBox).not.toHaveBeenCalled();

    plugin.destroy?.();
  });
});
