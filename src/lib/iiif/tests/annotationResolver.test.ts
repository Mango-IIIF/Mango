import { describe, it, expect } from 'vitest';
import * as manifesto from 'manifesto.js';
import { getCanvasAnnotations } from '../annotationResolver';

const manifestJson = {
  '@context': 'http://iiif.io/api/presentation/3/context.json',
  'id': 'https://example.org/manifest.json',
  'type': 'Manifest',
  items: [
    {
      id: 'canvas-1',
      type: 'Canvas',
      annotations: [
        {
          id: 'page-1',
          type: 'AnnotationPage',
          items: [
            {
              id: 'anno-rect',
              type: 'Annotation',
              body: {
                type: 'TextualBody',
                format: 'text/html',
                value: '<p>Region <b>note</b></p>',
              },
              target: {
                source: 'canvas-1',
                selector: {
                  type: 'FragmentSelector',
                  value: 'xywh=10,20,30,40',
                },
              },
            },
            {
              id: 'anno-time',
              type: 'Annotation',
              body: { type: 'TextualBody', value: 'Cue text' },
              target: 'canvas-1#t=1.5,3.5',
            },
            {
              id: 'anno-point',
              type: 'Annotation',
              body: { type: 'TextualBody', value: 'Point note' },
              target: {
                source: 'canvas-1',
                selector: {
                  type: 'PointSelector',
                  x: 100,
                  y: 200,
                },
              },
            },
            {
              id: 'anno-svg',
              type: 'Annotation',
              body: { type: 'TextualBody', value: 'Polygon note' },
              target: {
                source: 'canvas-1',
                selector: {
                  type: 'SvgSelector',
                  value: "<svg><polygon points='10,10 20,20 30,10' /></svg>",
                },
              },
            },
            {
              id: 'anno-full',
              type: 'Annotation',
              body: { type: 'TextualBody', value: 'Full canvas note' },
              motivation: 'commenting',
              target: 'canvas-1',
            },
            {
              id: 'anno-chars',
              type: 'Annotation',
              resource: {
                '@type': 'dctypes:Text',
                chars: 'Chars text body',
              },
              target: {
                source: 'canvas-1',
                selector: {
                  type: 'FragmentSelector',
                  value: 'xywh=5,5,10,10',
                },
              },
            },
          ],
        },
      ],
    },
  ],
};

const manifest = manifesto.parseManifest(manifestJson);

