import type { ManifestoManifest } from "./manifestoAdapter";
import { findRawCanvasJson } from "./behaviors";

export type ManifestMetadataItem = {
  label: string;
  value: string;
  /** Individual values when a IIIF language map array carries multiple entries (0118). */
  values?: string[];
};
export type CanvasMetadataSummary = {
  label: string;
  summary: string;
  attribution: ManifestAttribution;
  licence: string;
  metadata: ManifestMetadataItem[];
  homepages: ManifestLinkResource[];
  seeAlso: ManifestLinkResource[];
  renderings: ManifestLinkResource[];
};
export type ManifestAttribution = { label: string; value: string };
export type ManifestProvider = {
  id: string;
  label: string;
  homepage?: {
    id: string;
    label: string;
    format?: string;
  };
  logo?: {
    id: string;
    width?: number;
    height?: number;
  };
  seeAlso?: {
    id: string;
    label: string;
    format?: string;
    profile?: string;
  };
};
export type ManifestLinkResource = {
  id: string;
  label: string;
  format?: string;
  profile?: string;
};
export type ManifestGeoLocation = {
  label: string;
  lat: number;
  lng: number;
};

const normaliseArray = <T>(value: T | T[] | undefined | null): T[] => {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
};

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;

const property = (value: unknown, key: string): unknown =>
  asRecord(value)?.[key];

const call = (value: unknown, method: string): unknown => {
  const fn = property(value, method);
  return typeof fn === "function" ? fn.call(value) : undefined;
};

const resolveResourceId = (value: unknown): string =>
  normaliseLangValue(property(value, "id") ?? property(value, "@id"), "en");

const normaliseLangValues = (value: unknown, locale: string): string[] => {
  if (value == null) return [];
  if (typeof value === "string" || typeof value === "number") {
    const text = String(value).trim();
    return text ? [text] : [];
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return [];
    const first = value[0];
    if (first && typeof first === "object" && "value" in first) {
      const languageKey = locale?.split("-")[0] ?? locale;
      const matches = value.filter(
        (entry) =>
          entry?.locale === locale ||
          entry?.language === locale ||
          entry?.locale === languageKey ||
          entry?.language === languageKey,
      );
      const fallback =
        matches.length > 0
          ? matches
          : value.filter(
              (entry) => entry?.locale === "en" || entry?.language === "en",
            );
      const chosen =
        fallback.length > 0
          ? fallback
          : value.filter((entry) => !entry?.locale && !entry?.language);
      const selected = chosen.length > 0 ? chosen : [first];
      return selected.flatMap((entry) =>
        normaliseLangValues((entry as { value?: unknown })?.value ?? entry, locale),
      );
    }
    return value.flatMap((entry) => normaliseLangValues(entry, locale));
  }
  if (typeof value === "object") {
    if ("value" in value) {
      return normaliseLangValues((value as { value?: unknown }).value, locale);
    }
    if ("@value" in value) {
      return normaliseLangValues((value as { "@value"?: unknown })["@value"], locale);
    }
    const map = value as Record<string, unknown>;
    const languageKey = locale?.split("-")[0] ?? locale;
    if (locale && map[locale]) return normaliseLangValues(map[locale], locale);
    if (languageKey && map[languageKey]) {
      return normaliseLangValues(map[languageKey], locale);
    }
    if (map.en) return normaliseLangValues(map.en, locale);
    if (map.none) return normaliseLangValues(map.none, locale);
    const firstKey = Object.keys(map)[0];
    if (firstKey) return normaliseLangValues(map[firstKey], locale);
  }
  const fallback = String(value).trim();
  return fallback ? [fallback] : [];
};

const normaliseLangValue = (value: unknown, locale: string): string =>
  normaliseLangValues(value, locale).join(" ");

