import type { ManifestoManifest } from "./manifestoAdapter";
import { getManifestCanvases } from "./manifestoAdapter";

export type ViewingDirection =
  | "left-to-right"
  | "right-to-left"
  | "top-to-bottom"
  | "bottom-to-top";

const VALID_VIEWING_DIRECTIONS = new Set<ViewingDirection>([
  "left-to-right",
  "right-to-left",
  "top-to-bottom",
  "bottom-to-top",
]);

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;

const asArray = <T>(value: T | T[] | undefined | null): T[] => {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
};

const readId = (value: unknown): string => {
  const rec = asRecord(value);
  if (!rec) return "";
  const id = rec.id ?? rec["@id"];
  return typeof id === "string" ? id.trim() : "";
};

const collectStringTokens = (...sources: unknown[]): string[] => {
  const tokens: string[] = [];
  for (const source of sources) {
    for (const item of asArray(source)) {
      if (typeof item === "string") {
        const trimmed = item.trim().toLowerCase();
        if (trimmed && !tokens.includes(trimmed)) tokens.push(trimmed);
      } else if (item && typeof (item as { toString?: () => string }).toString === "function") {
        const text = String(item).trim().toLowerCase();
        if (text && text !== "[object object]" && !tokens.includes(text)) {
          tokens.push(text);
        }
      }
    }
  }
  return tokens;
};

/**
 * Resolves IIIF Presentation 2 & 3 `viewingDirection` (Cookbook recipe 0010).
 */
export const resolveViewingDirection = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson: unknown,
): ViewingDirection => {
  const json = asRecord(manifestJson);
  const firstSequence = asRecord(asArray(json?.sequences)[0]);
  const manifestoExt = manifestoObject as
    | (ManifestoManifest & {
        getViewingDirection?: () => { toString?: () => string } | string | null;
      })
    | undefined;
  const raw =
    json?.viewingDirection ??
    firstSequence?.viewingDirection ??
    manifestoExt?.getViewingDirection?.()?.toString?.() ??
    manifestoObject?.getProperty?.("viewingDirection");

  if (typeof raw === "string") {
    const normalized = raw.trim().toLowerCase() as ViewingDirection;
    if (VALID_VIEWING_DIRECTIONS.has(normalized)) {
      return normalized;
    }
  }
  return "left-to-right";
};

/**
 * Resolves manifest-level IIIF Presentation 3 `behavior` and Presentation 2 `viewingHint`
 * tokens (Cookbook recipes 0009, 0011, 0035).
 */
export const resolveManifestBehaviors = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson: unknown,
): string[] => {
  const json = asRecord(manifestJson);
  const firstSequence = asRecord(asArray(json?.sequences)[0]);
  return collectStringTokens(
    json?.behavior,
    json?.viewingHint,
    firstSequence?.behavior,
    firstSequence?.viewingHint,
    manifestoObject?.getProperty?.("behavior"),
    manifestoObject?.getViewingHint?.(),
  );
};

/**
 * Finds the raw JSON object for a specific canvas in a Presentation 2 or 3 manifest.
 */
export const findRawCanvasJson = (
  manifestJson: unknown,
  canvasId: string | undefined,
  canvasIndex: number,
): Record<string, unknown> | null => {
  const json = asRecord(manifestJson);
  if (!json) return null;
  const firstSequence = asRecord(asArray(json.sequences)[0]);
  const rawList = asArray(json.items ?? firstSequence?.canvases);
  if (rawList.length === 0) return null;

  if (canvasId) {
    const byId = rawList.find((entry) => readId(entry) === canvasId);
    const rec = asRecord(byId);
    if (rec) return rec;
  }
  return asRecord(rawList[canvasIndex]);
};

/**
 * Resolves canvas-level IIIF `behavior` / `viewingHint` tokens
 * (e.g. `non-paged`, `facing-pages` in Cookbook recipes 0011 & 0035).
 */
