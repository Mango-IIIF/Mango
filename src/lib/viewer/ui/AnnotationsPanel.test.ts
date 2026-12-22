import { flushSync, mount, unmount } from 'svelte';
import { readable, writable } from 'svelte/store';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VIEWER_CONTEXT_KEY, type ViewerContext } from '../context';
import type { ResolvedAnnotation } from '../../iiif/annotationResolver';
import AnnotationsPanel from './AnnotationsPanel.svelte';

const mounted: Array<ReturnType<typeof mount>> = [];

afterEach(() => {
  mounted.splice(0).forEach((component) => unmount(component));
  document.body.replaceChildren();
});

describe('AnnotationsPanel temporal annotations (0103)', () => {
  it('displays AnnotationPage label, start–end time range, and highlights in sync with mediaTime', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    const mediaTime = writable(0);
    const activeAnnotationId = writable<string | null>(null);
    const keepAnnotationsVisible = writable(false);
    const handleAnnotationSelect = vi.fn();

    const annotations: ResolvedAnnotation[] = [
      {
        id: 'anno-1',
        pageLabel: 'Environmental Noise',
        text: 'Soft laughter, rustling',
        motivation: ['commenting'],
        time: { start: 702, end: 705 },
      },
    ];

    const viewerContext = {
      state: {
        activeAnnotationId,
        keepAnnotationsVisible,
        mediaTime,
      },
      derived: {
        overlayAnnotations: readable(annotations),
        displayAnnotations: readable(annotations),
        uiLocale: readable('en'),
        metadataLocale: readable('en'),
        mediaType: readable('audio'),
      },
      controller: {
        handleAnnotationSelect,
      },
    } as unknown as ViewerContext;

    const context = new Map<unknown, unknown>([[VIEWER_CONTEXT_KEY, viewerContext]]);
    mounted.push(
      mount(AnnotationsPanel, {
        target,
        context,
        props: { embedded: true },
      }),
    );

    const badge = target.querySelector('.annotation-list__badge--classification');
    expect(badge?.textContent?.trim()).toBe('Environmental Noise');

    const timeEl = target.querySelector('.annotation-list__meta');
    expect(timeEl?.textContent?.trim()).toBe('00:11:42 – 00:11:45');

    const item = target.querySelector('.annotation-list__item');
    expect(item?.classList.contains('annotation-list__item--active')).toBe(false);

    // Advance playback inside the 702–705s interval -> highlights automatically
    flushSync(() => {
      mediaTime.set(703.5);
    });
    expect(item?.classList.contains('annotation-list__item--active')).toBe(true);
    expect(item?.getAttribute('aria-current')).toBe('time');

    // Past the interval -> highlight clears
    flushSync(() => {
      mediaTime.set(706);
    });
    expect(item?.classList.contains('annotation-list__item--active')).toBe(false);
    expect(item?.getAttribute('aria-current')).toBeNull();

    // Clicking the card selects it (seeking playback)
    target.querySelector<HTMLButtonElement>('.annotation-list__select')?.click();
    expect(handleAnnotationSelect).toHaveBeenCalledWith({ id: 'anno-1' });
  });
});
