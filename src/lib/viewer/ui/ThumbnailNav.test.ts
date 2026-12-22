import { mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ThumbnailNavItem } from '../iiif/structures';
import ThumbnailNav from './ThumbnailNav.svelte';

const mounted: Array<ReturnType<typeof mount>> = [];

afterEach(() => {
  mounted.splice(0).forEach((component) => unmount(component));
  document.body.replaceChildren();
});

describe('ThumbnailNav (Cookbook 0229)', () => {
  const items: ThumbnailNavItem[] = [
    {
      id: 'r2',
      label: '9s – 305s',
      thumbnailUrl: 'https://example.org/thumb-01.png',
      canvasId: 'https://example.org/canvas/1',
      canvasIndex: 0,
      time: { start: 9, end: 305 },
    },
    {
      id: 'r3',
      label: '305s – 610s',
      thumbnailUrl: 'https://example.org/thumb-02.png',
      canvasId: 'https://example.org/canvas/1',
      canvasIndex: 0,
      time: { start: 305, end: 610 },
    },
  ];

  it('renders thumbnail items, highlights the active time range, and triggers selection on click', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const onselect = vi.fn();

    mounted.push(
      mount(ThumbnailNav, {
        target,
        props: {
          items,
          label: 'Thumbnail Navigation',
          layout: 'strip',
          selectedCanvasIndex: 0,
          mediaTime: 350,
          isAV: true,
          onselect,
        },
      }),
    );

    const buttons = target.querySelectorAll<HTMLButtonElement>('.thumb-nav__button');
    expect(buttons).toHaveLength(2);
    expect(buttons[0].classList.contains('thumb-nav__button--active')).toBe(false);
    expect(buttons[1].classList.contains('thumb-nav__button--active')).toBe(true);

    buttons[0].click();
    expect(onselect).toHaveBeenCalledWith(items[0]);
  });
});
