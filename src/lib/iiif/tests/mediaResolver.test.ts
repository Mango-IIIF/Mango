import { describe, it, expect } from 'vitest';
import * as manifesto from 'manifesto.js';
import { resolveMedia } from '../mediaResolver';

const manifestJson = {
  '@context': 'http://iiif.io/api/presentation/3/context.json',
  'id': 'https://example.org/manifest.json',
  'type': 'Manifest',
  items: [
    {
      id: 'canvas-image',
      type: 'Canvas',
      items: [
        {
          type: 'AnnotationPage',
          items: [
            {
              id: 'anno-image',
              type: 'Annotation',
              motivation: 'painting',
              body: {
                id: 'https://example.org/iiif/image/abc/full/full/0/default.jpg',
                type: 'Image',
                format: 'image/jpeg',
                service: [
                  {
                    id: 'https://example.org/iiif/image/abc',
                    type: 'ImageService2',
                  },
                ],
              },
              target: 'canvas-image',
            },
          ],
        },
      ],
      rendering: [
        {
          id: 'https://example.org/download/image.tif',
          type: 'Image',
          format: 'image/tiff',
        },
      ],
    },
    {
      id: 'canvas-video',
      type: 'Canvas',
      items: [
        {
          type: 'AnnotationPage',
          items: [
            {
              id: 'anno-video',
              type: 'Annotation',
              motivation: 'painting',
              body: {
                id: 'https://example.org/media/video.mp4',
                type: 'Video',
                format: 'video/mp4',
              },
              target: 'canvas-video',
            },
          ],
        },
      ],
    },
    {
      id: 'canvas-audio',
      type: 'Canvas',
      items: [
        {
          type: 'AnnotationPage',
          items: [
            {
              id: 'anno-audio',
              type: 'Annotation',
              motivation: 'painting',
              body: {
                id: 'https://example.org/media/audio.mp3',
                type: 'Sound',
                format: 'audio/mpeg',
              },
              target: 'canvas-audio',
            },
          ],
        },
      ],
    },
    {
      id: 'canvas-pdf',
      type: 'Canvas',
      rendering: [
        {
          id: 'https://example.org/documents/sample.pdf',
          type: 'Document',
          format: 'application/pdf',
        },
      ],
    },
    {
      id: 'canvas-model',
      type: 'Canvas',
      items: [
        {
          type: 'AnnotationPage',
          items: [
            {
              id: 'anno-model',
              type: 'Annotation',
              motivation: 'painting',
              body: {
                id: 'https://example.org/models/ship.glb',
                type: 'Model',
                format: 'model/gltf-binary',
              },
              target: 'canvas-model',
            },
          ],
        },
      ],
    },
  ],
};

const manifest = manifesto.parseManifest(manifestJson);

