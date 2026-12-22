import { describe, expect, it } from 'vitest';
import {
  resolveCanvasMetadata,
  resolveManifestAttribution,
  resolveManifestDescription,
  resolveManifestGeoLocation,
  resolveManifestHomepages,
  resolveManifestRenderings,
  resolveManifestSeeAlso,
  resolveManifestStart,
  resolveManifestTitle,
  resolveMetadataItems,
} from '../manifestMetadata';

const cookbookLanguageManifest = {
  label: {
    en: ["Whistler's Mother"],
    fr: ['La Mère de Whistler'],
  },
  summary: {
    en: [
      "Arrangement in Grey and Black No. 1, also called Portrait of the Artist's Mother.",
    ],
    fr: [
      "Arrangement en gris et noir n°1, also called Portrait de la mère de l'artiste.",
    ],
  },
  metadata: [
    {
      label: {
        en: ['Creator'],
        fr: ['Auteur'],
      },
      value: {
        none: ['Whistler, James Abbott McNeill'],
      },
    },
    {
      label: {
        en: ['Subject'],
        fr: ['Sujet'],
      },
      value: {
        en: ['McNeill Anna Matilda, mother of Whistler (1804-1881)'],
        fr: ['McNeill Anna Matilda, mère de Whistler (1804-1881)'],
      },
    },
  ],
  requiredStatement: {
    label: {
      en: ['Held By'],
      fr: ['Détenu par'],
    },
    value: {
      none: ["Musée d'Orsay, Paris, France"],
    },
  },
};

