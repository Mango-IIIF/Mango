import { derived, readable } from 'svelte/store';
import { pickCanvasFromManifest } from '../iiif/thumbnails';
import { createExternalAnnotationLoader } from '../iiif/externalAnnotations';
import type { ResolvedAnnotation } from '../../iiif/annotationResolver';
import type { ViewerStateStores } from '../state/viewerState';
import type { ViewerDerivedStores } from '../state/viewerDerived';

const resolveCanvasKey = (canvasId: string | null, index: number): string =>
  canvasId || `index-${index}`;

const updateRecord = (
  current: Record<string, ResolvedAnnotation[]>,
  key: string,
  value: ResolvedAnnotation[],
) => ({ ...current, [key]: value });

const readManifestId = (json: unknown, fallback?: string): string | undefined => {
  if (json && typeof json === 'object') {
    const record = json as Record<string, unknown>;
    const id = record.id ?? record['@id'];
    if (typeof id === 'string' && id) return id;
  }
  return fallback;
};

export const createExternalAnnotationEffects = ({
  state,
  derived: derivedStores,
}: {
  state: ViewerStateStores;
  derived: ViewerDerivedStores;
}) => {
  const loader = createExternalAnnotationLoader();
  const unsubscribers: Array<() => void> = [];
  const loadedStylesheets = new Set<string>();
  const inflightStylesheets = new Set<string>();

  const externalLoad = derived(
    [derivedStores.manifestEntry, derivedStores.canvases, state.selectedCanvasIndex],
    ([entry, canvases, index]) => {
      if (!entry?.manifesto || canvases.length === 0) {
        return;
      }
      const canvas = canvases[index];
      const canvasJson = pickCanvasFromManifest(entry.manifesto, canvas?.id, index);
      const canvasKey = resolveCanvasKey(canvas?.id ?? null, index);
      const manifestSource = entry.json ?? entry.manifesto;
      const manifestId = readManifestId(entry.json, entry.id);
      void loader
        .load(canvasJson, canvasKey, canvas?.id, manifestSource, manifestId)
        .then((items) => {
          state.externalAnnotations.update((current) => {
            const updated = updateRecord(current, canvasKey, items);
            return updated;
          });
        })
        .catch((error) => {
          console.error('[Mango ExternalAnnotationEffects] Error loading external annotations:', error);
        });
    },
  );
  unsubscribers.push(externalLoad.subscribe(() => undefined));

  // External annotation stylesheets are never fetched by default; only when the
  // host explicitly opts in via `config.annotations.loadExternalStylesheets`.
  // Even then, fetched CSS text is only stored for allowlisted parsing in `style.ts`
  // and is never injected into the DOM as a `<link>` or `<style>`.
  const configStore = state.config ?? readable(undefined);
  const annotationsStore = derivedStores.annotations ?? readable([]);
  const stylesheetLoad = derived(
    [configStore, annotationsStore],
    ([config, annotations]) => {
      if (!config?.annotations?.loadExternalStylesheets || !state.annotationStylesheets) {
        return;
      }
      const urls = new Set<string>();
      for (const annotation of annotations) {
        for (const url of annotation.stylesheets ?? []) {
          if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
            urls.add(url);
          }
        }
      }
      for (const url of urls) {
        if (loadedStylesheets.has(url) || inflightStylesheets.has(url)) continue;
        inflightStylesheets.add(url);
        void fetch(url)
          .then(async (response) => {
            if (!response.ok) return;
            const cssText = await response.text();
            loadedStylesheets.add(url);
            state.annotationStylesheets.update((current) => ({
              ...current,
              [url]: cssText,
            }));
          })
          .catch(() => {
            // Silently ignore CORS / network failures; annotations fall back to theme styling.
          })
          .finally(() => {
            inflightStylesheets.delete(url);
          });
      }
    },
  );
  unsubscribers.push(stylesheetLoad.subscribe(() => undefined));

  const destroy = () => {
    loader.clear();
    loadedStylesheets.clear();
    inflightStylesheets.clear();
    for (const unsubscribe of unsubscribers) {
      unsubscribe();
    }
  };

  const reset = () => {
    loader.clear();
  };

  return { destroy, reset };
};
