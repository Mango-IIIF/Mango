import { resolveMedia } from "../../iiif/mediaResolver";
import {
  getManifestCanvases,
  type ManifestoCanvas,
  type ManifestoManifest,
} from "./manifestoAdapter";

/**
 * Pick a canvas from a manifesto manifest object using the manifesto.js API
 */
export const pickCanvasFromManifest = (
  manifestoObject: ManifestoManifest | undefined,
  canvasId?: string,
  canvasIndex?: number,
): ManifestoCanvas | undefined => {
  if (!manifestoObject) return undefined;

  const canvases = getManifestCanvases(manifestoObject);
  if (!canvases || canvases.length === 0) return undefined;

  if (canvasId) {
    const match = canvases.find((canvas) => canvas.id === canvasId);
    if (match) return match;
  }

  if (typeof canvasIndex === "number" && canvases[canvasIndex]) {
    return canvases[canvasIndex];
  }

  return canvases[0];
};

const normaliseThumbnailSrc = (src: string): string => {
  if (src.endsWith("info.json")) {
    return src.replace(/info\.json$/, "full/200,/0/default.jpg");
  }
  return src;
};

const readId = (value: unknown): string | null => {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = record.id ?? record["@id"];
  return typeof id === "string" && id.trim() ? id.trim() : null;
};

const extractThumbnailFromValue = (value: unknown): string | null => {
  if (!value) return null;
  if (typeof value === "string") return normaliseThumbnailSrc(value.trim());
  if (Array.isArray(value)) {
    for (const entry of value) {
      const resolved = extractThumbnailFromValue(entry);
      if (resolved) return resolved;
    }
    return null;
  }
  if (typeof value !== "object") return null;

  const record = value as Record<string, unknown>;
  const id = readId(record);
  if (id) {
    return normaliseThumbnailSrc(id);
  }

  const services = Array.isArray(record.service)
    ? record.service
    : record.service
      ? [record.service]
      : [];
  for (const service of services) {
    const serviceId = readId(service);
    if (serviceId) {
      return `${serviceId.replace(/\/$/, "")}/full/200,/0/default.jpg`;
    }
  }
  return null;
};

const extractImageFromBody = (body: unknown): string | null => {
  if (!body) return null;
  if (Array.isArray(body)) {
    for (const item of body) {
      const resolved = extractImageFromBody(item);
      if (resolved) return resolved;
    }
    return null;
  }
  if (typeof body === "string") return normaliseThumbnailSrc(body.trim());
  if (typeof body !== "object") return null;
  const rec = body as Record<string, unknown>;
  const type = String(rec.type ?? rec["@type"] ?? "").toLowerCase();
  if (type && type !== "image" && type !== "dctypes:image" && type !== "specificresource") {
    return null;
  }
  if (type === "specificresource" && rec.source) {
    return extractImageFromBody(rec.source);
  }
  const id = readId(rec);
  if (id) return normaliseThumbnailSrc(id);
  return extractThumbnailFromValue(rec);
};

const extractPlaceholderCanvasUrl = (placeholder: unknown): string | null => {
  if (!placeholder || typeof placeholder !== "object") return null;
  const rec = placeholder as Record<string, unknown>;
  const pages = Array.isArray(rec.items) ? rec.items : [];
  for (const page of pages) {
    if (!page || typeof page !== "object") continue;
    const items = Array.isArray((page as Record<string, unknown>).items)
      ? ((page as Record<string, unknown>).items as unknown[])
      : [];
    for (const anno of items) {
      if (!anno || typeof anno !== "object") continue;
      const url = extractImageFromBody((anno as Record<string, unknown>).body);
      if (url) return url;
    }
  }
  return extractThumbnailFromValue(rec.thumbnail);
};

/**
 * Resolves a IIIF Presentation 3 `placeholderCanvas` preview image URL for a
 * Canvas (falling back to a Manifest-level `placeholderCanvas`) — Cookbook 0013.
 */
export const resolvePlaceholderCanvasImage = (
  manifestJson: unknown,
  canvasId?: string,
  canvasIndex?: number,
): string | null => {
  if (!manifestJson || typeof manifestJson !== "object") return null;
  const root = manifestJson as Record<string, unknown>;
  const items = Array.isArray(root.items) ? root.items : [];

  let canvas: Record<string, unknown> | undefined;
  if (canvasId) {
    canvas = items.find(
      (entry) => entry && typeof entry === "object" && readId(entry) === canvasId,
    ) as Record<string, unknown> | undefined;
  }
  if (!canvas && typeof canvasIndex === "number" && items[canvasIndex] && typeof items[canvasIndex] === "object") {
    canvas = items[canvasIndex] as Record<string, unknown>;
  }
  if (canvas?.placeholderCanvas) {
    const canvasPlaceholder = extractPlaceholderCanvasUrl(canvas.placeholderCanvas);
    if (canvasPlaceholder) return canvasPlaceholder;
  }
  if (root.placeholderCanvas) {
    return extractPlaceholderCanvasUrl(root.placeholderCanvas);
  }
  return null;
};

export const resolveManifestThumbnail = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson?: unknown,
): string | null => {
  if (manifestJson && typeof manifestJson === "object") {
    const rawThumb = (manifestJson as Record<string, unknown>).thumbnail;
    const resolved = extractThumbnailFromValue(rawThumb);
    if (resolved) return resolved;

    const manifestPlaceholder = extractPlaceholderCanvasUrl(
      (manifestJson as Record<string, unknown>).placeholderCanvas,
    );
    if (manifestPlaceholder) return manifestPlaceholder;
  }

  const manifestoThumb = manifestoObject?.getProperty?.("thumbnail");
  const resolvedFromManifesto = extractThumbnailFromValue(manifestoThumb);
  if (resolvedFromManifesto) return resolvedFromManifesto;

  return resolveCanvasThumbnail(manifestoObject, undefined, undefined, manifestJson);
};

export const resolveCanvasThumbnail = (
  manifestoObject: ManifestoManifest | undefined,
  canvasId?: string,
  canvasIndex?: number,
  manifestJson?: unknown,
): string | null => {
  const canvas = pickCanvasFromManifest(manifestoObject, canvasId, canvasIndex);
  if (!canvas) return null;

  // Use manifesto.js API
  if (typeof canvas.getThumbUri === "function") {
    const thumbUri = canvas.getThumbUri(200);
    if (thumbUri) return thumbUri;
  }

  // Fallback: canvas or manifest placeholderCanvas (Cookbook 0013)
  const placeholderUrl = resolvePlaceholderCanvasImage(
    manifestJson,
    canvas.id ?? canvasId,
    canvasIndex,
  );
  if (placeholderUrl) return placeholderUrl;

  // Fallback: try to resolve media as thumbnail
  const resolved = resolveMedia(manifestoObject, canvasId, canvasIndex);
  const primary = resolved.primary;
  if (primary?.type === "image") {
    return normaliseThumbnailSrc(primary.src);
  }

  return null;
};
