import { describe, expect, it } from 'vitest';
import * as manifesto from 'manifesto.js';
import {
  resolveCanvasThumbnail,
  resolveManifestThumbnail,
  resolvePlaceholderCanvasImage,
} from '../thumbnails';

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

  it('resolves canvas- and manifest-level placeholderCanvas preview images (0013-placeholderCanvas)', () => {
    const manifestJson = {
      '@context': 'http://iiif.io/api/presentation/3/context.json',
      id: 'https://iiif.io/api/cookbook/recipe/0013-placeholderCanvas/manifest.json',
      type: 'Manifest',
      placeholderCanvas: {
        id: 'https://example.org/manifest-placeholder',
        type: 'Canvas',
        items: [
          {
            id: 'https://example.org/manifest-placeholder/page',
            type: 'AnnotationPage',
            items: [
              {
                id: 'https://example.org/manifest-placeholder/anno',
                type: 'Annotation',
                motivation: 'painting',
                body: { id: 'https://example.org/manifest-preview.png', type: 'Image' },
              },
            ],
          },
        ],
      },
      items: [
        {
          id: 'https://example.org/canvas/donizetti',
          type: 'Canvas',
          duration: 7278.466,
          placeholderCanvas: {
            id: 'https://example.org/canvas/donizetti/placeholder',
            type: 'Canvas',
            items: [
              {
                id: 'https://example.org/canvas/donizetti/placeholder/1',
                type: 'AnnotationPage',
                items: [
                  {
                    id: 'https://example.org/canvas/donizetti/placeholder/1-image',
                    type: 'Annotation',
                    motivation: 'painting',
                    body: {
                      id: 'https://fixtures.iiif.io/video/indiana/donizetti-elixir/act1-thumbnail.png',
                      type: 'Image',
                      format: 'image/png',
                    },
                  },
                ],
              },
            ],
          },
          items: [],
        },
        {
          id: 'https://example.org/canvas/second',
          type: 'Canvas',
          items: [],
        },
      ],
    };

    expect(
      resolvePlaceholderCanvasImage(manifestJson, 'https://example.org/canvas/donizetti', 0),
    ).toBe('https://fixtures.iiif.io/video/indiana/donizetti-elixir/act1-thumbnail.png');

    // Second canvas without its own placeholderCanvas inherits the manifest-level placeholderCanvas
    expect(
      resolvePlaceholderCanvasImage(manifestJson, 'https://example.org/canvas/second', 1),
    ).toBe('https://example.org/manifest-preview.png');

    const parsed = manifesto.parseManifest(manifestJson);
    expect(
      resolveCanvasThumbnail(parsed, 'https://example.org/canvas/donizetti', 0, manifestJson),
    ).toBe('https://fixtures.iiif.io/video/indiana/donizetti-elixir/act1-thumbnail.png');
  });
});
