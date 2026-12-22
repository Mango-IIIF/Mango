import type { CanvasSummary } from "../../core/state/manifests";

export type StructureNode = {
  id: string;
  label: string;
  canvasId?: string;
  canvasIndex?: number;
  xywh?: { x: number; y: number; w: number; h: number };
  children: StructureNode[];
};

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;

const asArray = <T>(value: T | T[] | undefined | null): T[] => {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
};

const readId = (value: unknown): string => {
  if (typeof value === "string") return value.trim();
  const record = asRecord(value);
  if (!record) return "";
  const id = record.id ?? record["@id"];
  return typeof id === "string" ? id.trim() : "";
};

const readLangValue = (value: unknown, locale: string): string => {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") {
    return String(value).trim();
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return "";
    const first = value[0];
    if (first && typeof first === "object" && ("@value" in first || "value" in first)) {
      const langBase = locale.split("-")[0] ?? locale;
      const match =
        value.find((entry) => {
          const rec = asRecord(entry);
          const lang = String(rec?.["@language"] ?? rec?.language ?? rec?.locale ?? "");
          return lang === locale || lang === langBase;
        }) ??
        value.find((entry) => {
          const rec = asRecord(entry);
          const lang = String(rec?.["@language"] ?? rec?.language ?? rec?.locale ?? "");
          return lang === "en";
        }) ??
        first;
      const rec = asRecord(match);
      return readLangValue(rec?.["@value"] ?? rec?.value ?? match, locale);
    }
    return value
      .map((entry) => readLangValue(entry, locale))
      .filter(Boolean)
      .join(" ");
  }
  const map = asRecord(value);
  if (!map) return "";
  if ("@value" in map || "value" in map) {
    return readLangValue(map["@value"] ?? map.value, locale);
  }
  const base = locale.split("-")[0] ?? locale;
  if (locale && map[locale]) return readLangValue(map[locale], locale);
  if (base && map[base]) return readLangValue(map[base], locale);
  if (map.en) return readLangValue(map.en, locale);
  if (map.none) return readLangValue(map.none, locale);
  const firstKey = Object.keys(map)[0];
  return firstKey ? readLangValue(map[firstKey], locale) : "";
};

const readBehaviors = (record: Record<string, unknown>): string[] =>
  [...asArray(record.behavior), ...asArray(record.viewingHint)]
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim().toLowerCase());

