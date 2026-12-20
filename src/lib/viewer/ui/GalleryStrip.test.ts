import { mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import GalleryStrip from './GalleryStrip.svelte';

const mounted: Array<ReturnType<typeof mount>> = [];

afterEach(() => {
  mounted.splice(0).forEach((component) => unmount(component));
  document.body.replaceChildren();
});

const makeCanvases = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `https://example.org/canvas/${index + 1}`,
    index,
    label: `Folio ${index + 1}r`,
  }));

describe('GalleryStrip', () => {
  it('renders uncropped thumbnail mats, scroll chevrons, and selects clicked pages', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const oncanvasSelect = vi.fn();
    const onviewall = vi.fn();

    mounted.push(
      mount(GalleryStrip, {
        target,
        props: {
          canvases: makeCanvases(12),
          canvasThumbnails: Array(12).fill(null),
          selectedCanvasIndex: 2,
          layout: 'strip',
          oncanvasSelect,
          onviewall,
        },
      }),
    );

    expect(target.querySelector('input[type="range"]')).toBeNull();
    expect(target.querySelector('[aria-label="Scroll thumbnails left"]')).toBeTruthy();
    expect(target.querySelector('[aria-label="Scroll thumbnails right"]')).toBeTruthy();

    const pages = target.querySelectorAll<HTMLButtonElement>('.gallery-strip__page');
    expect(pages).toHaveLength(12);
    expect(pages[2]?.getAttribute('aria-current')).toBe('page');

    pages[5]?.click();
    expect(oncanvasSelect).toHaveBeenCalledWith({ index: 5 });

    target.querySelector<HTMLButtonElement>('.gallery-strip__all')?.click();
    expect(onviewall).toHaveBeenCalledTimes(1);
  });
});
