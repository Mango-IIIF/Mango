import { get } from 'svelte/store';
import { mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { manifestsStore } from '../../core/state/manifests';
import {
  getCanvasAnnotations,
  hasExternalAnnotationRefs,
} from '../../iiif/annotationResolver';
import {
  resolveAnnotationJson,
  selectDisplayBodies,
} from '../../features/annotations/canonical';
import { parseManifest } from '../iiif/manifestoAdapter';
import {
  collectAnnotationPageRefs,
  createExternalAnnotationLoader,
} from '../iiif/externalAnnotations';
import { createViewerState } from '../state/viewerState';
import { createViewerDerived } from '../state/viewerDerived';
import { createAnnotationController } from '../state/controllers/AnnotationController';
import Viewer from '../../components/Viewer.svelte';
import { createIIIFSearchClient, mapIIIFSearchResult } from './derived';

const MANIFEST_ID = 'http://localhost:8089/iiif/3/item/445580/manifest';
const CANVAS_1 = 'http://localhost:8089/iiif/3/item/445580/canvas/1';
const CANVAS_2 = 'http://localhost:8089/iiif/3/item/445580/canvas/2';
const ANNOTATIONS_URL = 'http://localhost:8089/iiif/3/item/445580/annotations';
const SEARCH_URL = 'http://localhost:8089/iiif/3/item/445580/search';

const makeManifest = (overrides: Record<string, unknown> = {}) => ({
  '@context': 'http://iiif.io/api/presentation/3/context.json',
  id: MANIFEST_ID,
  type: 'Manifest',
  label: { en: ['Aberystwyth Castle'] },
  items: [
    {
      id: CANVAS_1,
      type: 'Canvas',
      width: 1100,
      height: 715,
      items: [
        {
          id: `${CANVAS_1}/page/painting`,
          type: 'AnnotationPage',
          items: [
            {
              id: `${CANVAS_1}/annotation/painting`,
              type: 'Annotation',
              motivation: 'painting',
              body: {
                id: 'https://example.org/image1.jpg',
                type: 'Image',
                format: 'image/jpeg',
                width: 1100,
                height: 715,
              },
              target: CANVAS_1,
            },
          ],
        },
      ],
    },
    {
      id: CANVAS_2,
      type: 'Canvas',
      width: 1100,
      height: 715,
      items: [
        {
          id: `${CANVAS_2}/page/painting`,
          type: 'AnnotationPage',
          items: [
            {
              id: `${CANVAS_2}/annotation/painting`,
              type: 'Annotation',
              motivation: 'painting',
              body: {
                id: 'https://example.org/image2.jpg',
                type: 'Image',
                format: 'image/jpeg',
                width: 1100,
                height: 715,
              },
              target: CANVAS_2,
            },
          ],
        },
      ],
    },
  ],
  ...overrides,
});

const SAMPLE_ANNOTATION_PAGE = {
  '@context': 'http://iiif.io/api/presentation/3/context.json',
  id: ANNOTATIONS_URL,
  type: 'AnnotationPage',
  items: [
    {
      id: 'http://localhost:8089/iiif/3/item/445580/annotation/1',
      type: 'Annotation',
      label: { en: ['The ruined tower'], cy: ['Y tŵr adfeiliedig'] },
      motivation: 'commenting',
      body: {
        type: 'Choice',
        items: [
          {
            type: 'TextualBody',
            language: ['en'],
            format: 'text/plain',
            value: "Only parts of the castle's towers and walls still stand.",
          },
          {
            type: 'TextualBody',
            language: ['cy'],
            format: 'text/plain',
            value: "Dim ond rhannau o dyrau a muriau'r castell sy'n sefyll heddiw.",
          },
        ],
      },
      target: {
        type: 'SpecificResource',
        source: {
          id: CANVAS_1,
          type: 'Canvas',
          partOf: [{ id: MANIFEST_ID, type: 'Manifest' }],
        },
        selector: {
          type: 'FragmentSelector',
          conformsTo: 'http://www.w3.org/TR/media-frags/',
          value: 'xywh=pixel:303,124,162,227',
        },
      },
    },
    {
      id: 'http://localhost:8089/iiif/3/item/445580/annotation/2',
      type: 'Annotation',
      motivation: 'tagging',
      body: [
        {
          type: 'TextualBody',
          language: ['en'],
          format: 'text/plain',
          value: 'Gorsedd stones',
        },
        {
          type: 'SpecificResource',
          source: 'http://www.wikidata.org/entity/Q5586875',
          label: { en: ['Gorsedd stones'], cy: ['Cylch yr Orsedd'] },
        },
      ],
      target: {
        type: 'SpecificResource',
        source: { id: CANVAS_1, type: 'Canvas' },
        selector: {
          type: 'SvgSelector',
          value: '<svg><polygon points="578,172 612,155 688,162" /></svg>',
        },
      },
    },
    {
      id: 'http://localhost:8089/iiif/3/item/445580/annotation/3',
      type: 'Annotation',
      motivation: 'identifying',
      body: {
        type: 'SpecificResource',
        purpose: 'identifying',
        source: 'http://www.wikidata.org/entity/Q319745',
        label: { en: ['Aberystwyth Castle'], cy: ['Castell Aberystwyth'] },
      },
      target: {
        id: CANVAS_1,
        type: 'Canvas',
        partOf: [{ id: MANIFEST_ID, type: 'Manifest' }],
      },
    },
    {
      id: 'http://localhost:8089/iiif/3/item/445580/annotation/4',
      type: 'Annotation',
      motivation: 'commenting',
      body: { type: 'TextualBody', value: 'Canvas 2 note', language: 'en' },
      target: `${CANVAS_2}#xywh=10,20,30,40`,
    },
  ],
};

afterEach(() => {
  manifestsStore.set({});
});

describe('Manifest-level annotations, setAnnotations panel availability, and SearchService2', () => {
  it('detects and loads external AnnotationPages referenced on the Manifest, caching the fetch across canvases', async () => {
    const manifestJson = makeManifest({
      annotations: [{ id: ANNOTATIONS_URL, type: 'AnnotationPage' }],
    });

    expect(hasExternalAnnotationRefs(manifestJson)).toBe(true);
    expect(collectAnnotationPageRefs(manifestJson)).toEqual([ANNOTATIONS_URL]);

    const fetcher = vi.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => SAMPLE_ANNOTATION_PAGE,
    } as Response);

    const loader = createExternalAnnotationLoader(fetcher);
    const canvas1Annotations = await loader.load(
      manifestJson.items[0],
      CANVAS_1,
      CANVAS_1,
      manifestJson,
      MANIFEST_ID,
    );
    expect(canvas1Annotations).toHaveLength(3);
    expect(canvas1Annotations.map((a) => a.id)).toEqual([
      'http://localhost:8089/iiif/3/item/445580/annotation/1',
      'http://localhost:8089/iiif/3/item/445580/annotation/2',
      'http://localhost:8089/iiif/3/item/445580/annotation/3',
    ]);
    expect(canvas1Annotations[0].rect).toEqual({ x: 303, y: 124, w: 162, h: 227 });
    expect(canvas1Annotations[1].polygon?.points).toHaveLength(3);

    const canvas2Annotations = await loader.load(
      manifestJson.items[1],
      CANVAS_2,
      CANVAS_2,
      manifestJson,
      MANIFEST_ID,
    );
    expect(canvas2Annotations).toHaveLength(1);
    expect(canvas2Annotations[0].id).toBe(
      'http://localhost:8089/iiif/3/item/445580/annotation/4',
    );
    // Manifest-level page is fetched once and reused across canvases.
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('reads inline manifest-level annotations filtered by canvas', () => {
    const manifestJson = makeManifest({
      annotations: [SAMPLE_ANNOTATION_PAGE],
    });
    const manifesto = parseManifest(manifestJson);

    const c1 = getCanvasAnnotations(manifesto, CANVAS_1, 0, manifestJson);
    const c2 = getCanvasAnnotations(manifesto, CANVAS_2, 1, manifestJson);
    expect(c1).toHaveLength(3);
    expect(c2).toHaveLength(1);
    expect(c2[0].text).toBe('Canvas 2 note');
  });

  it('enables annotationsAvailable for manifest-level refs, v3 canvas refs, and programmatic setAnnotations()', async () => {
    const plainManifest = makeManifest();
    const manifesto = parseManifest(plainManifest);

    manifestsStore.set({
      [MANIFEST_ID]: {
        id: MANIFEST_ID,
        json: plainManifest,
        manifesto,
        resourceType: 'manifest',
        canvases: [
          { id: CANVAS_1, index: 0, width: 1100, height: 715 },
          { id: CANVAS_2, index: 1, width: 1100, height: 715 },
        ],
        isFetching: false,
      },
    });

    const state = createViewerState({ manifestId: MANIFEST_ID });
    const derived = createViewerDerived(state);
    expect(get(derived.annotationsAvailable)).toBe(false);

    // Programmatic setAnnotations() with a W3C annotation (including string target) makes the panel appear.
    const controller = createAnnotationController({
      state,
      derived,
      emitEvent: () => undefined,
      emitStateChange: () => undefined,
      getCanvasId: () => CANVAS_1,
      getCanvasIndex: () => 0,
      setCanvasById: () => undefined,
      setPendingViewBox: () => undefined,
      applyViewBox: () => undefined,
    });
    await controller.setAnnotations([
      {
        id: 'https://example.org/anno/string-target',
        type: 'Annotation',
        motivation: 'commenting',
        body: { type: 'TextualBody', value: 'Hello via setAnnotations', language: 'en' },
        target: `${CANVAS_1}#xywh=10,10,50,50`,
      },
    ]);

    expect(get(derived.annotationsAvailable)).toBe(true);
    expect(get(derived.allowAnnotations)).toBe(true);
    expect(get(derived.annotations)).toHaveLength(1);

    // Manifest-level external annotation reference also makes annotationsAvailable true before fetching completes.
    const withManifestAnno = makeManifest({
      annotations: [{ id: ANNOTATIONS_URL, type: 'AnnotationPage' }],
    });
    manifestsStore.set({
      [MANIFEST_ID]: {
        id: MANIFEST_ID,
        json: withManifestAnno,
        manifesto: parseManifest(withManifestAnno),
        resourceType: 'manifest',
        canvases: [{ id: CANVAS_1, index: 0, width: 1100, height: 715 }],
        isFetching: false,
      },
    });
    const state2 = createViewerState({ manifestId: MANIFEST_ID });
    const derived2 = createViewerDerived(state2);
    expect(get(derived2.annotationsAvailable)).toBe(true);
    expect(get(derived2.allowAnnotations)).toBe(true);
  });

  it('detects Content Search 2.0 (SearchService2), Search 1.0, and legacy Search 0.x services', async () => {
    const v2Manifest = makeManifest({
      service: [{ id: SEARCH_URL, type: 'SearchService2' }],
    });
    manifestsStore.set({
      [MANIFEST_ID]: {
        id: MANIFEST_ID,
        json: v2Manifest,
        manifesto: parseManifest(v2Manifest),
        resourceType: 'manifest',
        canvases: [{ id: CANVAS_1, index: 0 }],
        isFetching: false,
      },
    });

    const state = createViewerState({ manifestId: MANIFEST_ID });
    const derived = createViewerDerived(state);
    expect(get(derived.searchAvailable)).toBe(true);
    expect(get(derived.allowSearch)).toBe(true);

    // Verify SearchService2 query execution and result mapping with TextQuoteSelector context.
    const searchResponse = {
      '@context': 'http://iiif.io/api/search/2/context.json',
      id: `${SEARCH_URL}?q=tower&page=0`,
      type: 'AnnotationPage',
      items: [SAMPLE_ANNOTATION_PAGE.items[0]],
      annotations: [
        {
          type: 'AnnotationPage',
          items: [
            {
              id: `${SEARCH_URL}?q=tower&page=0#match-1`,
              type: 'Annotation',
              motivation: 'contextualizing',
              target: {
                type: 'SpecificResource',
                source: SAMPLE_ANNOTATION_PAGE.items[0].id,
                selector: [
                  {
                    type: 'TextQuoteSelector',
                    prefix: "Only parts of the castle's ",
                    exact: 'tower',
                    suffix: 's and walls still stand.',
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const client = createIIIFSearchClient(
      v2Manifest,
      async () =>
        ({
          ok: true,
          status: 200,
          json: async () => searchResponse,
        }) as Response,
    );
    const hits = mapIIIFSearchResult(await client.search({ q: 'tower' }));
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({
      id: 'http://localhost:8089/iiif/3/item/445580/annotation/1',
      text: "Only parts of the castle's towers and walls still stand.",
      label: 'The ruined tower',
      canvasId: CANVAS_1,
      rect: { x: 303, y: 124, w: 162, h: 227 },
    });

    // Search 1.0 manifest
    const v1Manifest = makeManifest({
      service: {
        '@id': SEARCH_URL,
        '@type': 'SearchService1',
        profile: 'http://iiif.io/api/search/1/search',
      },
    });
    manifestsStore.set({
      [MANIFEST_ID]: {
        id: MANIFEST_ID,
        json: v1Manifest,
        manifesto: parseManifest(v1Manifest),
        resourceType: 'manifest',
        canvases: [{ id: CANVAS_1, index: 0 }],
        isFetching: false,
      },
    });
    expect(get(derived.searchAvailable)).toBe(true);

    // No search service
    const plain = makeManifest();
    manifestsStore.set({
      [MANIFEST_ID]: {
        id: MANIFEST_ID,
        json: plain,
        manifesto: parseManifest(plain),
        resourceType: 'manifest',
        canvases: [{ id: CANVAS_1, index: 0 }],
        isFetching: false,
      },
    });
    expect(get(derived.searchAvailable)).toBe(false);
  });

  it('projects SpecificResource Wikidata labels and annotation labels in the active language', async () => {
    const q7367404 = {
      id: 'http://localhost:8089/iiif/3/item/3026546/annotation/19',
      type: 'Annotation',
      motivation: 'identifying',
      body: {
        type: 'SpecificResource',
        purpose: 'identifying',
        source: 'http://www.wikidata.org/entity/Q7367404',
        label: { en: ['Rosario Mazzeo'], cy: ['Rosario Mazzeo'] },
      },
      target: {
        type: 'SpecificResource',
        source: { id: CANVAS_1, type: 'Canvas' },
        selector: { type: 'FragmentSelector', value: 'xywh=pixel:826,713,601,2102' },
      },
    };

    const resolvedEn = resolveAnnotationJson(q7367404, {
      canvasId: CANVAS_1,
      policy: { preferredLanguages: ['en'] },
    }).annotation;
    expect(resolvedEn?.text).toBe('Rosario Mazzeo');
    expect(resolvedEn?.textLanguage).toBe('en');
    expect(resolvedEn?.bodies?.[0].label).toBe('Rosario Mazzeo');
    expect(resolvedEn?.bodies?.[0].href).toBe('http://www.wikidata.org/entity/Q7367404');

    // Bilingual Choice tagging + SpecificResource (3026546 annotation/18)
    const shearwater = {
      id: 'http://localhost:8089/iiif/3/item/3026546/annotation/18',
      type: 'Annotation',
      motivation: 'tagging',
      body: [
        {
          type: 'Choice',
          items: [
            { type: 'TextualBody', language: 'en', format: 'text/plain', value: 'Manx Shearwater' },
            { type: 'TextualBody', language: 'cy', format: 'text/plain', value: 'Aderyn drycin Manaw' },
          ],
        },
        {
          type: 'SpecificResource',
          source: 'http://www.wikidata.org/entity/Q208405',
          label: { en: ['Manx Shearwater'], cy: ['Aderyn drycin Manaw'] },
        },
      ],
      target: {
        type: 'SpecificResource',
        source: { id: CANVAS_1, type: 'Canvas' },
        selector: { type: 'FragmentSelector', value: 'xywh=pixel:526,1359,338,206' },
      },
    };

    const tagEn = resolveAnnotationJson(shearwater, {
      canvasId: CANVAS_1,
      policy: { preferredLanguages: ['en'] },
    }).annotation!;
    expect(tagEn.text).toBe('Manx Shearwater');
    expect(tagEn.textLanguage).toBe('en');
    expect(selectDisplayBodies(tagEn.bodies, ['en'], tagEn.text)).toEqual([]);

    const tagCy = resolveAnnotationJson(shearwater, {
      canvasId: CANVAS_1,
      policy: { preferredLanguages: ['cy', 'en'] },
    }).annotation!;
    expect(tagCy.text).toBe('Aderyn drycin Manaw');
    expect(tagCy.textLanguage).toBe('cy');
    expect(tagCy.bodies?.find((b) => b.href)?.label).toBe('Aderyn drycin Manaw');
    expect(selectDisplayBodies(tagCy.bodies, ['cy', 'en'], tagCy.text)).toEqual([]);

    // Reactive language switching in derived stores (445580: ruined tower + Gorsedd stones + Aberystwyth Castle)
    const manifestJson = makeManifest({
      annotations: [SAMPLE_ANNOTATION_PAGE],
    });
    manifestsStore.set({
      [MANIFEST_ID]: {
        id: MANIFEST_ID,
        json: manifestJson,
        manifesto: parseManifest(manifestJson),
        resourceType: 'manifest',
        canvases: [{ id: CANVAS_1, index: 0, width: 1100, height: 715 }],
        isFetching: false,
      },
    });

    const state = createViewerState({ manifestId: MANIFEST_ID, config: { language: 'en' } });
    state.showAnnotations.set(true);
    const derived = createViewerDerived(state);

    let list = get(derived.annotations);
    expect(list[0].label).toBe('The ruined tower');
    expect(list[0].labelLanguage).toBe('en');
    expect(list[0].text).toBe("Only parts of the castle's towers and walls still stand.");
    expect(list[2].text).toBe('Aberystwyth Castle');
    expect(list[2].textLanguage).toBe('en');

    // Switch viewer language to Welsh (`cy`) — labels & Choice bodies update reactively
    state.config.set({ language: 'cy' });
    list = get(derived.annotations);
    expect(list[0].label).toBe('Y tŵr adfeiliedig');
    expect(list[0].labelLanguage).toBe('cy');
    expect(list[0].text).toBe("Dim ond rhannau o dyrau a muriau'r castell sy'n sefyll heddiw.");
    expect(list[1].bodies?.find((b) => b.href)?.label).toBe('Cylch yr Orsedd');
    expect(list[1].bodies?.find((b) => b.href)?.labelLanguage).toBe('cy');
    expect(list[2].text).toBe('Castell Aberystwyth');
    expect(list[2].textLanguage).toBe('cy');

    // Render AnnotationsPanel inside Viewer in Welsh and check DOM headings, bodies, lang attributes, and links
    if (typeof window.matchMedia !== 'function') {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        value: vi.fn().mockImplementation(() => ({
          matches: false,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        })),
      });
    }
    const host = document.createElement('div');
    document.body.appendChild(host);
    const viewer = mount(Viewer, {
      target: host,
      props: {
        manifestId: MANIFEST_ID,
        config: {
          language: 'cy',
          sidebar: { open: true, activePanel: 'annotations' },
        },
      },
    });
    await tick();
    await vi.waitFor(() => {
      expect(host.querySelectorAll('.annotation-list__item')).toHaveLength(3);
    });
    const labels = Array.from(host.querySelectorAll('.annotation-list__label')).map((el) => ({
      text: el.textContent?.trim(),
      lang: el.getAttribute('lang'),
    }));
    expect(labels).toEqual([
      { text: 'Y tŵr adfeiliedig', lang: 'cy' },
      { text: 'Gorsedd stones', lang: 'en' },
      { text: 'Castell Aberystwyth', lang: 'cy' },
    ]);
    const bodies = Array.from(host.querySelectorAll('.annotation-body--text')).map((el) => ({
      text: el.textContent?.trim(),
      lang: el.getAttribute('lang'),
    }));
    // Only the Welsh Choice alternative is shown for annotation 1; annotation 2's heading is not duplicated.
    expect(bodies).toEqual([
      {
        text: "Dim ond rhannau o dyrau a muriau'r castell sy'n sefyll heddiw.",
        lang: 'cy',
      },
    ]);
    const links = Array.from(host.querySelectorAll('.annotation-list__links a')).map((el) => ({
      text: el.textContent?.trim(),
      href: el.getAttribute('href'),
      lang: el.getAttribute('lang'),
    }));
    expect(links).toEqual([
      {
        text: 'Cylch yr Orsedd',
        href: 'http://www.wikidata.org/entity/Q5586875',
        lang: 'cy',
      },
      {
        text: 'http://www.wikidata.org/entity/Q319745',
        href: 'http://www.wikidata.org/entity/Q319745',
        lang: null,
      },
    ]);
    unmount(viewer);
    host.remove();
  });
});