const parseXYWH = (
  fragment: string,
): { x: number; y: number; w: number; h: number } | undefined => {
  const match = fragment.match(
    /(?:^|[#&])xywh=(\d+(?:\.\d+)?),(\d+(?:\.\d+)?),(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)/i,
  );
  if (!match) return undefined;
  const [, xs, ys, ws, hs] = match;
  const x = Number(xs);
  const y = Number(ys);
  const w = Number(ws);
  const h = Number(hs);
  if ([x, y, w, h].every(Number.isFinite) && w > 0 && h > 0) {
    return { x, y, w, h };
  }
  return undefined;
};

type CanvasTarget = {
  canvasId: string;
  canvasIndex: number;
  xywh?: { x: number; y: number; w: number; h: number };
};

const resolveCanvasTarget = (
  entry: unknown,
  canvasIndexById: Map<string, number>,
): CanvasTarget | null => {
  let rawRef = "";
  let xywh: { x: number; y: number; w: number; h: number } | undefined;

  if (typeof entry === "string") {
    rawRef = entry.trim();
  } else {
    const rec = asRecord(entry);
    if (!rec) return null;
    const type = String(rec.type ?? rec["@type"] ?? "").toLowerCase();
    if (type === "specificresource" || rec.source) {
      rawRef = readId(rec.source);
      for (const selector of asArray(rec.selector)) {
        const sRec = asRecord(selector);
        const sVal = sRec?.value;
        if (typeof sVal === "string") {
          xywh ??= parseXYWH(`#${sVal.replace(/^#/, "")}`);
        }
      }
    } else if (type === "canvas" || type === "sc:canvas" || !type) {
      rawRef = readId(rec);
    } else {
      return null;
    }
  }

  if (!rawRef) return null;
  const [bareId, fragment] = rawRef.split("#");
  if (!bareId) return null;
  const canvasIndex = canvasIndexById.get(bareId);
  if (canvasIndex === undefined) return null;

  if (fragment) {
    xywh ??= parseXYWH(`#${fragment}`);
  }

  return {
    canvasId: bareId,
    canvasIndex,
    ...(xywh ? { xywh } : {}),
  };
};

const isRangeRecord = (value: unknown): value is Record<string, unknown> => {
  const rec = asRecord(value);
  if (!rec) return false;
  const type = String(rec.type ?? rec["@type"] ?? "").toLowerCase();
  if (type === "range" || type === "sc:range") return true;
  // Also accept embedded range-like objects that carry nested items/ranges
  return Array.isArray(rec.items) || Array.isArray(rec.ranges);
};

/**
 * Resolves IIIF Presentation 2 & 3 `structures` into a navigable hierarchical
 * Table of Contents tree for books, manuscripts, and multi-canvas manifests
 * (IIIF Cookbook recipes 0024 and 0031).
 */
export const resolveManifestStructures = (
  manifestJson: unknown,
  canvases: CanvasSummary[],
  locale: string,
): StructureNode[] => {
  const root = asRecord(manifestJson);
  if (!root || canvases.length === 0) return [];

  const rawStructures = asArray(root.structures);
  if (rawStructures.length === 0) return [];

  const canvasIndexById = new Map<string, number>();
  canvases.forEach((canvas, idx) => {
    if (canvas.id) canvasIndexById.set(canvas.id, canvas.index ?? idx);
  });

  // Index top-level ranges by ID to support Presentation 2 flat range graphs
  const rangeById = new Map<string, Record<string, unknown>>();
  const referencedChildRangeIds = new Set<string>();

  for (const entry of rawStructures) {
    const rec = asRecord(entry);
    if (!rec) continue;
    const id = readId(rec);
    if (id) rangeById.set(id, rec);
    for (const ref of asArray(rec.ranges)) {
      const refId = readId(ref);
      if (refId) referencedChildRangeIds.add(refId);
    }
  }

  const buildNode = (
    raw: unknown,
    visited: Set<string>,
    depth: number,
  ): StructureNode | null => {
    if (depth > 20) return null;
    const rec =
      typeof raw === "string" ? rangeById.get(raw.trim()) ?? null : asRecord(raw);
    if (!rec) return null;

    const behaviors = readBehaviors(rec);
    if (behaviors.includes("no-nav") || behaviors.includes("sequence")) {
      return null;
    }

    const id = readId(rec) || `range-${depth}-${visited.size}`;
    if (visited.has(id)) return null;
    const nextVisited = new Set(visited);
    nextVisited.add(id);

    const children: StructureNode[] = [];
    let firstTarget: CanvasTarget | null = null;

    // Presentation 3 `items` can interleave nested Ranges, Canvases, and SpecificResources
    for (const item of asArray(rec.items)) {
      if (isRangeRecord(item)) {
        const child = buildNode(item, nextVisited, depth + 1);
        if (child) children.push(child);
      } else {
        const target = resolveCanvasTarget(item, canvasIndexById);
        if (target && !firstTarget) firstTarget = target;
      }
    }

    // Presentation 2 `canvases` and `ranges`
    for (const canvasRef of asArray(rec.canvases)) {
      const target = resolveCanvasTarget(canvasRef, canvasIndexById);
      if (target && !firstTarget) firstTarget = target;
    }
    for (const rangeRef of asArray(rec.ranges)) {
      const child = buildNode(rangeRef, nextVisited, depth + 1);
      if (child) children.push(child);
    }

    // Inherit first descendant's target if this node is a pure section container
    if (!firstTarget) {
      const firstNavigableChild = children.find(
        (child) => child.canvasIndex !== undefined,
      );
      if (
        firstNavigableChild &&
        firstNavigableChild.canvasIndex !== undefined &&
        firstNavigableChild.canvasId
      ) {
        firstTarget = {
          canvasId: firstNavigableChild.canvasId,
          canvasIndex: firstNavigableChild.canvasIndex,
          ...(firstNavigableChild.xywh ? { xywh: firstNavigableChild.xywh } : {}),
        };
      }
    }

    if (!firstTarget && children.length === 0) return null;

    const label =
      readLangValue(rec.label, locale) ||
      (firstTarget ? canvases[firstTarget.canvasIndex]?.label : "") ||
      "";

    return {
      id,
      label,
      ...(firstTarget
        ? {
            canvasId: firstTarget.canvasId,
            canvasIndex: firstTarget.canvasIndex,
            ...(firstTarget.xywh ? { xywh: firstTarget.xywh } : {}),
          }
        : {}),
      children,
    };
  };

  // Pick top-level roots: prefer `viewingHint: "top"` or ranges not referenced as children
  const explicitTops = rawStructures.filter((entry) => {
    const rec = asRecord(entry);
    if (!rec) return false;
    return readBehaviors(rec).includes("top");
  });

  const roots =
    explicitTops.length > 0
      ? explicitTops
      : rawStructures.filter((entry) => {
          const id = readId(entry);
          return !id || !referencedChildRangeIds.has(id);
        });

  const nodes = roots
    .map((entry) => buildNode(entry, new Set<string>(), 0))
    .filter((node): node is StructureNode => node !== null);

  // Unwrap a single top-level wrapper range (`behavior: ["top"]` or `viewingHint: "top"`)
  // when it has nested chapters, so the ToC displays chapters directly without redundant nesting.
  if (nodes.length === 1 && nodes[0].children.length > 0) {
    const rawRoot = asRecord(roots[0]);
    const behaviors = rawRoot ? readBehaviors(rawRoot) : [];
    if (behaviors.includes("top")) {
      return nodes[0].children;
    }
  }

  return nodes;
};

/**
 * Finds whether a structure node (or any of its descendants) directly matches
 * the active canvas index.
 */
export const structureNodeContainsCanvas = (
  node: StructureNode,
  canvasIndex: number,
): boolean => {
  if (node.canvasIndex === canvasIndex) return true;
  return node.children.some((child) =>
    structureNodeContainsCanvas(child, canvasIndex),
  );
};
