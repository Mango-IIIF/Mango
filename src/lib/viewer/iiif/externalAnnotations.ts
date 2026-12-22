import type { ResolvedAnnotation } from "../../iiif/annotationResolver";
import {
  collectCanvasTargetIds,
  getAnnotationPageAnnotations,
} from "../../iiif/annotationResolver";

type ExternalAnnotationLoader = {
  load: (
    canvasJson: unknown,
    canvasKey: string,
    canvasId?: string,
    manifestJson?: unknown,
    manifestId?: string,
  ) => Promise<ResolvedAnnotation[]>;
  getForKey: (canvasKey: string) => ResolvedAnnotation[] | undefined;
  clear: () => void;
};

const normaliseArray = <T>(value: T | T[] | undefined | null): T[] => {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
};

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;

const call = (value: unknown, method: string, ...args: unknown[]): unknown => {
  const fn = asRecord(value)?.[method];
  return typeof fn === "function" ? fn.apply(value, args) : undefined;
};

const readId = (value: unknown): string => {
  if (!value) return "";
  if (typeof value === "string") return value;
  const record = asRecord(value);
  const id = record?.id ?? record?.["@id"];
  return typeof id === "string" ? id : "";
};

/**
 * Collect external annotation page URLs from a canvas or manifest.
 * These are URLs that need to be fetched to get the annotation content.
 *
 * @param resource - Either a manifesto object (Canvas or Manifest) or raw JSON
 * @returns Array of annotation page URLs that need to be fetched
 */
export const collectAnnotationPageRefs = (resource: unknown): string[] => {
  if (!resource) return [];
  const refs: string[] = [];

  // First try to get annotations via manifesto.js API if available
  let annotationCandidates: unknown[] = [];
  const resourceRecord = asRecord(resource);

  // Try manifesto API for v3 annotations
  if (typeof resourceRecord?.getAnnotations === "function") {
    const annotationPages = call(resource, "getAnnotations");
    if (Array.isArray(annotationPages)) {
      annotationCandidates.push(...annotationPages);
    }
  }

  // Try manifesto API for v3 annotations (Manifest objects expose them via getProperty)
  // and v2 otherContent
  if (typeof resourceRecord?.getProperty === "function") {
    const v3Annotations = call(resource, "getProperty", "annotations");
    if (v3Annotations) {
      annotationCandidates.push(...normaliseArray(v3Annotations));
    }
    const otherContent = call(resource, "getProperty", "otherContent");
    if (otherContent) {
      annotationCandidates.push(...normaliseArray(otherContent));
    }
  }

  // Fallback to raw JSON if manifesto API didn't work
  if (annotationCandidates.length === 0) {
    annotationCandidates = [
      ...normaliseArray(resourceRecord?.annotations),
      ...normaliseArray(resourceRecord?.otherContent),
    ];
  }

  // Also inspect nested annotations on painting annotations and painted bodies
  // (IIIF Cookbook recipe 0326).
  const paintingAnnotations: unknown[] = [];
  if (typeof resourceRecord?.getContent === "function") {
    const content = call(resource, "getContent");
    if (Array.isArray(content)) paintingAnnotations.push(...content);
  }
  for (const page of normaliseArray(resourceRecord?.items)) {
    paintingAnnotations.push(...normaliseArray(asRecord(page)?.items));
  }
  for (const painting of paintingAnnotations) {
    const pRec = asRecord(painting);
    if (!pRec) continue;
    const pAnnos =
      typeof pRec.getProperty === "function"
        ? call(painting, "getProperty", "annotations")
        : pRec.annotations;
    if (pAnnos) annotationCandidates.push(...normaliseArray(pAnnos));
    const bodies = [
      ...(typeof pRec.getBody === "function" ? normaliseArray(call(painting, "getBody")) : []),
      ...normaliseArray(pRec.body),
    ];
    for (const body of bodies) {
      const bRec = asRecord(body);
      if (!bRec) continue;
      const bAnnos =
        typeof bRec.getProperty === "function"
          ? call(body, "getProperty", "annotations")
          : bRec.annotations;
      if (bAnnos) annotationCandidates.push(...normaliseArray(bAnnos));
    }
  }

  const seen = new Set<string>();
  // Process candidates to find external URLs
  for (const entry of annotationCandidates) {
    if (!entry) continue;
    if (typeof entry === "string") {
      if (!seen.has(entry)) {
        seen.add(entry);
        refs.push(entry);
      }
      continue;
    }

    const entryRecord = asRecord(entry);
    const entryType = String(entryRecord?.type ?? entryRecord?.["@type"] ?? "").toLowerCase();
    if (entryType === "annotation" || entryType === "oa:annotation") continue;

    const id = readId(entry);
    if (!id || seen.has(id)) continue;

    // Check if this is an external reference (has ID but no inline items)
    // For manifesto objects, we need to check if getItems() returns empty or doesn't exist
    let hasItems = false;
    if (typeof entryRecord?.getItems === "function") {
      const items = call(entry, "getItems");
      hasItems = Array.isArray(items) && items.length > 0;
    } else {
      // For raw JSON
      hasItems =
        (Array.isArray(entryRecord?.items) && entryRecord.items.length > 0) ||
        (Array.isArray(entryRecord?.resources) && entryRecord.resources.length > 0);
    }

    if (!hasItems) {
      seen.add(id);
      refs.push(id);
    }
  }
  return refs;
};