export const resolveMetadataItems = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson: unknown,
  locale: string,
): ManifestMetadataItem[] => {
  const rawMetadata =
    property(manifestJson, "metadata") ?? manifestoObject?.getMetadata?.();
  if (!Array.isArray(rawMetadata)) return [];
  return rawMetadata
    .map((item: unknown, index: number) => {
      const manifestoItem = manifestoObject?.getMetadata?.()?.[index];
      const labelSource =
        property(item, "label") ??
        call(item, "getLabel") ??
        property(manifestoItem, "label") ??
        call(manifestoItem, "getLabel");
      const valueSource =
        property(item, "value") ??
        call(item, "getValue") ??
        property(manifestoItem, "value") ??
        call(manifestoItem, "getValue");
      const label = normaliseLangValue(labelSource, locale);
      const values = normaliseLangValues(valueSource, locale);
      const value = values.join(" ");
      if (!label && !value) return null;
      return values.length > 1 ? { label, value, values } : { label, value };
    })
    .filter((item): item is ManifestMetadataItem => item !== null);
};

/**
 * Resolves metadata, summary, requiredStatement, rights, homepage, seeAlso, and
 * rendering properties defined directly on the active Canvas (Cookbook recipe 0029).
 */
export const resolveCanvasMetadata = (
  manifestJson: unknown,
  canvasId: string | undefined,
  canvasIndex: number,
  locale: string,
): CanvasMetadataSummary | null => {
  const rawCanvas = findRawCanvasJson(manifestJson, canvasId, canvasIndex);
  if (!rawCanvas) return null;

  const label = normaliseLangValue(property(rawCanvas, "label"), locale);
  const summary = normaliseLangValue(
    property(rawCanvas, "summary") ?? property(rawCanvas, "description"),
    locale,
  );
  const rawRequired = property(rawCanvas, "requiredStatement");
  const attribution: ManifestAttribution = {
    label: normaliseLangValue(property(rawRequired, "label"), locale),
    value: normaliseLangValue(
      property(rawRequired, "value") ?? property(rawCanvas, "attribution"),
      locale,
    ),
  };
  const licence = normaliseLangValue(
    property(rawCanvas, "rights") ?? property(rawCanvas, "license"),
    locale,
  );
  const metadata = resolveMetadataItems(undefined, rawCanvas, locale);
  const homepages = resolveLinkResources(
    property(rawCanvas, "homepage") ?? property(rawCanvas, "related"),
    locale,
  );
  const seeAlso = resolveLinkResources(property(rawCanvas, "seeAlso"), locale);
  const renderings = resolveLinkResources(property(rawCanvas, "rendering"), locale);

  const hasDetails =
    Boolean(summary) ||
    Boolean(attribution.value) ||
    Boolean(licence) ||
    metadata.length > 0 ||
    homepages.length > 0 ||
    seeAlso.length > 0 ||
    renderings.length > 0;

  if (!hasDetails) return null;

  return {
    label,
    summary,
    attribution,
    licence,
    metadata,
    homepages,
    seeAlso,
    renderings,
  };
};

export const resolveManifestTitle = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson: unknown,
  locale: string,
): string => {
  const labelSource =
    property(manifestJson, "label") ?? manifestoObject?.getLabel?.();
  return normaliseLangValue(labelSource, locale);
};

export const resolveManifestDescription = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson: unknown,
  locale: string,
): string => {
  const descriptionSource =
    property(manifestJson, "summary") ??
    property(manifestJson, "description") ??
    manifestoObject?.getDescription?.();
  return normaliseLangValue(descriptionSource, locale);
};

export const resolveManifestAttribution = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson: unknown,
  locale: string,
): ManifestAttribution => {
  const requiredStatement = manifestoObject?.getRequiredStatement?.();
  const rawRequiredStatement = property(manifestJson, "requiredStatement");
  const requiredLabel =
    property(rawRequiredStatement, "label") ??
    call(requiredStatement, "getLabel") ??
    property(requiredStatement, "label");
  const requiredValue =
    property(rawRequiredStatement, "value") ??
    call(requiredStatement, "getValue") ??
    property(requiredStatement, "value") ??
    requiredStatement;
  const attributionSource =
    requiredValue ?? property(manifestJson, "attribution");

  return {
    label: normaliseLangValue(requiredLabel, locale),
    value: normaliseLangValue(attributionSource, locale),
  };
};

