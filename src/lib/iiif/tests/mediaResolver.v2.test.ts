import { describe, it, expect } from 'vitest';
import * as manifesto from 'manifesto.js';
import { resolveMedia } from '../mediaResolver';

const v2ManifestJson = {
  '@context': 'http://iiif.io/api/presentation/2/context.json',
  '@id': 'https://example.org/manifest-v2',
  '@type': 'sc:Manifest',
  sequences: [
    {
      '@type': 'sc:Sequence',
      canvases: [
        {
          '@id': 'https://example.org/canvas/1',
          '@type': 'sc:Canvas',
          width: 1000,
          height: 1500,
          images: [
            {
              '@type': 'oa:Annotation',
              motivation: 'sc:painting',
              resource: {
                '@id': 'https://iiif.io/api/image/2.1/example/reference/flowers/full/full/0/default.jpg',
                '@type': 'dctypes:Image',
                service: {
                  '@context': 'http://iiif.io/api/image/2/context.json',
                  '@id': 'https://iiif.io/api/image/2.1/example/reference/flowers',
                  profile: 'http://iiif.io/api/image/2/level1.json',
                },
              },
              on: 'https://example.org/canvas/1',
            },
          ],
        },
      ],
    },
  ],
};

describe('resolveMedia with v2 manifest', () => {
  it('exposes the expected v2 image resource structure', () => {
    const manifestoObject = manifesto.parseManifest(v2ManifestJson);
    expect(manifestoObject).toBeTruthy();

    const sequences = manifestoObject.getSequences();
    const canvases = sequences[0].getCanvases();
    const canvas = canvases[0];
    
    expect(typeof canvas.getImages).toBe('function');

    const images = canvas.getImages();
    expect(images).toHaveLength(1);

    const resource = images[0].getResource();
    expect(resource?.id).toContain('/flowers/');
    expect(resource?.getProperty('service')).toMatchObject({
      '@id': 'https://iiif.io/api/image/2.1/example/reference/flowers',
    });
  });
  
  it('should resolve image from v2 manifest', () => {
    const manifestoObject = manifesto.parseManifest(v2ManifestJson);
    expect(manifestoObject).toBeTruthy();

    const result = resolveMedia(manifestoObject, 'https://example.org/canvas/1', 0);
    
    expect(result.primary).toBeTruthy();
    expect(result.primary?.type).toBe('image');
    expect(result.primary?.src).toContain('flowers');
  });

  it('should resolve v3 choice manifest', () => {
    const choiceJson = {
      '@context': 'http://iiif.io/api/presentation/3/context.json',
      id: 'https://iiif.io/api/cookbook/recipe/0033-choice/manifest.json',
      type: 'Manifest',
      label: { en: ['John Dee performing an experiment before Queen Elizabeth I.'] },
      items: [
        {
          id: 'https://iiif.io/api/cookbook/recipe/0033-choice/canvas/p1',
          type: 'Canvas',
          height: 1271,
          width: 2000,
          items: [
            {
              id: 'https://iiif.io/api/cookbook/recipe/0033-choice/page/p1/1',
              type: 'AnnotationPage',
              items: [
                {
                  id: 'https://iiif.io/api/cookbook/recipe/0033-choice/annotation/p0001-image',
                  type: 'Annotation',
                  motivation: 'painting',
                  body: {
                    type: 'Choice',
                    items: [
                      {
                        id: 'https://iiif.io/api/image/3.0/example/reference/421e65be2ce95439b3ad6ef1f2ab87a9-dee-natural/full/max/0/default.jpg',
                        type: 'Image',
                        format: 'image/jpeg',
                        width: 2000,
                        height: 1271,
                        label: { en: ['Natural Light'] },
                      },
                      {
                        id: 'https://iiif.io/api/image/3.0/example/reference/421e65be2ce95439b3ad6ef1f2ab87a9-dee-xray/full/max/0/default.jpg',
                        type: 'Image',
                        format: 'image/jpeg',
                        width: 2000,
                        height: 1271,
                        label: { en: ['X-Ray'] },
                      },
                    ],
                  },
                  target: 'https://iiif.io/api/cookbook/recipe/0033-choice/canvas/p1',
                },
              ],
            },
          ],
        },
      ],
    };
    const manifestoObject = manifesto.parseManifest(choiceJson);
    const result = resolveMedia(manifestoObject, 'https://iiif.io/api/cookbook/recipe/0033-choice/canvas/p1', 0);
    expect(result.primary?.type).toBe('image');
    expect(result.alternates).toHaveLength(1);
  });
});
