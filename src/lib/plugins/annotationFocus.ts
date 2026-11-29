import type { ViewerPlugin } from '../core/types/plugin';
import { padViewBox, resolveAnnotationViewBox } from '../viewer/annotations/focus';
import { translate } from '../core/i18n';

export const createPlugin = (): ViewerPlugin => {
  let unsubscribe: (() => void) | null = null;

  return {
    id: 'annotation-focus',
    label: translate('plugins.annotation.focusLabel'),
    slot: 'overlay',
    init(ctx) {
      unsubscribe = ctx.events.on('annotationSelect', (payload) => {
        if (payload.preventZoom) return;
        const annotation = payload.annotation;
        if (!annotation) return;
        const mediaType = ctx.viewer.getMediaType();
        if (
          annotation.time &&
          (mediaType === 'audio' || mediaType === 'video')
        ) {
          ctx.viewer.seekTo?.(annotation.time.start);
          return;
        }
        const current = ctx.viewer.getViewBox();
        const box = resolveAnnotationViewBox(annotation, current);
        if (!box || box.w === 0 || box.h === 0) return;
        ctx.viewer.setViewBox(padViewBox(box));
      });
    },
    destroy() {
      unsubscribe?.();
      unsubscribe = null;
    },
  };
};

export const createAnnotationFocusPlugin = createPlugin;
