import type { CanonicalAnnotation, Diagnostic } from '@mango-iiif/w3c-parser';
import type { IIIFIdentifiable } from '../core/types/iiif';
import { resolveAnnotationJson } from '../features/annotations/canonical';
import type { AnnotationEditability, AnnotationProvenance } from '../features/annotations/model';
import type { PresentationHints } from '../features/annotations/style';

export type AnnotationRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type AnnotationPoint = {
  x: number;
  y: number;
};

export type AnnotationPolygon = {
  points: AnnotationPoint[];
  svg?: string;
};

/** An SVG selector that describes an open path rather than a closed shape. */
const svgDescribesOpenPath = (svg: string | undefined): boolean =>
  Boolean(svg && (svg.includes('<polyline') || svg.includes('<line')));

/**
 * Whether an annotation's points describe an open path.
 *
 * Every path shape is carried in the single `polygon` slot, so `polygon` alone
 * cannot say whether the last point joins back to the first. `shapeType` is the
 * answer and every producer sets it; the SVG sniff behind it is only for legacy
 * v2 annotations that arrive as a bare SvgSelector with no shape recorded.
 *
 * Shared so that annotation-aware viewer features
 * cannot disagree about the same annotation — they did, and a freehand drawn as
 * an open curve came back closed and filled once committed.
 */
export const isOpenPathAnnotation = (
  annotation: Pick<ResolvedAnnotation, 'shapeType' | 'polygon'>,
): boolean => {
  if (annotation.shapeType === 'freehand' || annotation.shapeType === 'line') return true;
  if (annotation.shapeType === 'polygon') return false;
  return svgDescribesOpenPath(annotation.polygon?.svg);
};

export type AnnotationTime = {
  start: number;
  end?: number;
};

export type AnnotationBody = {
  /** Canonical path used to address this body without flattening siblings. */
  path?: string;
  type: 'text' | 'html' | 'image' | 'unknown';
  value?: string;
  /** Localized display label on a body resource (e.g. a Wikidata SpecificResource). */
  label?: string;
  /** BCP 47 language tag of the selected `label`, when known. */
  labelLanguage?: string;
  format?: string;
  language?: string;
  textDirection?: string;
  purpose?: string;
  src?: string;
  /** Web link to the resource a body points at, e.g. a Wikidata entity. */
  href?: string;
  /** Canonical path of the enclosing `Choice` container when this body is one alternative. */
  choiceGroup?: string;
  styleClass?: string;
  style?: string;
};

/**
 * Mango's rendering and search view of an annotation.
 *
 * A projection, not a document. `document` is the canonical annotation this was
 * read from and every edit is applied there; the fields below are what the
 * stage, the list, and the inspector need in order to draw and describe it. An
 * annotation with no `document` came from somewhere that has not adopted the
 * canonical model yet, and cannot be exported losslessly.
 */
export type ResolvedAnnotation = {
  id: string;
  shapeType?: 'rect' | 'point' | 'polygon' | 'freehand' | 'line';
  rect?: AnnotationRect;
  time?: AnnotationTime;
  point?: AnnotationPoint;
  polygon?: AnnotationPolygon;
  text?: string;
  /** BCP 47 language tag of the selected `text`, when known. */
  textLanguage?: string;
  label?: string;
  /** BCP 47 language tag of the selected `label`, when known. */
  labelLanguage?: string;
  /** Display label of the enclosing AnnotationPage (e.g. "Environmental Noise" in Cookbook 0103). */
  pageLabel?: string;
  /** Private note. Mango application data, never a body. See `profile.ts`. */
  notes?: string;
  tags?: string[];
  bodies?: AnnotationBody[];
  motivation?: string[];
  /** External stylesheet IRIs referenced by the annotation. Never fetched. */
  stylesheets?: string[];
  targetStyleClass?: string;
  /** Legacy Mango inline `target.style`. Read for migration; never written. */
  targetStyle?: string;
  /** Presentation hints resolved from the stylesheet or a legacy inline style. */
  styleHints?: PresentationHints;
  /** The canonical document this projects. The authority for every edit. */
  document?: CanonicalAnnotation;
  /** Canonical path of the target that produced this projection's geometry. */
  targetPath?: string;
  /** Canonical path of the selector that produced the geometry, when one did. */
  selectorPath?: string;
  provenance?: AnnotationProvenance;
  editability?: AnnotationEditability;
  diagnostics?: Diagnostic[];
};

