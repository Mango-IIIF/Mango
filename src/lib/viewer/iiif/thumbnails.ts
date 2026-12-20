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

export const resolveManifestThumbnail = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson?: unknown,
): string | null => {
  if (manifestJson && typeof manifestJson === "object") {
    const rawThumb = (manifestJson as Record<string, unknown>).thumbnail;
    const resolved = extractThumbnailFromValue(rawThumb);
    if (resolved) return resolved;
  }

  const manifestoThumb = manifestoObject?.getProperty?.("thumbnail");
  const resolvedFromManifesto = extractThumbnailFromValue(manifestoThumb);
  if (resolvedFromManifesto) return resolvedFromManifesto;

  return resolveCanvasThumbnail(manifestoObject);
};

export const resolveCanvasThumbnail = (
  manifestoObject: ManifestoManifest | undefined,
  canvasId?: string,
  canvasIndex?: number,
): string | null => {
  const canvas = pickCanvasFromManifest(manifestoObject, canvasId, canvasIndex);
  if (!canvas) return null;

  // Use manifesto.js API
  if (typeof canvas.getThumbUri === "function") {
    const thumbUri = canvas.getThumbUri(200);
    if (thumbUri) return thumbUri;
  }

  // Fallback: try to resolve media as thumbnail
  const resolved = resolveMedia(manifestoObject, canvasId, canvasIndex);
  const primary = resolved.primary;
  if (primary?.type === "image") {
    return normaliseThumbnailSrc(primary.src);
  }

  return null;
};
