import { mount, tick, unmount } from 'svelte';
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
  it('shows the fast page scrubber for multi-page manifests and commits selection on change', async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const oncanvasSelect = vi.fn();

    mounted.push(
      mount(GalleryStrip, {
        target,
        props: {
          canvases: makeCanvases(20),
          canvasThumbnails: Array(20).fill(null),
          selectedCanvasIndex: 0,
          layout: 'strip',
          oncanvasSelect,
        },
      }),
    );

    const scrubber = target.querySelector<HTMLInputElement>('[aria-label="Scrub pages"]');
    expect(scrubber).toBeTruthy();

    scrubber!.value = '11';
    scrubber!.dispatchEvent(new Event('input', { bubbles: true }));
    await tick();

    const popover = target.querySelector('.gallery-scrubber__popover');
    expect(popover?.textContent).toContain('Folio 12r');
    expect(popover?.textContent).toContain('12 / 20');

    scrubber!.dispatchEvent(new Event('change', { bubbles: true }));
    await tick();

    expect(oncanvasSelect).toHaveBeenCalledWith({ index: 11 });
    expect(target.querySelector('.gallery-scrubber__popover')).toBeNull();
  });

  it('collapses and expands the thumbnail row while keeping the scrubber visible', async () => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    mounted.push(
      mount(GalleryStrip, {
        target,
        props: {
          canvases: makeCanvases(10),
          canvasThumbnails: Array(10).fill(null),
          selectedCanvasIndex: 2,
          layout: 'strip',
        },
      }),
    );

    expect(target.querySelector('.gallery-strip__pages')).toBeTruthy();
    const toggle = target.querySelector<HTMLButtonElement>('.gallery-scrubber__toggle');
    toggle?.click();
    await tick();

    expect(target.querySelector('.gallery-strip__pages')).toBeNull();
    expect(target.querySelector('[aria-label="Scrub pages"]')).toBeTruthy();

    toggle?.click();
    await tick();
    expect(target.querySelector('.gallery-strip__pages')).toBeTruthy();
  });
});