export const resolveManifestLicence = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson: unknown,
  locale: string,
): string => {
  const licenceSource =
    manifestoObject?.getLicense?.() ??
    property(manifestJson, "license") ??
    property(manifestJson, "rights");
  return normaliseLangValue(licenceSource, locale);
};

export const resolveManifestProviders = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson: unknown,
  locale: string,
): ManifestProvider[] => {
  const rawProviders =
    property(manifestJson, "provider") ?? manifestoObject?.getProviders?.();

  return normaliseArray(rawProviders)
    .map((provider: unknown) => {
      const id = resolveResourceId(provider);
      const label = normaliseLangValue(
        property(provider, "label") ?? call(provider, "getLabel"),
        locale,
      );
      if (!id && !label) return null;

      const homepage = normaliseArray(property(provider, "homepage"))[0];
      const logo = normaliseArray(property(provider, "logo"))[0];
      const seeAlso = normaliseArray(property(provider, "seeAlso"))[0];

      const resolvedProvider: ManifestProvider = { id, label };

      if (homepage) {
        const format = normaliseLangValue(property(homepage, "format"), locale);
        resolvedProvider.homepage = {
          id: resolveResourceId(homepage),
          label: normaliseLangValue(property(homepage, "label"), locale),
          ...(format ? { format } : {}),
        };
      }

      if (logo) {
        resolvedProvider.logo = {
          id: resolveResourceId(logo),
          ...(typeof property(logo, "width") === "number"
            ? { width: property(logo, "width") as number }
            : {}),
          ...(typeof property(logo, "height") === "number"
            ? { height: property(logo, "height") as number }
            : {}),
        };
      }

      if (seeAlso) {
        const format = normaliseLangValue(property(seeAlso, "format"), locale);
        const profile = normaliseLangValue(
          property(seeAlso, "profile"),
          locale,
        );
        resolvedProvider.seeAlso = {
          id: resolveResourceId(seeAlso),
          label: normaliseLangValue(property(seeAlso, "label"), locale),
          ...(format ? { format } : {}),
          ...(profile ? { profile } : {}),
        };
      }

      return resolvedProvider;
    })
    .filter((provider): provider is ManifestProvider => provider !== null);
};

const resolveLinkResources = (
  raw: unknown,
  locale: string,
): ManifestLinkResource[] => {
  const seen = new Set<string>();
  return normaliseArray(raw)
    .map((entry: unknown) => {
      if (typeof entry === "string") {
        const id = entry.trim();
        if (!id || seen.has(id)) return null;
        seen.add(id);
        return { id, label: "" };
      }
      const id = resolveResourceId(entry).trim();
      if (!id || seen.has(id)) return null;
      seen.add(id);
      const label = normaliseLangValue(
        property(entry, "label") ?? call(entry, "getLabel"),
        locale,
      );
      const format = normaliseLangValue(
        property(entry, "format") ?? call(entry, "getFormat"),
        locale,
      );
      const profile = normaliseLangValue(
        property(entry, "profile") ?? call(entry, "getProfile"),
        locale,
      );
      return {
        id,
        label,
        ...(format ? { format } : {}),
        ...(profile ? { profile } : {}),
      };
    })
    .filter((entry): entry is ManifestLinkResource => entry !== null);
};

export const resolveManifestHomepages = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson: unknown,
  locale: string,
): ManifestLinkResource[] => {
  const raw =
    property(manifestJson, "homepage") ??
    manifestoObject?.getProperty?.("homepage") ??
    property(manifestJson, "related") ??
    manifestoObject?.getProperty?.("related");
  return resolveLinkResources(raw, locale);
};

export const resolveManifestSeeAlso = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson: unknown,
  locale: string,
): ManifestLinkResource[] => {
  const raw =
    property(manifestJson, "seeAlso") ??
    manifestoObject?.getProperty?.("seeAlso");
  return resolveLinkResources(raw, locale);
};