describe('manifest metadata language maps', () => {
  it('uses raw IIIF language maps for metadata labels and values', () => {
    const items = resolveMetadataItems(null, cookbookLanguageManifest, 'fr');

    expect(items[0]).toEqual({
      label: 'Auteur',
      value: 'Whistler, James Abbott McNeill',
    });
    expect(items[1]).toEqual({
      label: 'Sujet',
      value: 'McNeill Anna Matilda, mère de Whistler (1804-1881)',
    });
  });

  it('uses raw IIIF language maps for title, summary, and required statement', () => {
    expect(resolveManifestTitle(null, cookbookLanguageManifest, 'fr')).toBe(
      'La Mère de Whistler',
    );
    expect(resolveManifestDescription(null, cookbookLanguageManifest, 'fr')).toBe(
      "Arrangement en gris et noir n°1, also called Portrait de la mère de l'artiste.",
    );
    expect(resolveManifestAttribution(null, cookbookLanguageManifest, 'fr')).toEqual({
      label: 'Détenu par',
      value: "Musée d'Orsay, Paris, France",
    });
  });

  it('resolves a manifest-level navPlace point', () => {
    const location = resolveManifestGeoLocation(
      null,
      {
        navPlace: {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: {
                label: {
                  en: ['The Laocoön Bronze'],
                  it: ['Bronzo Laocoonte e i suoi figli'],
                },
              },
              geometry: {
                type: 'Point',
                coordinates: [-118.4745559, 34.0776376],
              },
            },
          ],
        },
      },
      'it',
    );

    expect(location).toEqual({
      label: 'Bronzo Laocoonte e i suoi figli',
      lat: 34.0776376,
      lng: -118.4745559,
    });
  });

  it('returns null when the manifest has no navPlace point', () => {
    expect(resolveManifestGeoLocation(null, {}, 'en')).toBeNull();
  });

  it('resolves manifest-level homepage, seeAlso, and rendering links (0047, 0053, 0046)', () => {
    const manifest = {
      homepage: [
        {
          id: 'https://example.org/object/123',
          type: 'Text',
          label: { en: ['View on museum site'], fr: ['Voir sur le site du musée'] },
          format: 'text/html',
        },
      ],
      seeAlso: [
        {
          id: 'https://example.org/object/123.xml',
          type: 'Dataset',
          label: { en: ['MODS Metadata'] },
          format: 'application/xml',
          profile: 'http://www.loc.gov/standards/mods/v3/mods-3-6.xsd',
        },
      ],
      rendering: [
        {
          id: 'https://example.org/object/123.pdf',
          type: 'Text',
          label: { en: ['Download as PDF'] },
          format: 'application/pdf',
        },
      ],
    };

    expect(resolveManifestHomepages(undefined, manifest, 'fr')).toEqual([
      {
        id: 'https://example.org/object/123',
        label: 'Voir sur le site du musée',
        format: 'text/html',
      },
    ]);

    expect(resolveManifestSeeAlso(undefined, manifest, 'en')).toEqual([
      {
        id: 'https://example.org/object/123.xml',
        label: 'MODS Metadata',
        format: 'application/xml',
        profile: 'http://www.loc.gov/standards/mods/v3/mods-3-6.xsd',
      },
    ]);

    expect(resolveManifestRenderings(undefined, manifest, 'en')).toEqual([
      {
        id: 'https://example.org/object/123.pdf',
        label: 'Download as PDF',
        format: 'application/pdf',
      },
    ]);
  });

  it('resolves Presentation 3 start canvas, SpecificResource start, and Presentation 2 startCanvas (0202, 0015)', () => {
    expect(
      resolveManifestStart(undefined, {
        start: { id: 'https://example.org/canvas/p2', type: 'Canvas' },
      }),
    ).toEqual({ canvasId: 'https://example.org/canvas/p2' });

    expect(
      resolveManifestStart(undefined, {
        start: {
          type: 'SpecificResource',
          source: 'https://example.org/canvas/p3',
          selector: { type: 'PointSelector', t: 120.5 },
        },
      }),
    ).toEqual({ canvasId: 'https://example.org/canvas/p3', time: 120.5 });

    expect(
      resolveManifestStart(undefined, {
        start: {
          type: 'SpecificResource',
          source: { id: 'https://example.org/canvas/p4', type: 'Canvas' },
          selector: { type: 'FragmentSelector', value: 'xywh=10,20,300,400' },
        },
      }),
    ).toEqual({
      canvasId: 'https://example.org/canvas/p4',
      xywh: { x: 10, y: 20, w: 300, h: 400 },
    });

    expect(
      resolveManifestStart(undefined, {
        sequences: [{ startCanvas: 'https://example.org/v2/canvas/2' }],
      }),
    ).toEqual({ canvasId: 'https://example.org/v2/canvas/2' });
  });

  it('preserves multi-value language map arrays on metadata items (0118)', () => {
    const manifest = {
      metadata: [
        {
          label: { en: ['Creators'] },
          value: {
            en: ['Jane Doe', 'John Smith', 'Ada Lovelace'],
          },
        },
      ],
    };

    const items = resolveMetadataItems(undefined, manifest, 'en');
    expect(items).toEqual([
      {
        label: 'Creators',
        value: 'Jane Doe John Smith Ada Lovelace',
        values: ['Jane Doe', 'John Smith', 'Ada Lovelace'],
      },
    ]);
  });

  it('resolves canvas-level metadata, summary, rights, and links (0029)', () => {
    const manifest = {
      items: [
        {
          id: 'https://example.org/canvas/1',
          type: 'Canvas',
          label: { en: ['Folio 1r'], fr: ['Folio 1r'] },
          summary: { en: ['Opening illuminated page'] },
          rights: 'https://creativecommons.org/licenses/by/4.0/',
          requiredStatement: {
            label: { en: ['Credit'] },
            value: { en: ['Special Collections'] },
          },
          metadata: [
            {
              label: { en: ['Inscriptions'] },
              value: { en: ['Line 1', 'Line 2'] },
            },
          ],
          homepage: [
            {
              id: 'https://example.org/canvas/1/page',
              label: { en: ['Canvas record'] },
            },
          ],
          rendering: [
            {
              id: 'https://example.org/canvas/1.txt',
              label: { en: ['Plain text'] },
              format: 'text/plain',
            },
          ],
          seeAlso: [
            {
              id: 'https://example.org/canvas/1.xml',
              label: { en: ['ALTO XML'] },
              format: 'application/xml',
            },
          ],
        },
      ],
    };

    const canvasMeta = resolveCanvasMetadata(
      manifest,
      'https://example.org/canvas/1',
      0,
      'en',
    );

    expect(canvasMeta).toEqual({
      label: 'Folio 1r',
      summary: 'Opening illuminated page',
      attribution: { label: 'Credit', value: 'Special Collections' },
      licence: 'https://creativecommons.org/licenses/by/4.0/',
      metadata: [
        {
          label: 'Inscriptions',
          value: 'Line 1 Line 2',
          values: ['Line 1', 'Line 2'],
        },
      ],
      homepages: [
        {
          id: 'https://example.org/canvas/1/page',
          label: 'Canvas record',
        },
      ],
      renderings: [
        {
          id: 'https://example.org/canvas/1.txt',
          label: 'Plain text',
          format: 'text/plain',
        },
      ],
      seeAlso: [
        {
          id: 'https://example.org/canvas/1.xml',
          label: 'ALTO XML',
          format: 'application/xml',
        },
      ],
    });

    expect(resolveCanvasMetadata({ items: [{ id: 'empty' }] }, 'empty', 0, 'en')).toBeNull();
  });
});
