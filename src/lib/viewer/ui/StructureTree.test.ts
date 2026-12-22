import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StructureTree from './StructureTree.svelte';
import { resolveManifestStructures } from '../iiif/structures';

const mounted: Array<ReturnType<typeof mount>> = [];

afterEach(() => {
  mounted.splice(0).forEach((component) => unmount(component));
  document.body.replaceChildren();
});

const canvases = [
  { id: 'https://example.org/0024/canvas/p1', index: 0, label: 'p1' },
  { id: 'https://example.org/0024/canvas/p2', index: 1, label: 'p2' },
  { id: 'https://example.org/0024/canvas/p3', index: 2, label: 'p3' },
  { id: 'https://example.org/0024/canvas/p4', index: 3, label: 'p4' },
  { id: 'https://example.org/0024/canvas/p5', index: 4, label: 'p5' },
  { id: 'https://example.org/0024/canvas/p6', index: 5, label: 'p6' },
];

const manifest0024 = {
  structures: [
    {
      id: 'https://example.org/0024/range/r0',
      type: 'Range',
      label: { en: ['Table of Contents'] },
      items: [
        {
          id: 'https://example.org/0024/range/r1',
          type: 'Range',
          label: { en: ['Tabiba Tabiban'] },
          items: [
            { id: 'https://example.org/0024/canvas/p1', type: 'Canvas' },
            { id: 'https://example.org/0024/canvas/p2', type: 'Canvas' },
          ],
        },
        {
          id: 'https://example.org/0024/range/r2',
          type: 'Range',
          label: { en: ["Arede'et"] },
          items: [
            {
              id: 'https://example.org/0024/range/r2/1',
              type: 'Range',
              label: { en: ['Monday'] },
              items: [
                { id: 'https://example.org/0024/canvas/p3', type: 'Canvas' },
                { id: 'https://example.org/0024/canvas/p4', type: 'Canvas' },
              ],
            },
            {
              id: 'https://example.org/0024/range/r2/2',
              type: 'Range',
              label: { en: ['Tuesday'] },
              items: [
                { id: 'https://example.org/0024/canvas/p5', type: 'Canvas' },
                { id: 'https://example.org/0024/canvas/p6', type: 'Canvas' },
              ],
            },
          ],
        },
      ],
    },
  ],
};

const findButtonByLabel = (root: HTMLElement, text: string): HTMLButtonElement | undefined =>
  Array.from(root.querySelectorAll<HTMLButtonElement>('.toc-tree__button')).find(
    (btn) => btn.querySelector('.toc-tree__label')?.textContent?.trim() === text,
  );

describe('StructureTree (Cookbook 0024 behavior)', () => {
  it('renders single root wrapper as non-clickable heading and highlights only active range across all its canvases', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const nodes = resolveManifestStructures(manifest0024, canvases, 'en');
    const onselect = vi.fn();

    mounted.push(
      mount(StructureTree, {
        target,
        props: { nodes, selectedCanvasIndex: 1, onselect },
      }),
    );

    const heading = target.querySelector('.toc-tree__heading');
    expect(heading?.textContent).toBe('Table of Contents');
    expect(heading?.tagName).toBe('DIV');

    // On p2 (index 1), Tabiba Tabiban stays active (not just on p1)
    const tabibaBtn = findButtonByLabel(target, 'Tabiba Tabiban');
    expect(tabibaBtn?.classList.contains('toc-tree__button--active')).toBe(true);
    expect(target.querySelectorAll('.toc-tree__button--active')).toHaveLength(1);
  });

  it('toggles mid-level containers without navigating and shows ancestor-active cue when collapsed', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const nodes = resolveManifestStructures(manifest0024, canvases, 'en');
    const onselect = vi.fn();

    mounted.push(
      mount(StructureTree, {
        target,
        props: { nodes, selectedCanvasIndex: 3, onselect },
      }),
    );

    // On p4 (index 3), ONLY Monday is active, NOT parent container Arede'et
    const mondayBtn = findButtonByLabel(target, 'Monday');
    const aredeetBtn = findButtonByLabel(target, "Arede'et");
    expect(mondayBtn?.classList.contains('toc-tree__button--active')).toBe(true);
    expect(aredeetBtn?.classList.contains('toc-tree__button--active')).toBe(false);
    expect(aredeetBtn?.querySelector('.toc-tree__page')).toBeNull();
    expect(target.querySelectorAll('.toc-tree__button--active')).toHaveLength(1);

    // Clicking Arede'et toggles collapse without calling onselect
    flushSync(() => {
      aredeetBtn?.click();
    });
    expect(onselect).not.toHaveBeenCalled();
    expect(findButtonByLabel(target, 'Monday')).toBeUndefined();
    expect(aredeetBtn?.classList.contains('toc-tree__button--ancestor-active')).toBe(true);

    // Clicking again re-expands
    flushSync(() => {
      aredeetBtn?.click();
    });
    expect(findButtonByLabel(target, 'Monday')).toBeDefined();
    expect(aredeetBtn?.classList.contains('toc-tree__button--ancestor-active')).toBe(false);
  });
});