/**
 * Extracts the id from an IIIF identifiable value (string, {id}, or {@id})
 */
const extractPlainLangLabel = (value: unknown): string | undefined => {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === 'string' && item.trim()) return item.trim();
      const rec = asRecord(item);
      const val = rec?.['@value'] ?? rec?.value;
      if (typeof val === 'string' && val.trim()) return val.trim();
    }
    return undefined;
  }
  const rec = asRecord(value);
  if (!rec) return undefined;
  const preferredKeys = ['en', 'none', ...Object.keys(rec)];
  for (const key of preferredKeys) {
    const entry = rec[key];
    const resolved = extractPlainLangLabel(entry);
    if (resolved) return resolved;
  }
  return undefined;
};

const readPageLabel = (page: unknown): string | undefined => {
  const rec = asRecord(page);
  if (!rec) return undefined;
  const raw = readProp(page, 'label');
  const fromProp = extractPlainLangLabel(raw);
  if (fromProp) return fromProp;
  const getLabel = rec.getLabel;
  if (typeof getLabel === 'function') {
    const labelObj = (getLabel as () => unknown).call(page);
    if (Array.isArray(labelObj)) {
      for (const item of labelObj) {
        const itemRec = asRecord(item);
        const val = itemRec?.value ?? itemRec?.['@value'];
        if (typeof val === 'string' && val.trim()) return val.trim();
      }
    }
    const fromGetter = extractPlainLangLabel(labelObj);
    if (fromGetter) return fromGetter;
  }
  return undefined;
};

const withPageLabel = (
  resolved: ResolvedAnnotation | null,
  pageLabel?: string,
): ResolvedAnnotation | null => {
  if (!resolved || !pageLabel || resolved.pageLabel) return resolved;
  return { ...resolved, pageLabel };
};

/**
 * Extracts the id from an IIIF identifiable value (string, {id}, or {@id})
 */
const readId = (value: unknown): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    if ('id' in value && typeof value.id === 'string') return value.id;
    if ('@id' in value && typeof value['@id'] === 'string') return value['@id'];
  }
  return '';
};

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : null;

const normaliseList = (value: unknown): unknown[] =>
  value == null ? [] : Array.isArray(value) ? value : [value];

const readProp = (value: unknown, prop: string): unknown => {
  const record = asRecord(value);
  if (!record) return undefined;
  const getter = record.getProperty;
  if (typeof getter === 'function') {
    const val = (getter as (name: string) => unknown).call(value, prop);
    if (val !== undefined) return val;
  }
  return record[prop];
};

const stripFragmentAndQuery = (id: string): string =>
  id.split('#')[0]?.split('?')[0] ?? id;

const collectResourceIds = (resource: unknown, into: Set<string>, depth = 0): void => {
  if (!resource || typeof resource !== 'object' || depth > 8) return;
  const id = readId(resource);
  if (id) into.add(stripFragmentAndQuery(id));

  for (const service of normaliseList(readProp(resource, 'service'))) {
    const serviceId = readId(service);
    if (serviceId) into.add(stripFragmentAndQuery(serviceId));
  }

  const source = readProp(resource, 'source');
  if (source) collectResourceIds(source, into, depth + 1);

  for (const item of normaliseList(readProp(resource, 'items'))) {
    collectResourceIds(item, into, depth + 1);
  }
};