describe('getCanvasAnnotations', () => {
  it('parses spatial and temporal selectors', () => {
    const annotations = getCanvasAnnotations(manifest, 'canvas-1');
    const rect = annotations.find((annotation) => annotation.id === 'anno-rect');
    const time = annotations.find((annotation) => annotation.id === 'anno-time');
    const point = annotations.find((annotation) => annotation.id === 'anno-point');
    const polygon = annotations.find((annotation) => annotation.id === 'anno-svg');
    const full = annotations.find((annotation) => annotation.id === 'anno-full');
    const chars = annotations.find((annotation) => annotation.id === 'anno-chars');

    expect(rect?.rect).toEqual({ x: 10, y: 20, w: 30, h: 40 });
    expect(rect?.text).toBe('Region note');
    expect(time?.time).toEqual({ start: 1.5, end: 3.5 });
    expect(point?.point).toEqual({ x: 100, y: 200 });
    expect(polygon?.polygon?.points.length).toBe(3);
    expect(full?.text).toBe('Full canvas note');
    expect(chars?.text).toBe('Chars text body');
  });

  it('resolves layer-targeted annotations with ImageApiSelector (0326-annotating-image-layer)', () => {
    const layerManifest = manifesto.parseManifest({
      '@context': 'http://iiif.io/api/presentation/3/context.json',
      id: 'https://iiif.io/api/cookbook/recipe/0326-annotating-image-layer/manifest.json',
      type: 'Manifest',
      items: [
        {
          id: 'https://iiif.io/api/cookbook/recipe/0326-annotating-image-layer/canvas/p1',
          type: 'Canvas',
          width: 2000,
          height: 1271,
          items: [
            {
              id: 'https://iiif.io/api/cookbook/recipe/0326-annotating-image-layer/canvas/p1/page/1',
              type: 'AnnotationPage',
              items: [
                {
                  id: 'https://iiif.io/api/cookbook/recipe/0326-annotating-image-layer/canvas/p1/painting/layer',
                  type: 'Annotation',
                  motivation: 'painting',
                  body: {
                    id: 'https://example.org/images/layer-xray/full/max/0/default.jpg',
                    type: 'Image',
                    format: 'image/jpeg',
                    service: [
                      {
                        id: 'https://example.org/images/layer-xray',
                        type: 'ImageService3',
                        profile: 'level2',
                      },
                    ],
                  },
                  target: 'https://iiif.io/api/cookbook/recipe/0326-annotating-image-layer/canvas/p1',
                  annotations: [
                    {
                      id: 'https://iiif.io/api/cookbook/recipe/0326-annotating-image-layer/annotation/1',
                      type: 'Annotation',
                      motivation: 'tagging',
                      body: {
                        type: 'TextualBody',
                        format: 'text/plain',
                        value: 'Detail visible only on X-ray layer',
                      },
                      target: {
                        type: 'SpecificResource',
                        source: 'https://example.org/images/layer-xray',
                        selector: {
                          type: 'ImageApiSelector',
                          region: '810,900,260,30',
                        },
                      },
                    },
                  ],
                },
              ],
            },
          ],
          annotations: [
            {
              id: 'https://iiif.io/api/cookbook/recipe/0326-annotating-image-layer/canvas/p1/annopage',
              type: 'AnnotationPage',
              items: [
                {
                  id: 'https://iiif.io/api/cookbook/recipe/0326-annotating-image-layer/annotation/2',
                  type: 'Annotation',
                  motivation: 'commenting',
                  body: { type: 'TextualBody', value: 'Targets painting annotation directly' },
                  target:
                    'https://iiif.io/api/cookbook/recipe/0326-annotating-image-layer/canvas/p1/painting/layer#xywh=10,20,30,40',
                },
              ],
            },
          ],
        },
      ],
    });

    const annotations = getCanvasAnnotations(
      layerManifest,
      'https://iiif.io/api/cookbook/recipe/0326-annotating-image-layer/canvas/p1',
    );
    expect(annotations).toHaveLength(2);
    const xray = annotations.find((item) => item.id.endsWith('/annotation/1'));
    const direct = annotations.find((item) => item.id.endsWith('/annotation/2'));

    expect(xray?.text).toBe('Detail visible only on X-ray layer');
    expect(xray?.rect).toEqual({ x: 810, y: 900, w: 260, h: 30 });
    expect(direct?.text).toBe('Targets painting annotation directly');
    expect(direct?.rect).toEqual({ x: 10, y: 20, w: 30, h: 40 });
  });

  it('preserves AnnotationPage label and temporal range (0103-poetry-reading-annotations)', () => {
    const poetryManifest = manifesto.parseManifest({
      '@context': 'http://iiif.io/api/presentation/3/context.json',
      id: 'https://iiif.io/api/cookbook/recipe/0103-poetry-reading-annotations/manifest.json',
      type: 'Manifest',
      items: [
        {
          id: 'https://iiif.io/api/cookbook/recipe/0103-poetry-reading-annotations/canvas/1',
          type: 'Canvas',
          duration: 707.81,
          annotations: [
            {
              id: 'https://iiif.io/api/cookbook/recipe/0103-poetry-reading-annotations/canvas/1/page1',
              type: 'AnnotationPage',
              label: { en: ['Environmental Noise'] },
              items: [
                {
                  id: 'https://iiif.io/api/cookbook/recipe/0103-poetry-reading-annotations/canvas/1/page1/anno2',
                  type: 'Annotation',
                  motivation: ['commenting'],
                  body: [
                    {
                      type: 'TextualBody',
                      value: 'Soft laughter, rustling',
                      format: 'text/plain',
                    },
                  ],
                  target:
                    'https://iiif.io/api/cookbook/recipe/0103-poetry-reading-annotations/canvas/1#t=702.0,705.0',
                },
              ],
            },
          ],
        },
      ],
    });

    const annotations = getCanvasAnnotations(
      poetryManifest,
      'https://iiif.io/api/cookbook/recipe/0103-poetry-reading-annotations/canvas/1',
    );
    expect(annotations).toHaveLength(1);
    expect(annotations[0]).toMatchObject({
      pageLabel: 'Environmental Noise',
      text: 'Soft laughter, rustling',
      time: { start: 702, end: 705 },
    });
  });
});
