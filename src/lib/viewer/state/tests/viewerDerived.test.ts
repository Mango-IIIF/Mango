import { describe, it, expect } from "vitest";
import { get } from "svelte/store";
import * as manifesto from "manifesto.js";
import { manifestsStore } from "../../../core/state/manifests";
import { createViewerDerived } from "../viewerDerived";
import { createViewerState } from "../viewerState";

describe("viewerDerived - activeLayoutImages", () => {
  const mockCanvases = [
    {
      id: "c0",
      index: 0,
      width: 800,
      height: 1200,
      getImages: () => [
        {
          getResource: () => ({
            id: "img-c0",
            type: "dctypes:Image",
            format: "image/jpeg",
            service: {
              id: "service-c0",
            },
          }),
        },
      ],
    },
    {
      id: "c1",
      index: 1,
      width: 800,
      height: 1200,
      getImages: () => [
        {
          getResource: () => ({
            id: "img-c1",
            type: "dctypes:Image",
            format: "image/jpeg",
            service: {
              id: "service-c1",
            },
          }),
        },
      ],
    },
    {
      id: "c2",
      index: 2,
      width: 800,
      height: 1200,
      getImages: () => [
        {
          getResource: () => ({
            id: "img-c2",
            type: "dctypes:Image",
            format: "image/jpeg",
            service: {
              id: "service-c2",
            },
          }),
        },
      ],
    },
    {
      id: "c3",
      index: 3,
      width: 800,
      height: 1200,
      getImages: () => [
        {
          getResource: () => ({
            id: "img-c3",
            type: "dctypes:Image",
            format: "image/jpeg",
            service: {
              id: "service-c3",
            },
          }),
        },
      ],
    },
    {
      id: "c4",
      index: 4,
      width: 800,
      height: 1200,
      getImages: () => [
        {
          getResource: () => ({
            id: "img-c4",
            type: "dctypes:Image",
            format: "image/jpeg",
            service: {
              id: "service-c4",
            },
          }),
        },
      ],
    },
  ];

  const mockManifesto = {
    getSequences: () => [
      {
        getCanvases: () => mockCanvases,
      },
    ],
  };

  it("should return single canvas in single layout mode", () => {
    // Populate the global manifestsStore with pre-parsed canvases array
    manifestsStore.set({
      "test-manifest": {
        id: "test-manifest",
        manifesto: mockManifesto as any,
        canvases: mockCanvases as any,
        isFetching: false,
        error: "",
      },
    });

    const state = createViewerState({ manifestId: "test-manifest" });
    const derivedStore = createViewerDerived(state);

    state.selectedCanvasIndex.set(2);
    state.layoutMode.set("single");

    let value: any[] = [];
    derivedStore.activeLayoutImages.subscribe((val) => {
      value = val;
    })();

    expect(value.length).toBe(1);
    expect(value[0].id).toBe("c2");
    expect(value[0].index).toBe(2);
  });

  it("should return the first two canvases at index 0 in two-page mode", () => {
    manifestsStore.set({
      "test-manifest": {
        id: "test-manifest",
        manifesto: mockManifesto as any,
        canvases: mockCanvases as any,
        isFetching: false,
        error: "",
      },
    });

    const state = createViewerState({ manifestId: "test-manifest" });
    const derivedStore = createViewerDerived(state);

    state.selectedCanvasIndex.set(0);
    state.layoutMode.set("two-page");

    let value: any[] = [];
    derivedStore.activeLayoutImages.subscribe((val) => {
      value = val;
    })();

    expect(value.length).toBe(2);
    expect(value[0].id).toBe("c0");
    expect(value[0].index).toBe(0);
    expect(value[1].id).toBe("c1");
    expect(value[1].index).toBe(1);
  });

  it("should keep an odd-indexed canvas in its stable spread", () => {
    manifestsStore.set({
      "test-manifest": {
        id: "test-manifest",
        manifesto: mockManifesto as any,
        canvases: mockCanvases as any,
        isFetching: false,
        error: "",
      },
    });

    const state = createViewerState({ manifestId: "test-manifest" });
    const derivedStore = createViewerDerived(state);

    state.selectedCanvasIndex.set(1);
    state.layoutMode.set("two-page");

    let value: any[] = [];
    derivedStore.activeLayoutImages.subscribe((val) => {
      value = val;
    })();

    expect(value.length).toBe(2);
    expect(value[0].id).toBe("c0");
    expect(value[1].id).toBe("c1");
  });

  it("should return all canvases in continuous scroll mode", () => {
    manifestsStore.set({
      "test-manifest": {
        id: "test-manifest",
        manifesto: mockManifesto as any,
        canvases: mockCanvases as any,
        isFetching: false,
        error: "",
      },
    });

    const state = createViewerState({ manifestId: "test-manifest" });
    const derivedStore = createViewerDerived(state);

    state.selectedCanvasIndex.set(0);
    state.layoutMode.set("continuous");

    let value: any[] = [];
    derivedStore.activeLayoutImages.subscribe((val) => {
      value = val;
    })();

    expect(value.length).toBe(5);
    expect(value.map((v) => v.id)).toEqual(["c0", "c1", "c2", "c3", "c4"]);
  });

  it("keeps thumbnail navigation available on a missing image canvas", () => {
    const canvasesWithMissing = mockCanvases.map((canvas, index) =>
      index === 1 ? { ...canvas, getImages: () => [] } : canvas,
    );
    const manifestoWithMissing = {
      getSequences: () => [
        {
          getCanvases: () => canvasesWithMissing,
        },
      ],
    };

    manifestsStore.set({
      "missing-image-manifest": {
        id: "missing-image-manifest",
        manifesto: manifestoWithMissing as any,
        canvases: canvasesWithMissing as any,
        isFetching: false,
        error: "",
      },
    });

    const state = createViewerState({ manifestId: "missing-image-manifest" });
    const derivedStore = createViewerDerived(state);
    state.selectedCanvasIndex.set(1);

    let mediaType: string | null = "image";
    let allowThumbnails = false;
    const unsubscribeMedia = derivedStore.mediaType.subscribe((value) => {
      mediaType = value;
    });
    const unsubscribeThumbnails = derivedStore.allowThumbnails.subscribe(
      (value) => {
        allowThumbnails = value;
      },
    );

    expect(mediaType).toBeNull();
    expect(allowThumbnails).toBe(true);

    unsubscribeMedia();
    unsubscribeThumbnails();
  });

  it("exposes manifest audio while the AV model is still resolving", () => {
    const canvasId = "https://example.org/canvas/audio";
    const audioUrl = "https://example.org/media/audio.mp3";
    const manifest = manifesto.parseManifest({
      "@context": "http://iiif.io/api/presentation/3/context.json",
      id: "audio-manifest",
      type: "Manifest",
      label: { en: ["Audio"] },
      items: [
        {
          id: canvasId,
          type: "Canvas",
          duration: 183,
          items: [
            {
              id: `${canvasId}/page`,
              type: "AnnotationPage",
              items: [
                {
                  id: `${canvasId}/annotation`,
                  type: "Annotation",
                  motivation: "painting",
                  target: canvasId,
                  body: {
                    id: audioUrl,
                    type: "Sound",
                    format: "audio/mpeg",
                    duration: 183,
                  },
                },
              ],
            },
          ],
        },
      ],
    });

    manifestsStore.set({
      "audio-manifest": {
        id: "audio-manifest",
        manifesto: manifest,
        canvases: [{ id: canvasId, index: 0, duration: 183 } as any],
        isFetching: false,
        error: "",
      },
    });

    const derivedStore = createViewerDerived(
      createViewerState({ manifestId: "audio-manifest" }),
    );

    expect(get(derivedStore.mediaSources)).toEqual([
      expect.objectContaining({ type: "audio", src: audioUrl, duration: 183 }),
    ]);
  });

  it("applies cover-first paged spreads, non-paged foldouts, viewingDirection, book ToC, and canvas metadata", () => {
    const manifestJson = {
      "@context": "http://iiif.io/api/presentation/3/context.json",
      id: "paged-rtl-book",
      type: "Manifest",
      viewingDirection: "right-to-left",
      behavior: ["paged"],
      items: [
        { id: "c0", metadata: [{ label: { en: ["Note"] }, value: { en: ["Front cover"] } }] },
        { id: "c1" },
        { id: "c2" },
        { id: "c3", behavior: ["non-paged"] },
        { id: "c4" },
      ],
      structures: [
        {
          id: "https://example.org/range/1",
          type: "Range",
          label: { en: ["Chapter 1"] },
          items: [{ id: "c1", type: "Canvas" }],
        },
      ],
    };

    manifestsStore.set({
      "paged-rtl-book": {
        id: "paged-rtl-book",
        json: manifestJson,
        manifesto: mockManifesto as any,
        canvases: mockCanvases as any,
        isFetching: false,
        error: "",
      },
    });

    const state = createViewerState({ manifestId: "paged-rtl-book" });
    const derivedStore = createViewerDerived(state);
    state.layoutMode.set("two-page");

    expect(get(derivedStore.viewingDirection)).toBe("right-to-left");
    expect(get(derivedStore.bookChaptersAvailable)).toBe(true);
    expect(get(derivedStore.contentsAvailable)).toBe(true);
    expect(get(derivedStore.canvasMetadata)?.metadata).toEqual([
      { label: "Note", value: "Front cover" },
    ]);

    // Index 0 in a paged manifest renders solo as the front cover
    state.selectedCanvasIndex.set(0);
    expect(get(derivedStore.activeLayoutImages).map((img) => img.id)).toEqual(["c0"]);

    // Index 1 & 2 pair together
    state.selectedCanvasIndex.set(1);
    expect(get(derivedStore.activeLayoutImages).map((img) => img.id)).toEqual(["c1", "c2"]);

    // Index 3 has behavior: ['non-paged'] (foldout) and renders solo
    state.selectedCanvasIndex.set(3);
    expect(get(derivedStore.activeLayoutImages).map((img) => img.id)).toEqual(["c3"]);
  });
});