export const createExternalAnnotationLoader = (
  fetcher: typeof fetch = fetch,
): ExternalAnnotationLoader => {
  const pageJsonCache = new Map<string, unknown>();
  const pageRequests = new Map<string, Promise<unknown | null>>();
  const externalAnnotationCache = new Map<string, ResolvedAnnotation[]>();
  const refKeys = new Map<string, string>();
  const annotationsByKey = new Map<string, ResolvedAnnotation[]>();
  let requestId = 0;

  const fetchPageJson = async (url: string): Promise<unknown | null> => {
    if (pageJsonCache.has(url)) {
      return pageJsonCache.get(url) ?? null;
    }
    const inflight = pageRequests.get(url);
    if (inflight) {
      return inflight;
    }
    const promise = (async (): Promise<unknown | null> => {
      try {
        const response = await fetcher(url);
        if (!response.ok) {
          console.warn(
            "[Mango ExternalAnnotations] Failed to fetch annotation page",
            url,
            "- status:",
            response.status,
          );
          return null;
        }
        const pageJson: unknown = await response.json();
        pageJsonCache.set(url, pageJson);
        return pageJson;
      } catch (error) {
        console.warn(
          "[Mango ExternalAnnotations] Failed to load annotation page",
          url,
          error,
        );
        return null;
      } finally {
        pageRequests.delete(url);
      }
    })();
    pageRequests.set(url, promise);
    return promise;
  };

  const load = async (
    canvasJson: unknown,
    canvasKey: string,
    canvasId?: string,
    manifestJson?: unknown,
    manifestId?: string,
  ): Promise<ResolvedAnnotation[]> => {
    if (!canvasJson && !manifestJson) return [];
    const refs = Array.from(
      new Set([
        ...collectAnnotationPageRefs(canvasJson),
        ...collectAnnotationPageRefs(manifestJson),
      ]),
    );
    const refKey = `${manifestId ?? ""}::${refs.join("|")}`;
    const existing = annotationsByKey.get(canvasKey);
    if (refKeys.get(canvasKey) === refKey && existing) {
      return existing;
    }
    refKeys.set(canvasKey, refKey);
    annotationsByKey.set(canvasKey, []);
    if (refs.length === 0) {
      return [];
    }

    const allowedTargetIds = collectCanvasTargetIds(canvasJson, canvasId);
    const currentRequestId = ++requestId;
    const results = await Promise.all(
      refs.map(async (url) => {
        const cacheKey = `${canvasId ?? ""}::${manifestId ?? ""}::${url}`;
        const cached = externalAnnotationCache.get(cacheKey);
        if (cached) {
          return cached;
        }
        const pageJson = await fetchPageJson(url);
        if (!pageJson) {
          return [];
        }
        const parsed = getAnnotationPageAnnotations(
          pageJson,
          canvasId,
          "external",
          manifestId,
          allowedTargetIds,
        );
        externalAnnotationCache.set(cacheKey, parsed);
        return parsed;
      }),
    );

    if (currentRequestId !== requestId) {
      return annotationsByKey.get(canvasKey) ?? [];
    }
    const seenIds = new Set<string>();
    const merged = results.flat().filter((annotation) => {
      if (seenIds.has(annotation.id)) return false;
      seenIds.add(annotation.id);
      return true;
    });
    annotationsByKey.set(canvasKey, merged);
    return merged;
  };

  const getForKey = (canvasKey: string): ResolvedAnnotation[] | undefined =>
    annotationsByKey.get(canvasKey);

  const clear = () => {
    pageJsonCache.clear();
    pageRequests.clear();
    externalAnnotationCache.clear();
    refKeys.clear();
    annotationsByKey.clear();
    requestId = 0;
  };

  return { load, getForKey, clear };
};
