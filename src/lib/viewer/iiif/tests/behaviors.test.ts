import { describe, expect, it } from 'vitest';
import {
  computeTwoPageSpreads,
  findSpreadForCanvas,
  resolveCanvasBehaviors,
  resolveDefaultLayoutMode,
  resolveManifestBehaviors,
  resolveViewingDirection,
  stepSpreadCanvasIndex,
} from '../behaviors';

describe('IIIF viewingDirection & behavior resolution (0010, 0011, 0035)', () => {
  it('resolves all four IIIF viewingDirection values in Presentation 2 and 3', () => {
    expect(resolveViewingDirection(undefined, { viewingDirection: 'right-to-left' })).toBe(
      'right-to-left',
    );
    expect(resolveViewingDirection(undefined, { viewingDirection: 'top-to-bottom' })).toBe(
      'top-to-bottom',
    );
    expect(resolveViewingDirection(undefined, { viewingDirection: 'bottom-to-top' })).toBe(
      'bottom-to-top',
    );
    expect(resolveViewingDirection(undefined, { viewingDirection: 'left-to-right' })).toBe(
      'left-to-right',
    );
    expect(
      resolveViewingDirection(undefined, {
        sequences: [{ viewingDirection: 'right-to-left' }],
      }),
    ).toBe('right-to-left');
    expect(resolveViewingDirection(undefined, {})).toBe('left-to-right');
  });

  it('resolves manifest behaviors and maps them to default layout modes', () => {
    expect(
      resolveDefaultLayoutMode(resolveManifestBehaviors(undefined, { behavior: ['paged'] })),
    ).toBe('two-page');
    expect(
      resolveDefaultLayoutMode(resolveManifestBehaviors(undefined, { behavior: ['continuous'] })),
    ).toBe('continuous');
    expect(
      resolveDefaultLayoutMode(resolveManifestBehaviors(undefined, { behavior: ['individuals'] })),
    ).toBe('single');
    expect(
      resolveDefaultLayoutMode(resolveManifestBehaviors(undefined, { viewingHint: 'continuous' })),
    ).toBe('continuous');
    expect(resolveDefaultLayoutMode([])).toBe('single');
  });

  it('extracts canvas-level behaviors from Presentation 3 items and Presentation 2 sequences', () => {
    const v3Manifest = {
      items: [
        { id: 'c0', behavior: ['non-paged'] },
        { id: 'c1', behavior: ['facing-pages'] },
      ],
    };
    expect(resolveCanvasBehaviors(v3Manifest, undefined, 'c0', 0)).toEqual(['non-paged']);
    expect(resolveCanvasBehaviors(v3Manifest, undefined, 'c1', 1)).toEqual(['facing-pages']);

    const v2Manifest = {
      sequences: [
        {
          canvases: [{ '@id': 'v2-c0', viewingHint: 'non-paged' }],
        },
      ],
    };
    expect(resolveCanvasBehaviors(v2Manifest, undefined, 'v2-c0', 0)).toEqual(['non-paged']);
  });

  it('computes cover-first paged spreads and keeps non-paged / facing-pages foldouts solo', () => {
    const foldoutManifest = {
      behavior: ['paged'],
      items: [
        { id: 'cover' }, // 0: solo front cover (recto)
        { id: 'p1' }, // 1: verso
        { id: 'p2' }, // 2: recto
        { id: 'foldout', behavior: ['non-paged'] }, // 3: solo foldout
        { id: 'p3' }, // 4: verso
        { id: 'p4' }, // 5: recto
        { id: 'double-spread', behavior: ['facing-pages'] }, // 6: solo double spread
        { id: 'back-cover' }, // 7: solo trailing page
      ],
    };

    const spreads = computeTwoPageSpreads(foldoutManifest.items.length, ['paged'], (index) =>
      resolveCanvasBehaviors(foldoutManifest, undefined, foldoutManifest.items[index]?.id, index),
    );
    expect(spreads).toEqual([[0], [1, 2], [3], [4, 5], [6], [7]]);

    expect(findSpreadForCanvas(spreads, 0)).toEqual([0]);
    expect(findSpreadForCanvas(spreads, 2)).toEqual([1, 2]);
    expect(findSpreadForCanvas(spreads, 3)).toEqual([3]);

    // Stepping forward/backward through mixed cover + pairs + solo foldouts
    expect(stepSpreadCanvasIndex(spreads, 0, 1)).toBe(1);
    expect(stepSpreadCanvasIndex(spreads, 1, 1)).toBe(3);
    expect(stepSpreadCanvasIndex(spreads, 2, 1)).toBe(3);
    expect(stepSpreadCanvasIndex(spreads, 3, 1)).toBe(4);
    expect(stepSpreadCanvasIndex(spreads, 3, -1)).toBe(1);
    expect(stepSpreadCanvasIndex(spreads, 1, -1)).toBe(0);
    expect(stepSpreadCanvasIndex(spreads, 0, -1)).toBe(0);
  });

  it('pairs immediately from [0, 1] when manifest does not declare paged behavior', () => {
    const spreads = computeTwoPageSpreads(4, [], () => []);
    expect(spreads).toEqual([
      [0, 1],
      [2, 3],
    ]);
  });
});
