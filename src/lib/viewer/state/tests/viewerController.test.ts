import { afterEach, describe, expect, it } from 'vitest';
import { get } from 'svelte/store';
import * as manifesto from 'manifesto.js';
import { DEFAULT_IMAGE_FILTERS } from '../../../core/types/filters';
import { manifestsStore } from '../../../core/state/manifests';
import { createViewerController, resetManifestScopedState } from '../viewerController';
import { createViewerDerived } from '../viewerDerived';
import { createViewerState } from '../viewerState';

describe('viewerController manifest transitions', () => {
  it('clears state owned by the previous manifest without changing panel preferences', () => {
    const state = createViewerState({
      selectedCanvasIndex: 3,
      layoutMode: 'continuous',
      rotation: 90,
      viewBox: { x: 1, y: 2, w: 3, h: 4 },
    });

    state.selectedMediaIndex.set(2);
    state.layerOpacities.set({ layer: 0.5 });
    state.searchQuery.set('previous query');
    state.selectedSearchResultId.set('search-result');
    state.iiifSearchResults.set([{ id: 'search-result' } as never]);
    state.imageFilters.set({
      ...DEFAULT_IMAGE_FILTERS,
      brightness: 75,
    });
    state.activeAnnotationId.set('active-annotation');
    state.hoverAnnotationId.set('hover-annotation');
    state.mediaTime.set(42);
    state.mediaDuration.set(120);
    state.externalAnnotations.set({ canvas: [] });
    state.userAnnotations.set({ canvas: [] });
    state.showMetadata.set(true);
    state.showContents.set(true);

    resetManifestScopedState(state, { resetViewport: true });

    expect(get(state.selectedCanvasIndex)).toBe(0);
    expect(get(state.selectedMediaIndex)).toBe(0);
    expect(get(state.layoutMode)).toBe('single');
    expect(get(state.viewBox)).toBeNull();
    expect(get(state.zoom)).toBe(0);
    expect(get(state.rotation)).toBe(0);
    expect(get(state.layerOpacities)).toEqual({});
    expect(get(state.searchQuery)).toBe('');
    expect(get(state.selectedSearchResultId)).toBeNull();
    expect(get(state.iiifSearchResults)).toEqual([]);
    expect(get(state.imageFilters)).toEqual(DEFAULT_IMAGE_FILTERS);
    expect(get(state.activeAnnotationId)).toBeNull();
    expect(get(state.hoverAnnotationId)).toBeNull();
    expect(get(state.mediaTime)).toBe(0);
    expect(get(state.mediaDuration)).toBeUndefined();
    expect(get(state.externalAnnotations)).toEqual({});
    expect(get(state.userAnnotations)).toEqual({});

    // Visibility is governed by resource availability, not hard-coded here.
    expect(get(state.showMetadata)).toBe(true);
    expect(get(state.showContents)).toBe(true);
  });

  it('preserves an explicitly requested initial viewport', () => {
    const initialViewBox = { x: 1, y: 2, w: 3, h: 4 };
    const state = createViewerState({
      selectedCanvasIndex: 2,
      layoutMode: 'two-page',
      rotation: 180,
      viewBox: initialViewBox,
    });

    resetManifestScopedState(state, { resetViewport: false });

    expect(get(state.selectedCanvasIndex)).toBe(2);
    expect(get(state.layoutMode)).toBe('two-page');
    expect(get(state.rotation)).toBe(180);
    expect(get(state.viewBox)).toEqual(initialViewBox);
  });
});

describe('viewerController start canvas (0202-start-canvas)', () => {
  afterEach(() => {
    manifestsStore.set({});
  });

  const makeStartManifest = (id: string) => ({
    '@context': 'http://iiif.io/api/presentation/3/context.json',
    id,
    type: 'Manifest',
    label: { en: ['Start canvas book'] },
    start: { id: `${id}/canvas/p2`, type: 'Canvas' },
    items: [
      { id: `${id}/canvas/p1`, type: 'Canvas', width: 1000, height: 1500, items: [] },
      { id: `${id}/canvas/p2`, type: 'Canvas', width: 1000, height: 1500, items: [] },
    ],
  });

  it('selects the manifest start canvas when no explicit initialCanvasIndex is given', () => {
    const manifestId = 'https://example.org/start-book';
    const json = makeStartManifest(manifestId);
    const parsed = manifesto.parseManifest(json);
    manifestsStore.set({
      [manifestId]: {
        id: manifestId,
        json,
        manifesto: parsed,
        resourceType: 'manifest',
        canvases: [
          { id: `${manifestId}/canvas/p1`, index: 0 },
          { id: `${manifestId}/canvas/p2`, index: 1 },
        ],
        isFetching: false,
      },
    });

    const state = createViewerState({ manifestId });
    const derived = createViewerDerived(state);
    const controller = createViewerController({ state, derived, dispatch: () => undefined });

    expect(get(state.selectedCanvasIndex)).toBe(1);
    controller.destroy();
  });

  it('keeps an explicit config.initialCanvasIndex over manifest.start', () => {
    const manifestId = 'https://example.org/start-book-override';
    const json = makeStartManifest(manifestId);
    const parsed = manifesto.parseManifest(json);
    manifestsStore.set({
      [manifestId]: {
        id: manifestId,
        json,
        manifesto: parsed,
        resourceType: 'manifest',
        canvases: [
          { id: `${manifestId}/canvas/p1`, index: 0 },
          { id: `${manifestId}/canvas/p2`, index: 1 },
        ],
        isFetching: false,
      },
    });

    const state = createViewerState({
      manifestId,
      config: { initialCanvasIndex: 0 },
      selectedCanvasIndex: 0,
    });
    const derived = createViewerDerived(state);
    const controller = createViewerController({ state, derived, dispatch: () => undefined });

    expect(get(state.selectedCanvasIndex)).toBe(0);
    controller.destroy();
  });

  it('applies manifest continuous and individuals behaviors to layoutMode (0011)', () => {
    const manifestId = 'https://example.org/continuous-scroll';
    const json = {
      '@context': 'http://iiif.io/api/presentation/3/context.json',
      id: manifestId,
      type: 'Manifest',
      label: { en: ['Scroll'] },
      behavior: ['continuous'],
      items: [
        { id: `${manifestId}/canvas/p1`, type: 'Canvas', width: 1000, height: 1500, items: [] },
        { id: `${manifestId}/canvas/p2`, type: 'Canvas', width: 1000, height: 1500, items: [] },
      ],
    };
    const parsed = manifesto.parseManifest(json);
    manifestsStore.set({
      [manifestId]: {
        id: manifestId,
        json,
        manifesto: parsed,
        resourceType: 'manifest',
        canvases: [
          { id: `${manifestId}/canvas/p1`, index: 0 },
          { id: `${manifestId}/canvas/p2`, index: 1 },
        ],
        isFetching: false,
      },
    });

    const state = createViewerState({ manifestId });
    const derived = createViewerDerived(state);
    const controller = createViewerController({ state, derived, dispatch: () => undefined });

    expect(get(state.layoutMode)).toBe('continuous');
    controller.destroy();
  });
});