describe('resolveMedia', () => {
  it('resolves IIIF image services', () => {
    const resolved = resolveMedia(manifest, 'canvas-image');
    expect(resolved.primary?.type).toBe('image');
    expect(resolved.primary?.src).toBe('https://example.org/iiif/image/abc/info.json');
    expect(resolved.alternates).toEqual([]);
  });

  it('resolves video bodies', () => {
    const resolved = resolveMedia(manifest, 'canvas-video');
    expect(resolved.primary?.type).toBe('video');
    expect(resolved.primary?.src).toBe('https://example.org/media/video.mp4');
  });

  it('resolves audio bodies', () => {
    const resolved = resolveMedia(manifest, 'canvas-audio');
    expect(resolved.primary?.type).toBe('audio');
    expect(resolved.primary?.src).toBe('https://example.org/media/audio.mp3');
  });

  it('resolves PDF renderings', () => {
    const resolved = resolveMedia(manifest, 'canvas-pdf');
    expect(resolved.primary?.type).toBe('pdf');
    expect(resolved.primary?.src).toBe('https://example.org/documents/sample.pdf');
  });

  it('resolves 3D model bodies', () => {
    const resolved = resolveMedia(manifest, 'canvas-model');
    expect(resolved.primary?.type).toBe('model');
    expect(resolved.primary?.src).toBe('https://example.org/models/ship.glb');
  });

  it('resolves SpecificResource with ImageApiSelector region (0299-region)', () => {
    const regionManifest = manifesto.parseManifest({
      '@context': 'http://iiif.io/api/presentation/3/context.json',
      id: 'https://iiif.io/api/cookbook/recipe/0299-region/manifest.json',
      type: 'Manifest',
      items: [
        {
          id: 'https://iiif.io/api/cookbook/recipe/0299-region/canvas/p1',
          type: 'Canvas',
          width: 1768,
          height: 2080,
          items: [
            {
              id: 'https://iiif.io/api/cookbook/recipe/0299-region/page/p1/1',
              type: 'AnnotationPage',
              items: [
                {
                  id: 'https://iiif.io/api/cookbook/recipe/0299-region/annotation/p0001-image',
                  type: 'Annotation',
                  motivation: 'painting',
                  body: {
                    id: 'https://iiif.io/api/cookbook/recipe/0299-region/body/b1',
                    type: 'SpecificResource',
                    source: {
                      id: 'https://iiif.io/api/image/3.0/example/reference/newspaper-p2/full/max/0/default.jpg',
                      type: 'Image',
                      format: 'image/jpeg',
                      width: 3536,
                      height: 4999,
                      service: [
                        {
                          id: 'https://iiif.io/api/image/3.0/example/reference/newspaper-p2',
                          type: 'ImageService3',
                          profile: 'level1',
                        },
                      ],
                    },
                    selector: {
                      type: 'ImageApiSelector',
                      region: '1768,2423,1768,2080',
                    },
                  },
                  target: 'https://iiif.io/api/cookbook/recipe/0299-region/canvas/p1',
                },
              ],
            },
          ],
        },
      ],
    });

    const resolved = resolveMedia(
      regionManifest,
      'https://iiif.io/api/cookbook/recipe/0299-region/canvas/p1',
    );
    expect(resolved.primary?.type).toBe('image');
    expect(resolved.primary?.src).toBe(
      'https://iiif.io/api/image/3.0/example/reference/newspaper-p2/info.json',
    );
    expect(resolved.primary?.region).toEqual({
      x: 1768,
      y: 2423,
      w: 1768,
      h: 2080,
      unit: 'pixel',
    });
  });

  it('resolves ImageApiSelector and URI rotation (0040-image-rotation-service)', () => {
    const rotationManifest = manifesto.parseManifest({
      '@context': 'http://iiif.io/api/presentation/3/context.json',
      id: 'https://iiif.io/api/cookbook/recipe/0040-image-rotation-service/manifest-service.json',
      type: 'Manifest',
      items: [
        {
          id: 'https://example.org/canvas/p1',
          type: 'Canvas',
          width: 2000,
          height: 1500,
          items: [
            {
              id: 'https://example.org/page/1',
              type: 'AnnotationPage',
              items: [
                {
                  id: 'https://example.org/anno/1',
                  type: 'Annotation',
                  motivation: 'painting',
                  body: {
                    type: 'SpecificResource',
                    source: {
                      id: 'https://example.org/iiif/img1/full/max/0/default.jpg',
                      type: 'Image',
                      format: 'image/jpeg',
                      service: [{ id: 'https://example.org/iiif/img1', type: 'ImageService3' }],
                    },
                    selector: { type: 'ImageApiSelector', rotation: '!90' },
                  },
                  target: 'https://example.org/canvas/p1',
                },
              ],
            },
          ],
        },
        {
          id: 'https://example.org/canvas/p2',
          type: 'Canvas',
          width: 2000,
          height: 1500,
          items: [
            {
              id: 'https://example.org/page/2',
              type: 'AnnotationPage',
              items: [
                {
                  id: 'https://example.org/anno/2',
                  type: 'Annotation',
                  motivation: 'painting',
                  body: {
                    id: 'https://example.org/iiif/img2/full/max/270/default.jpg',
                    type: 'Image',
                    format: 'image/jpeg',
                    service: [{ id: 'https://example.org/iiif/img2', type: 'ImageService3' }],
                  },
                  target: 'https://example.org/canvas/p2',
                },
              ],
            },
          ],
        },
      ],
    });

    const p1 = resolveMedia(rotationManifest, 'https://example.org/canvas/p1');
    expect(p1.primary?.src).toBe('https://example.org/iiif/img1/info.json');
    expect(p1.primary?.rotation).toBe(90);
    expect(p1.primary?.mirror).toBe(true);

    const p2 = resolveMedia(rotationManifest, 'https://example.org/canvas/p2');
    expect(p2.primary?.src).toBe('https://example.org/iiif/img2/info.json');
    expect(p2.primary?.rotation).toBe(270);
  });

  it('resolves localized Choice labels (0033-choice)', () => {
    const choiceManifest = manifesto.parseManifest({
      '@context': 'http://iiif.io/api/presentation/3/context.json',
      id: 'https://iiif.io/api/cookbook/recipe/0033-choice/manifest.json',
      type: 'Manifest',
      items: [
        {
          id: 'https://iiif.io/api/cookbook/recipe/0033-choice/canvas/p1',
          type: 'Canvas',
          width: 2000,
          height: 1271,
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
                        id: 'https://example.org/natural.jpg',
                        type: 'Image',
                        format: 'image/jpeg',
                        label: { en: ['Natural Light'], fr: ['Lumière naturelle'] },
                      },
                      {
                        id: 'https://example.org/xray.jpg',
                        type: 'Image',
                        format: 'image/jpeg',
                        label: { none: ['X-Ray'] },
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
    });

    const fr = resolveMedia(
      choiceManifest,
      'https://iiif.io/api/cookbook/recipe/0033-choice/canvas/p1',
      0,
      'fr',
    );
    expect(fr.primary?.label).toBe('Lumière naturelle');
    expect(fr.alternates).toHaveLength(1);
    expect(fr.alternates[0]?.label).toBe('X-Ray');
  });
});