export const resolveCanvasBehaviors = (
  manifestJson: unknown,
  manifestoObject: ManifestoManifest | undefined,
  canvasId: string | undefined,
  canvasIndex: number,
): string[] => {
  const rawCanvas = findRawCanvasJson(manifestJson, canvasId, canvasIndex);
  const manifestoCanvases = manifestoObject
    ? getManifestCanvases(manifestoObject)
    : [];
  const manifestoCanvas =
    (canvasId
      ? manifestoCanvases.find((c) => c.id === canvasId)
      : undefined) ?? manifestoCanvases[canvasIndex];

  const manifestoCanvasExt = manifestoCanvas as
    | {
        getProperty?: (key: string) => unknown;
        getViewingHint?: () => unknown;
      }
    | undefined;

  return collectStringTokens(
    rawCanvas?.behavior,
    rawCanvas?.viewingHint,
    manifestoCanvasExt?.getProperty?.("behavior"),
    manifestoCanvasExt?.getViewingHint?.(),
  );
};

export const resolveDefaultLayoutMode = (
  manifestBehaviors: string[],
): "single" | "two-page" | "continuous" => {
  if (manifestBehaviors.includes("continuous")) return "continuous";
  if (manifestBehaviors.includes("individuals")) return "single";
  if (manifestBehaviors.includes("paged")) return "two-page";
  return "single";
};

const isSoloCanvasBehavior = (behaviors: string[]): boolean =>
  behaviors.includes("non-paged") || behaviors.includes("facing-pages");

/**
 * Computes ordered two-page spreads for a manifest.
 *
 * - Canvases marked `non-paged` or `facing-pages` (e.g. foldouts, double-page scans
 *   in Cookbook 0035) always render solo.
 * - When the manifest declares `paged`, the first paged canvas renders as a solo
 *   recto cover followed by verso/recto pairs (Cookbook 0009, 0011, 0035).
 * - When the manifest does not declare `paged` (user manually enabled two-page view),
 *   regular canvases pair immediately from index 0.
 */
export const computeTwoPageSpreads = (
  canvasCount: number,
  manifestBehaviors: string[],
  getCanvasBehaviors: (index: number) => string[],
): number[][] => {
  if (canvasCount <= 0) return [];
  const isBookPaged = manifestBehaviors.includes("paged");
  const spreads: number[][] = [];
  let pendingLeft: number | null = null;
  let seenFirstPagedCover = !isBookPaged;

  for (let i = 0; i < canvasCount; i++) {
    const behaviors = getCanvasBehaviors(i);
    if (isSoloCanvasBehavior(behaviors)) {
      if (pendingLeft !== null) {
        spreads.push([pendingLeft]);
        pendingLeft = null;
      }
      spreads.push([i]);
      continue;
    }

    if (!seenFirstPagedCover) {
      seenFirstPagedCover = true;
      spreads.push([i]);
      continue;
    }

    if (pendingLeft === null) {
      pendingLeft = i;
    } else {
      spreads.push([pendingLeft, i]);
      pendingLeft = null;
    }
  }

  if (pendingLeft !== null) {
    spreads.push([pendingLeft]);
  }

  return spreads;
};

export const findSpreadForCanvas = (
  spreads: number[][],
  canvasIndex: number,
): number[] => {
  const found = spreads.find((spread) => spread.includes(canvasIndex));
  return found ?? (canvasIndex >= 0 ? [canvasIndex] : []);
};

export const stepSpreadCanvasIndex = (
  spreads: number[][],
  currentIndex: number,
  direction: -1 | 1,
): number => {
  if (spreads.length === 0) return currentIndex;
  const spreadIdx = spreads.findIndex((spread) => spread.includes(currentIndex));
  if (spreadIdx < 0) return currentIndex;
  const targetSpreadIdx = Math.min(
    Math.max(0, spreadIdx + direction),
    spreads.length - 1,
  );
  return spreads[targetSpreadIdx]?.[0] ?? currentIndex;
};