export const resolveManifestRenderings = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson: unknown,
  locale: string,
): ManifestLinkResource[] => {
  const raw =
    property(manifestJson, "rendering") ??
    manifestoObject?.getProperty?.("rendering");
  return resolveLinkResources(raw, locale);
};

export type ManifestStartTarget = {
  canvasId: string;
  xywh?: { x: number; y: number; w: number; h: number };
  time?: number;
};

const parseXYWHString = (
  value: string,
): { x: number; y: number; w: number; h: number } | undefined => {
  const match = value.match(/(?:^|[#&])xywh=(\d+(?:\.\d+)?),(\d+(?:\.\d+)?),(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)/i);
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

const parseTimeFromFragment = (value: string): number | undefined => {
  const match = value.match(/(?:^|[#&])t=(\d+(?:\.\d+)?)/i);
  if (!match) return undefined;
  const t = Number(match[1]);
  return Number.isFinite(t) && t >= 0 ? t : undefined;
};

export const resolveManifestStart = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson: unknown,
): ManifestStartTarget | null => {
  const rawStart =
    property(manifestJson, "start") ??
    manifestoObject?.getProperty?.("start") ??
    property(normaliseArray(property(manifestJson, "sequences"))[0], "startCanvas") ??
    property(manifestJson, "startCanvas") ??
    manifestoObject?.getProperty?.("startCanvas");

  if (!rawStart) return null;

  let rawId = "";
  let xywh: { x: number; y: number; w: number; h: number } | undefined;
  let time: number | undefined;

  if (typeof rawStart === "string") {
    rawId = rawStart.trim();
  } else if (typeof rawStart === "object") {
    const type = String(
      property(rawStart, "type") ?? property(rawStart, "@type") ?? "",
    ).toLowerCase();

    if (type === "specificresource" || property(rawStart, "source")) {
      const source = property(rawStart, "source");
      rawId =
        typeof source === "string" ? source.trim() : resolveResourceId(source).trim();

      const selectors = normaliseArray(property(rawStart, "selector"));
      for (const selector of selectors) {
        const selectorType = String(
          property(selector, "type") ?? property(selector, "@type") ?? "",
        ).toLowerCase();
        if (selectorType === "pointselector") {
          const tVal = property(selector, "t");
          if (typeof tVal === "number" && Number.isFinite(tVal) && tVal >= 0) {
            time = tVal;
          }
        } else if (selectorType === "fragmentselector") {
          const val = property(selector, "value");
          if (typeof val === "string") {
            xywh ??= parseXYWHString(`#${val.replace(/^#/, "")}`);
            time ??= parseTimeFromFragment(`#${val.replace(/^#/, "")}`);
          }
        }
      }
    } else {
      rawId = resolveResourceId(rawStart).trim();
    }
  }

  if (!rawId) return null;
  const [bareId, fragment] = rawId.split("#");
  if (!bareId) return null;
  if (fragment) {
    xywh ??= parseXYWHString(`#${fragment}`);
    time ??= parseTimeFromFragment(`#${fragment}`);
  }

  return {
    canvasId: bareId,
    ...(xywh ? { xywh } : {}),
    ...(time !== undefined ? { time } : {}),
  };
};

export const resolveManifestGeoLocation = (
  manifestoObject: ManifestoManifest | undefined,
  manifestJson: unknown,
  locale: string,
): ManifestGeoLocation | null => {
  const navPlace =
    property(manifestJson, "navPlace") ?? manifestoObject?.navPlace;
  const feature = normaliseArray(property(navPlace, "features"))[0];
  const geometry = property(feature, "geometry");
  const coordinates = property(geometry, "coordinates");
  const [lng, lat] = Array.isArray(coordinates) ? coordinates : [];

  if (
    property(geometry, "type") !== "Point" ||
    typeof lat !== "number" ||
    typeof lng !== "number"
  ) {
    return null;
  }

  return {
    label: normaliseLangValue(
      property(property(feature, "properties"), "label"),
      locale,
    ),
    lat,
    lng,
  };
};
