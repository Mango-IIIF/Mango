import { describe, expect, it } from 'vitest';
import {
  resolveManifestStructures,
  resolveThumbnailNavRanges,
  structureNodeContainsCanvas,
} from '../structures';

const canvases = [
  { id: 'https://example.org/book/canvas/p1', index: 0, label: 'Cover' },
  { id: 'https://example.org/book/canvas/p2', index: 1, label: 'Title Page' },
  { id: 'https://example.org/book/canvas/p3', index: 2, label: 'Chapter 1' },
  { id: 'https://example.org/book/canvas/p4', index: 3, label: 'Chapter 2' },
];

describe('IIIF structures / book table of contents (0024, 0031)', () => {
  it('resolves Presentation 3 nested structures, unwraps top wrapper, and parses #xywh regions', () => {
    const manifest = {
      structures: [
        {
          id: 'https://example.org/book/range/toc',
          type: 'Range',
          behavior: ['top'],
          label: { en: ['Table of Contents'], fr: ['Table des matières'] },
          items: [
            {
              id: 'https://example.org/book/range/front',
              type: 'Range',
              label: { en: ['Front Matter'], fr: ['Pages liminaires'] },
              items: [
                { id: 'https://example.org/book/canvas/p1', type: 'Canvas' },
                { id: 'https://example.org/book/canvas/p2', type: 'Canvas' },
              ],
            },
            {
              id: 'https://example.org/book/range/part1',
              type: 'Range',
              label: { en: ['Part I'], fr: ['Partie I'] },
              items: [
                {
                  id: 'https://example.org/book/range/ch1',
                  type: 'Range',
                  label: { en: ['Chapter 1'], fr: ['Chapitre 1'] },
                  items: [
                    {
                      type: 'SpecificResource',
                      source: 'https://example.org/book/canvas/p3',
                      selector: {
                        type: 'FragmentSelector',
                        value: 'xywh=50,100,400,250',
                      },
                    },
                  ],
                },
                {
                  id: 'https://example.org/book/range/ch2',
                  type: 'Range',
                  label: { en: ['Chapter 2'], fr: ['Chapitre 2'] },
                  items: [
                    {
                      id: 'https://example.org/book/canvas/p4#xywh=10,20,300,400',
                      type: 'Canvas',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const nodes = resolveManifestStructures(manifest, canvases, 'fr');
    expect(nodes).toHaveLength(2);
    expect(nodes[0]).toMatchObject({
      id: 'https://example.org/book/range/front',
      label: 'Pages liminaires',
      canvasIndex: 0,
      canvasIndices: [0, 1],
      canvasId: 'https://example.org/book/canvas/p1',
    });

    // Container-only Range does not inherit child canvasIndex (avoids duplicate parent/child highlight)
    expect(nodes[1]).toMatchObject({
      id: 'https://example.org/book/range/part1',
      label: 'Partie I',
      canvasIndices: [],
    });
    expect(nodes[1].canvasIndex).toBeUndefined();
    expect(nodes[1].children).toHaveLength(2);
    expect(nodes[1].children[0]).toMatchObject({
      label: 'Chapitre 1',
      canvasIndex: 2,
      canvasIndices: [2],
      xywh: { x: 50, y: 100, w: 400, h: 250 },
    });
    expect(nodes[1].children[1]).toMatchObject({
      label: 'Chapitre 2',
      canvasIndex: 3,
      canvasIndices: [3],
      xywh: { x: 10, y: 20, w: 300, h: 400 },
    });

    expect(structureNodeContainsCanvas(nodes[0], 1)).toBe(true);
    expect(structureNodeContainsCanvas(nodes[1], 3)).toBe(true);
    expect(structureNodeContainsCanvas(nodes[0], 3)).toBe(false);
  });

  it('skips ranges with no-nav or sequence behavior', () => {
    const manifest = {
      structures: [
        {
          id: 'https://example.org/book/range/hidden',
          type: 'Range',
          behavior: ['no-nav'],
          label: { en: ['Hidden'] },
          items: [{ id: 'https://example.org/book/canvas/p1', type: 'Canvas' }],
        },
        {
          id: 'https://example.org/book/range/alt-seq',
          type: 'Range',
          behavior: ['sequence'],
          label: { en: ['Alternative Page Order'] },
          items: [{ id: 'https://example.org/book/canvas/p2', type: 'Canvas' }],
        },
        {
          id: 'https://example.org/book/range/visible',
          type: 'Range',
          label: { en: ['Visible Chapter'] },
          items: [{ id: 'https://example.org/book/canvas/p3', type: 'Canvas' }],
        },
      ],
    };

    const nodes = resolveManifestStructures(manifest, canvases, 'en');
    expect(nodes).toHaveLength(1);
    expect(nodes[0].label).toBe('Visible Chapter');
    expect(nodes[0].canvasIndex).toBe(2);
  });

  it('resolves Presentation 2 flat structures with ranges and canvases arrays without cycling', () => {
    const manifest = {
      structures: [
        {
          '@id': 'https://example.org/book/range/r0',
          '@type': 'sc:Range',
          viewingHint: 'top',
          label: 'Table of Contents',
          ranges: [
            'https://example.org/book/range/r1',
            'https://example.org/book/range/r2',
          ],
        },
        {
          '@id': 'https://example.org/book/range/r1',
          '@type': 'sc:Range',
          label: 'Volume 1',
          canvases: ['https://example.org/book/canvas/p1'],
          ranges: ['https://example.org/book/range/r0'], // intentional cycle
        },
        {
          '@id': 'https://example.org/book/range/r2',
          '@type': 'sc:Range',
          label: 'Volume 2',
          canvases: ['https://example.org/book/canvas/p3'],
        },
      ],
    };

    const nodes = resolveManifestStructures(manifest, canvases, 'en');
    expect(nodes).toHaveLength(2);
    expect(nodes[0]).toMatchObject({ label: 'Volume 1', canvasIndex: 0 });
    expect(nodes[1]).toMatchObject({ label: 'Volume 2', canvasIndex: 2 });
  });

  it('resolves thumbnail-nav Ranges while excluding no-nav children (0229-behavior-ranges)', () => {
    const avCanvases = [
      { id: 'https://example.org/0229/canvas/1', index: 0, label: 'Video' },
    ];
    const manifest0229 = {
      structures: [
        {
          id: 'https://example.org/0229/range/1',
          type: 'Range',
          behavior: ['thumbnail-nav'],
          label: { en: ['Thumbnail Navigation'] },
          items: [
            {
              id: 'https://example.org/0229/range/1.1',
              type: 'Range',
              behavior: ['no-nav'],
              label: { en: ['Hidden Intro'] },
              items: [{ type: 'Canvas', id: 'https://example.org/0229/canvas/1#t=0,9' }],
              thumbnail: [{ id: 'https://example.org/thumb-hidden.png', type: 'Image' }],
            },
            {
              id: 'https://example.org/0229/range/2',
              type: 'Range',
              label: { en: ['9s – 305s'] },
              items: [{ type: 'Canvas', id: 'https://example.org/0229/canvas/1#t=9,305' }],
              thumbnail: [{ id: 'https://example.org/thumb-01.png', type: 'Image' }],
            },
            {
              id: 'https://example.org/0229/range/3',
              type: 'Range',
              label: { en: ['305s – 610s'] },
              items: [{ type: 'Canvas', id: 'https://example.org/0229/canvas/1#t=305,610' }],
              thumbnail: [{ id: 'https://example.org/thumb-02.png', type: 'Image' }],
            },
          ],
        },
      ],
    };

    // thumbnail-nav is excluded from text ToC tree
    expect(resolveManifestStructures(manifest0229, avCanvases, 'en')).toEqual([]);

    const thumbNav = resolveThumbnailNavRanges(manifest0229, avCanvases, 'en');
    expect(thumbNav).toEqual({
      id: 'https://example.org/0229/range/1',
      label: 'Thumbnail Navigation',
      items: [
        {
          id: 'https://example.org/0229/range/2',
          label: '9s – 305s',
          thumbnailUrl: 'https://example.org/thumb-01.png',
          canvasId: 'https://example.org/0229/canvas/1',
          canvasIndex: 0,
          time: { start: 9, end: 305 },
        },
        {
          id: 'https://example.org/0229/range/3',
          label: '305s – 610s',
          thumbnailUrl: 'https://example.org/thumb-02.png',
          canvasId: 'https://example.org/0229/canvas/1',
          canvasIndex: 0,
          time: { start: 305, end: 610 },
        },
      ],
    });
  });
});
