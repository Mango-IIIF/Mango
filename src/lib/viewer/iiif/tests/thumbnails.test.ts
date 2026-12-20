import { describe, expect, it } from 'vitest';
import * as manifesto from 'manifesto.js';
import { resolveManifestThumbnail } from '../thumbnails';

describe('resolveManifestThumbnail (0117-add-image-thumbnail)', () => {
  it('prefers the manifest-level thumbnail array over canvas 0', () => {
    const manifestJson = {
      '@context': 'http://iiif.io/api/presentation/3/context.json',
      id: 'https://iiif.io/api/cookbook/recipe/0117-add-image-thumbnail/manifest.json',
      type: 'Manifest',
      label: { en: ['Manifest with thumbnail'] },
      thumbnail: [
        {
          id: 'https://iiif.io/api/image/3.0/example/reference/abc/full/200,/0/default.jpg',
          type: 'Image',
          format: 'image/jpeg',
          service: [
            {
              id: 'https://iiif.io/api/image/3.0/example/reference/abc',
              type: 'ImageService3',
              profile: 'level1',
            },
          ],
        },
      ],
      items: [
        {
          id: 'https://example.org/canvas/1',
          type: 'Canvas',
          items: [
            {
              id: 'https://example.org/canvas/1/page',
              type: 'AnnotationPage',
              items: [
                {
                  id: 'https://example.org/canvas/1/anno',
                  type: 'Annotation',
                  motivation: 'painting',
                  body: {
                    id: 'https://example.org/canvas-image.jpg',
                    type: 'Image',
                    format: 'image/jpeg',
                  },
                  target: 'https://example.org/canvas/1',
                },
              ],
            },
          ],
        },
      ],
    };

    const parsed = manifesto.parseManifest(manifestJson);
    expect(resolveManifestThumbnail(parsed, manifestJson)).toBe(
      'https://iiif.io/api/image/3.0/example/reference/abc/full/200,/0/default.jpg',
    );
  });

  it('derives a thumbnail URL from a manifest thumbnail Image Service when id is absent', () => {
    const manifestJson = {
      thumbnail: [
        {
          type: 'Image',
          service: [{ id: 'https://example.org/iiif/thumb-service', type: 'ImageService3' }],
        },
      ],
    };

    expect(resolveManifestThumbnail(undefined, manifestJson)).toBe(
      'https://example.org/iiif/thumb-service/full/200,/0/default.jpg',
    );
  });

  it('falls back to the first canvas thumbnail when manifest.thumbnail is absent', () => {
    const manifestJson = {
      '@context': 'http://iiif.io/api/presentation/3/context.json',
      id: 'https://example.org/manifest.json',
      type: 'Manifest',
      items: [
        {
          id: 'https://example.org/canvas/1',
          type: 'Canvas',
          items: [
            {
              id: 'https://example.org/canvas/1/page',
              type: 'AnnotationPage',
              items: [
                {
                  id: 'https://example.org/canvas/1/anno',
                  type: 'Annotation',
                  motivation: 'painting',
                  body: {
                    id: 'https://example.org/canvas-image.jpg',
                    type: 'Image',
                    format: 'image/jpeg',
                  },
                  target: 'https://example.org/canvas/1',
                },
              ],
            },
          ],
        },
      ],
    };

    const parsed = manifesto.parseManifest(manifestJson);
    expect(resolveManifestThumbnail(parsed, manifestJson)).toBe(
      'https://example.org/canvas-image.jpg',
    );
  });
});