const collectCanvasPaintingResources = (canvas: unknown): unknown[] => {
  if (!canvas || typeof canvas !== 'object') return [];
  const resources: unknown[] = [];
  const canvasObj = canvas as {
    getContent?: () => unknown[];
    getImages?: () => unknown[];
    items?: Array<{ items?: unknown[] }>;
    images?: unknown[];
  };

  const pushAnnotationAndBodies = (annotation: unknown) => {
    if (!annotation || typeof annotation !== 'object') return;
    resources.push(annotation);
    const annoObj = annotation as {
      getBody?: () => unknown | unknown[];
      getResource?: () => unknown;
    };
    const bodies = [
      ...(typeof annoObj.getBody === 'function' ? normaliseList(annoObj.getBody()) : []),
      ...(typeof annoObj.getResource === 'function' ? normaliseList(annoObj.getResource()) : []),
      ...normaliseList(readProp(annotation, 'body')),
      ...normaliseList(readProp(annotation, 'resource')),
    ];
    for (const body of bodies) {
      if (!body || typeof body !== 'object') continue;
      resources.push(body);
      const source = readProp(body, 'source');
      if (source && typeof source === 'object') resources.push(source);
      for (const item of normaliseList(readProp(body, 'items'))) {
        if (item && typeof item === 'object') resources.push(item);
      }
    }
  };

  if (typeof canvasObj.getContent === 'function') {
    for (const annotation of canvasObj.getContent()) pushAnnotationAndBodies(annotation);
  }
  if (typeof canvasObj.getImages === 'function') {
    for (const annotation of canvasObj.getImages()) pushAnnotationAndBodies(annotation);
  }
  for (const page of normaliseList(canvasObj.items)) {
    for (const annotation of normaliseList(asRecord(page)?.items)) {
      pushAnnotationAndBodies(annotation);
    }
  }
  for (const annotation of normaliseList(canvasObj.images)) {
    pushAnnotationAndBodies(annotation);
  }

  return resources;
};

/**
 * Collects every valid target IRI on a canvas: the canvas ID itself plus the
 * IDs of its painting annotations, painted image/Choice bodies, and their
 * Image API services (IIIF Cookbook recipe 0326).
 */
export const collectCanvasTargetIds = (canvas: unknown, canvasId?: string): Set<string> => {
  const ids = new Set<string>();
  if (canvasId) ids.add(stripFragmentAndQuery(canvasId));
  const ownId = readId(canvas);
  if (ownId) ids.add(stripFragmentAndQuery(ownId));
  for (const resource of collectCanvasPaintingResources(canvas)) {
    collectResourceIds(resource, ids);
  }
  return ids;
};

const collectNestedAnnotationEntries = (canvas: unknown): unknown[] => {
  const entries: unknown[] = [];
  for (const resource of collectCanvasPaintingResources(canvas)) {
    const annos = readProp(resource, 'annotations');
    if (annos) entries.push(...normaliseList(annos));
  }
  return entries;
};

const isAnnotationObject = (value: unknown): boolean => {
  const record = asRecord(value);
  if (!record) return false;
  const type = String(record.type ?? record['@type'] ?? '').toLowerCase();
  return type === 'annotation' || type === 'oa:annotation';
};

/**
 * Collects annotation items from an annotation page
 */
const collectAnnotationItems = (page: unknown): unknown[] => {
  if (!page || typeof page !== 'object') return [];
  // Some annotation servers answer a page request with the bare list rather
  // than an AnnotationList wrapping it — Simple Annotation Server's
  // `/annotation/search?uri=` does. The annotations inside are ordinary ones,
  // so the only thing missing was the envelope.
  if (Array.isArray(page)) return page;
  if (isAnnotationObject(page)) return [page];
  const pageObj = page as Record<string, unknown>;
  if (Array.isArray(pageObj.items)) return pageObj.items;
  if (Array.isArray(pageObj.resources)) return pageObj.resources;
  return [];
};

/**
 * Whether an annotation paints the Canvas rather than commenting on it.
 *
 * Presentation 2 used `sc:painting` for transcriptions as well as for the
 * image, so the motivation alone does not settle it — an image body does. A
 * painting annotation with an image body is the Canvas content, already handled
 * by the media resolver, and showing it in the annotation list would offer the
 * user the photograph as something to annotate.
 */
const isCanvasContent = (
  motivations: readonly string[],
  bodies: readonly AnnotationBody[],
): boolean =>
  motivations.some(
    (value) => value === 'painting' || value.endsWith(':painting') || value.endsWith('/painting'),
  ) && bodies.some((body) => body.type === 'image');

/**
 * Resolves a single IIIF annotation through the canonical parser.
 *
 * Mango no longer reads selectors, SVG, fragments, or bodies itself. What
 * remains here is what the parser has no view on: which Canvas the viewer is
 * showing, and whether an annotation is Canvas content rather than commentary.
 */
const resolveAnnotation = (
  annotation: unknown,
  canvasId: string | undefined,
  fallback: { value: number },
  provenance: AnnotationProvenance,
  manifestId?: string,
  allowedTargetIds?: ReadonlySet<string>,
): ResolvedAnnotation | null => {
  if (!annotation || typeof annotation !== 'object') return null;

  const { annotation: resolved } = resolveAnnotationJson(annotation, { provenance, canvasId });
  if (!resolved) return null;

  if (isCanvasContent(resolved.motivation ?? [], resolved.bodies ?? [])) return null;

  // An annotation whose only target is another Canvas is not on this one. The
  // projection already prefers a target matching `canvasId`, so reaching here
  // with a different source means none of its targets matched. Annotations
  // targeting the Manifest itself (without canvas geometry) or a painted
  // image/layer resource belonging to this Canvas (Cookbook 0326) are kept.
  if (canvasId) {
    const targetSource = resolved.document?.targets.find(
      (target) => target.path === resolved.targetPath,
    );
    const sourceId = targetSource?.source?.id ?? targetSource?.id;
    const bare = sourceId ? stripFragmentAndQuery(sourceId) : undefined;
    const hasGeometry = Boolean(
      resolved.rect || resolved.point || resolved.polygon || resolved.time,
    );
    const targetsCanvasOrLayer = Boolean(
      bare && (bare === canvasId || allowedTargetIds?.has(bare)),
    );
    const targetsManifest = Boolean(manifestId && bare === manifestId && !hasGeometry);
    if (bare && !targetsCanvasOrLayer && !targetsManifest && (hasGeometry || sourceId !== canvasId)) {
      return null;
    }
  }

  return {
    ...resolved,
    id: resolved.id || `anno-${fallback.value++}`,
  };
};

/**
 * Pick a canvas from a manifesto manifest object using the manifesto.js API
 */
const pickCanvas = (
  manifestoObject: unknown,
  canvasId?: string,
  canvasIndex?: number,
): unknown | undefined => {
  if (!manifestoObject || typeof manifestoObject !== 'object') return undefined;

  // Type assertion for manifesto.js object - we know it has these methods
  const manifest = manifestoObject as {
    getSequences: () => Array<{ getCanvases: () => unknown[] }>;
  };

  const sequences = manifest.getSequences();
  if (!sequences || sequences.length === 0) return undefined;

  const canvases = sequences[0].getCanvases();
  if (!canvases || canvases.length === 0) return undefined;

  if (canvasId) {
    const match = canvases.find((canvas: unknown) => {
      const c = canvas as { id?: string };
      return c.id === canvasId;
    });
    if (match) return match;
  }

  if (typeof canvasIndex === 'number' && canvases[canvasIndex]) {
    return canvases[canvasIndex];
  }

  return canvases[0];
};

const collectInlineManifestAnnotationPages = (
  manifestoObject: unknown,
  manifestJson?: unknown,
): unknown[] => {
  const pages: unknown[] = [];
  const manifestObj = manifestoObject as {
    getAnnotations?: () => unknown[];
    getProperty?: (prop: string) => unknown;
  } | null;
  if (typeof manifestObj?.getAnnotations === 'function') {
    const found = manifestObj.getAnnotations();
    if (Array.isArray(found)) pages.push(...found);
  }
  if (pages.length === 0 && typeof manifestObj?.getProperty === 'function') {
    const raw = manifestObj.getProperty('annotations');
    if (Array.isArray(raw)) pages.push(...raw);
    else if (raw) pages.push(raw);
  }
  if (pages.length === 0 && manifestJson && typeof manifestJson === 'object') {
    const raw = (manifestJson as Record<string, unknown>).annotations;
    if (Array.isArray(raw)) pages.push(...raw);
    else if (raw) pages.push(raw);
  }
  return pages;
};

/**
 * Get all annotations for a specific canvas from a manifesto manifest object,
 * including inline manifest-level annotations targeting this canvas or manifest.
 */
export const getCanvasAnnotations = (
  manifestoObject: unknown,
  canvasId?: string,
  canvasIndex?: number,
  manifestJson?: unknown,
): ResolvedAnnotation[] => {
  const canvas = pickCanvas(manifestoObject, canvasId, canvasIndex);
  if (!canvas || typeof canvas !== 'object') return [];

  const canvasObj = canvas as {
    id?: string;
    getAnnotations?: () => unknown[];
    getOtherContent?: () => unknown[];
    __jsonld?: { otherContent?: unknown[] };
  };
  const resolvedCanvasId = canvasObj.id || canvasId;
  const manifestId = readId(manifestJson) || readId(manifestoObject) || undefined;
  const allowedTargetIds = collectCanvasTargetIds(canvas, resolvedCanvasId);

  const results: ResolvedAnnotation[] = [];
  const seenIds = new Set<string>();
  const fallback = { value: 0 };

  const pushUnique = (resolved: ResolvedAnnotation | null) => {
    if (!resolved) return;
    if (seenIds.has(resolved.id)) return;
    seenIds.add(resolved.id);
    results.push(resolved);
  };

  // Get annotation pages using manifesto.js API (IIIF v3)
  if (typeof canvasObj.getAnnotations === 'function') {
    const annotationPages = canvasObj.getAnnotations();
    for (const page of annotationPages) {
      const pageLabel = readPageLabel(page);
      const pageObj = page as {
        getItems?: () => unknown[];
        items?: unknown[];
      };
      // External IIIF 3.0 AnnotationPage references omit `items`, so manifesto's
      // `getItems()` can return `undefined` or `null`.
      const rawItems =
        typeof pageObj?.getItems === 'function' ? pageObj.getItems() : collectAnnotationItems(page);
      const items = Array.isArray(rawItems) ? rawItems : [];

      for (const annotation of items) {
        pushUnique(
          withPageLabel(
            resolveAnnotation(
              annotation,
              resolvedCanvasId,
              fallback,
              'manifest',
              manifestId,
              allowedTargetIds,
            ),
            pageLabel,
          ),
        );
      }
    }
  }

  // Also check annotations attached directly to painting annotations or painted
  // image/Choice bodies (IIIF Cookbook recipe 0326).
  for (const entry of collectNestedAnnotationEntries(canvas)) {
    const pageLabel = readPageLabel(entry);
    for (const annotation of collectAnnotationItems(entry)) {
      pushUnique(
        withPageLabel(
          resolveAnnotation(
            annotation,
            resolvedCanvasId,
            fallback,
            'manifest',
            manifestId,
            allowedTargetIds,
          ),
          pageLabel,
        ),
      );
    }
  }

  // Also check otherContent (for IIIF v2 manifests)
  // In v2, inline annotation lists are available synchronously via getProperty
  const canvasWithProperties = canvas as { getProperty?: (prop: string) => unknown };
  if (typeof canvasWithProperties.getProperty === 'function') {
    const otherContent = canvasWithProperties.getProperty('otherContent');
    if (Array.isArray(otherContent)) {
      for (const annotationList of otherContent) {
        const pageLabel = readPageLabel(annotationList);
        // Each annotation list can have 'resources' (v2) or 'items'
        const annotations = collectAnnotationItems(annotationList);
        for (const annotation of annotations) {
          pushUnique(
            withPageLabel(
              resolveAnnotation(
                annotation,
                resolvedCanvasId,
                fallback,
                'manifest',
                manifestId,
                allowedTargetIds,
              ),
              pageLabel,
            ),
          );
        }
      }
    }
  }

  // Also check inline manifest-level annotations (IIIF Presentation 3.0)
  for (const page of collectInlineManifestAnnotationPages(manifestoObject, manifestJson)) {
    const pageLabel = readPageLabel(page);
    const pageObj = page as {
      getItems?: () => unknown[];
      items?: unknown[];
      resources?: unknown[];
    };
    const rawItems =
      typeof pageObj?.getItems === 'function'
        ? pageObj.getItems()
        : collectAnnotationItems(page);
    const items = Array.isArray(rawItems) ? rawItems : [];
    for (const annotation of items) {
      pushUnique(
        withPageLabel(
          resolveAnnotation(
            annotation,
            resolvedCanvasId,
            fallback,
            'manifest',
            manifestId,
            allowedTargetIds,
          ),
          pageLabel,
        ),
      );
    }
  }

  // For painting annotations (items/content), these are handled by getContent
  // which is already processed through mediaResolver for painting annotations
  // We only want non-painting annotations here

  return results;
};

/**
 * Get annotations from an annotation page JSON
 */
export const getAnnotationPageAnnotations = (
  pageJson: unknown,
  canvasId?: string,
  provenance: AnnotationProvenance = 'external',
  manifestId?: string,
  allowedTargetIds?: ReadonlySet<string>,
): ResolvedAnnotation[] => {
  const results: ResolvedAnnotation[] = [];
  const fallback = { value: 0 };
  const pageLabel = readPageLabel(pageJson);
  const items = collectAnnotationItems(pageJson);
  for (const annotation of items) {
    const resolved = withPageLabel(
      resolveAnnotation(
        annotation,
        canvasId,
        fallback,
        provenance,
        manifestId,
        allowedTargetIds,
      ),
      pageLabel,
    );
    if (resolved) results.push(resolved);
  }
  return results;
};

const hasExternalEntries = (entries: unknown): boolean => {
  const list = Array.isArray(entries) ? entries : entries ? [entries] : [];
  for (const entry of list) {
    if (!entry) continue;
    if (typeof entry === 'string') return true;
    if (typeof entry === 'object') {
      const id = readId(entry as IIIFIdentifiable);
      if (!id) continue;
      const entryObj = entry as Record<string, unknown> & { getItems?: () => unknown[] };
      let hasInlineItems = false;
      if (typeof entryObj.getItems === 'function') {
        const items = entryObj.getItems();
        hasInlineItems = Array.isArray(items) && items.length > 0;
      } else {
        hasInlineItems =
          (Array.isArray(entryObj.items) && entryObj.items.length > 0) ||
          (Array.isArray(entryObj.resources) && entryObj.resources.length > 0);
      }
      if (!hasInlineItems) return true;
    }
  }
  return false;
};

/**
 * Check if a canvas or manifest has external annotation references (URLs that need to be fetched),
 * covering both IIIF v2 `otherContent` and IIIF v3 `annotations`.
 */
export const hasExternalAnnotationRefs = (resource: unknown): boolean => {
  if (!resource || typeof resource !== 'object') return false;

  const obj = resource as Record<string, unknown> & {
    getAnnotations?: () => unknown[];
    getProperty?: (prop: string) => unknown;
  };

  if (typeof obj.getAnnotations === 'function' && hasExternalEntries(obj.getAnnotations())) {
    return true;
  }

  if (typeof obj.getProperty === 'function') {
    if (hasExternalEntries(obj.getProperty('annotations'))) return true;
    if (hasExternalEntries(obj.getProperty('otherContent'))) return true;
  }

  const hasNestedExternal = collectNestedAnnotationEntries(resource).some(
    (entry) => !isAnnotationObject(entry) && hasExternalEntries(entry),
  );
  if (hasNestedExternal) return true;

  return hasExternalEntries(obj.annotations) || hasExternalEntries(obj.otherContent);
};
