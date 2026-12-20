import type { IIIFIdentifiable } from '../core/types/iiif';

export type MediaType = 'image' | 'video' | 'audio' | 'pdf' | 'model';

export type ImageRegion = {
  x: number;
  y: number;
  w: number;
  h: number;
  unit?: 'pixel' | 'percent';
};

export type MediaSource = {
  type: MediaType;
  id: string;
  src: string;
  format?: string;
  width?: number;
  height?: number;
  duration?: number;
  poster?: string;
  label?: string;
  rotation?: number;
  mirror?: boolean;
  region?: ImageRegion;
};

export type ResolvedMedia = {
  primary: MediaSource | null;
  alternates: MediaSource[];
};

export type TileSource = string | { type: 'image'; url: string };

/**
 * Extracts the id from an IIIF identifiable value
 */
const readId = (value: unknown): string | undefined => {
  if (!value) return undefined;
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    if ('id' in value && typeof value.id === 'string') return value.id;
    if ('@id' in value && typeof value['@id'] === 'string') return value['@id'];
  }
  return undefined;
};

const normaliseArray = <T>(value: T | T[] | undefined | null): T[] => {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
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

  // Type assertion for manifesto.js object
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

type ExtractedBodyEntry = {
  body: unknown;
  annotationSelector?: unknown;
};

const readProperty = (value: unknown, prop: string): unknown => {
  if (!value || typeof value !== 'object') return undefined;
  const obj = value as { getProperty?: (name: string) => unknown } & Record<string, unknown>;
  if (typeof obj.getProperty === 'function') {
    const val = obj.getProperty(prop);
    if (val !== undefined) return val;
  }
  return obj[prop];
};

const unwrapChoiceBodies = (candidate: unknown): unknown[] => {
  if (!candidate || typeof candidate !== 'object') return [];
  const obj = candidate as {
    getType?: () => string;
    type?: string;
    '@type'?: string;
    items?: unknown[];
    item?: unknown[];
  };
  const type = (typeof obj.getType === 'function' ? obj.getType() : obj.type ?? obj['@type'])
    ?.toLowerCase();
  if (type === 'choice' || type === 'oa:choice') {
    const items = readProperty(candidate, 'items') ?? obj.items ?? obj.item;
    if (Array.isArray(items) && items.length > 0) {
      return items.flatMap(unwrapChoiceBodies);
    }
  }
  return [candidate];
};

/**
 * Extracts media bodies from a canvas object along with any annotation-level selector.
 */
const extractCanvasBodies = (canvas: unknown): ExtractedBodyEntry[] => {
  const entries: ExtractedBodyEntry[] = [];
  if (!canvas || typeof canvas !== 'object') return entries;

  const pushBodies = (rawBodies: unknown, annotationSelector?: unknown) => {
    for (const candidate of normaliseArray(rawBodies)) {
      for (const body of unwrapChoiceBodies(candidate)) {
        entries.push({ body, annotationSelector });
      }
    }
  };

  const canvasObj = canvas as {
    getImages?: () => unknown[];
    getContent?: () => unknown[];
  };

  // Use manifesto.js API for v2 images
  if (typeof canvasObj.getImages === 'function') {
    const images = canvasObj.getImages();
    for (const image of images) {
      const imageObj = image as {
        getBody?: () => unknown | unknown[];
        getResource?: () => unknown;
      };
      const annotationSelector = readProperty(image, 'selector');
      // For v3, getBody() returns the bodies
      if (typeof imageObj.getBody === 'function') {
        const imageBodies = imageObj.getBody();
        if (Array.isArray(imageBodies) && imageBodies.length > 0) {
          pushBodies(imageBodies, annotationSelector);
        }
      }
      
      // For v2, getResource() returns the resource (body equivalent)
      // getBody() returns empty array for v2 manifests
      if (typeof imageObj.getResource === 'function') {
        const resource = imageObj.getResource();
        if (resource) {
          pushBodies(resource, annotationSelector);
        }
      }
    }
  }

  // Use manifesto.js API for v3 content (painting annotations)
  if (typeof canvasObj.getContent === 'function') {
    const content = canvasObj.getContent();
    for (const annotation of content) {
      const annotationObj = annotation as {
        getBody?: () => unknown | unknown[];
      };
      const annotationSelector = readProperty(annotation, 'selector');
      if (typeof annotationObj.getBody === 'function') {
        const annoBodies = annotationObj.getBody();
        if (annoBodies) {
          pushBodies(annoBodies, annotationSelector);
        }
      }
    }
  }

  const plainCanvas = canvas as {
    items?: Array<{
      items?: Array<{
        body?: unknown | unknown[];
        resource?: unknown;
        selector?: unknown;
      }>;
    }>;
    images?: Array<{
      body?: unknown | unknown[];
      resource?: unknown;
      selector?: unknown;
    }>;
  };

  for (const annotation of normaliseArray(plainCanvas.images)) {
    if (annotation.body) pushBodies(annotation.body, annotation.selector);
    if (annotation.resource) pushBodies(annotation.resource, annotation.selector);
  }

  for (const page of normaliseArray(plainCanvas.items)) {
    for (const annotation of normaliseArray(page?.items)) {
      if (annotation.body) pushBodies(annotation.body, annotation.selector);
      if (annotation.resource) pushBodies(annotation.resource, annotation.selector);
    }
  }

  return entries;
};

/**
 * Canvas renderings are downloadable or alternative representations, not
 * painting layers. They are considered only when the Canvas has no playable
 * painting body (for example, a rendering-only PDF Canvas).
 */
const extractCanvasRenderings = (canvas: unknown): unknown[] => {
  if (!canvas || typeof canvas !== 'object') return [];
  const canvasObj = canvas as {
    getProperty?: (prop: string) => unknown;
    rendering?: unknown | unknown[];
  };
  const renderings =
    typeof canvasObj.getProperty === 'function'
      ? canvasObj.getProperty('rendering')
      : canvasObj.rendering;
  return normaliseArray(renderings);
};

/**
 * Extracts IIIF image service ID from a body
 */
const extractServiceId = (body: unknown): string | undefined => {
  if (!body || typeof body !== 'object') return undefined;
  
  const bodyObj = body as {
    getProperty?: (prop: string) => unknown;
    service?: unknown;
  };
  
  // If it's a manifesto AnnotationBody, use getProperty
  if (typeof bodyObj.getProperty === 'function') {
    const service = bodyObj.getProperty('service');
    if (service) {
      const services = normaliseArray(service);
      if (services.length > 0) {
        return readId(services[0] as IIIFIdentifiable);
      }
    }
  }
  // Fallback for plain objects
  const services = normaliseArray(bodyObj?.service);
  if (services.length === 0) return undefined;
  return readId(services[0] as IIIFIdentifiable);
};

const ensureInfoJson = (serviceId: string): string => {
  if (serviceId.endsWith('info.json')) return serviceId;
  return `${serviceId.replace(/\/$/, '')}/info.json`;
};

/**
 * Guesses media type from body type and format properties
 */
const guessMediaType = (body: unknown): MediaType | null => {
  if (!body || typeof body !== 'object') return null;
  
  const bodyObj = body as {
    getType?: () => string;
    getFormat?: () => string;
    type?: string;
    '@type'?: string;
    format?: string;
  };
  
  // Get type and format from manifesto object if available
  const type = typeof bodyObj.getType === 'function' 
    ? bodyObj.getType() 
    : (bodyObj?.type || bodyObj?.['@type']);
  const format = typeof bodyObj.getFormat === 'function'
    ? bodyObj.getFormat()
    : bodyObj?.format;
  const id = readId(body as IIIFIdentifiable) ?? '';
  const lowerId = id.toLowerCase();

  if (typeof type === 'string') {
    const lower = type.toLowerCase();
    if (lower.includes('sound')) return 'audio';
    if (lower.includes('model') || lower.includes('3d')) return 'model';
    if (lower.includes('image')) return 'image';
    if (lower.includes('video')) return 'video';
    if (lower.includes('audio')) return 'audio';
    if (lower.includes('document') || lower.includes('pdf')) return 'pdf';
  }

  if (format) {
    if (format.startsWith('image/')) return 'image';
    if (format.startsWith('video/')) return 'video';
    if (format.startsWith('audio/')) return 'audio';
    if (format === 'application/pdf') return 'pdf';
    if (format.startsWith('model/')) return 'model';
  }

  if (lowerId.endsWith('.pdf')) return 'pdf';
  if (lowerId.endsWith('.mp4') || lowerId.endsWith('.webm')) return 'video';
  if (lowerId.endsWith('.mp3') || lowerId.endsWith('.wav')) return 'audio';
  if (lowerId.endsWith('.glb') || lowerId.endsWith('.gltf') || lowerId.endsWith('.obj')) {
    return 'model';
  }
  if (
    lowerId.endsWith('.jpg') ||
    lowerId.endsWith('.jpeg') ||
    lowerId.endsWith('.png')
  ) {
    return 'image';
  }

  return null;
};

const resolveLocalizedLabel = (
  value: unknown,
  locale = 'en',
): string | undefined => {
  if (value == null) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return undefined;
    const first = value[0];
    if (first && typeof first === 'object' && ('value' in first || '@value' in first)) {
      const baseLocale = locale.split('-')[0]?.toLowerCase() ?? locale.toLowerCase();
      const lowerLocale = locale.toLowerCase();
      const langOf = (entry: Record<string, unknown>) =>
        String(entry.locale ?? entry.language ?? entry['@language'] ?? '').toLowerCase();
      const records = value.filter(
        (entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'),
      );
      const match =
        records.find((entry) => langOf(entry) === lowerLocale) ??
        records.find((entry) => langOf(entry) === baseLocale) ??
        records.find((entry) => langOf(entry) === 'en') ??
        records.find((entry) => !langOf(entry)) ??
        records[0];
      return resolveLocalizedLabel(match?.value ?? match?.['@value'], locale);
    }
    const joined = value
      .map((entry) => resolveLocalizedLabel(entry, locale))
      .filter((entry): entry is string => Boolean(entry))
      .join(' ');
    return joined || undefined;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if ('value' in record || '@value' in record) {
      return resolveLocalizedLabel(record.value ?? record['@value'], locale);
    }
    const baseLocale = locale.split('-')[0] ?? locale;
    const candidate =
      record[locale] ??
      record[baseLocale] ??
      record.en ??
      record.none ??
      record[Object.keys(record)[0] ?? ''];
    return resolveLocalizedLabel(candidate, locale);
  }
  return undefined;
};

const parseRegionValue = (value: string): ImageRegion | undefined => {
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'full' || trimmed === 'square') return undefined;
  const isPercent = /^(?:pct|percent):/i.test(trimmed);
  const coords = trimmed.replace(/^(?:pct|percent):/i, '').split(',').map(Number);
  if (coords.length !== 4 || coords.some((n) => !Number.isFinite(n))) return undefined;
  const [x, y, w, h] = coords;
  if (w <= 0 || h <= 0) return undefined;
  return { x, y, w, h, unit: isPercent ? 'percent' : 'pixel' };
};

const parseRotationValue = (
  value: unknown,
): { rotation?: number; mirror?: boolean } => {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return {};
    const normalized = ((value % 360) + 360) % 360;
    return normalized !== 0 ? { rotation: normalized } : {};
  }
  if (typeof value !== 'string') return {};
  const trimmed = value.trim();
  if (!trimmed) return {};
  const mirror = trimmed.startsWith('!');
  const numeric = Number(mirror ? trimmed.slice(1) : trimmed);
  if (!Number.isFinite(numeric)) return mirror ? { mirror: true } : {};
  const normalized = ((numeric % 360) + 360) % 360;
  return {
    ...(normalized !== 0 ? { rotation: normalized } : {}),
    ...(mirror ? { mirror: true } : {}),
  };
};

const extractImageApiParamsFromSelectors = (
  selectors: unknown[],
): { region?: ImageRegion; rotation?: number; mirror?: boolean } => {
  let region: ImageRegion | undefined;
  let rotation: number | undefined;
  let mirror: boolean | undefined;

  for (const selector of selectors) {
    if (!selector || typeof selector !== 'object') continue;
    const type = String(
      readProperty(selector, 'type') ?? readProperty(selector, '@type') ?? '',
    ).toLowerCase();

    if (type === 'imageapiselector') {
      const rawRegion = readProperty(selector, 'region');
      if (typeof rawRegion === 'string' && !region) {
        region = parseRegionValue(rawRegion);
      }
      const rawRotation = readProperty(selector, 'rotation');
      if (rawRotation !== undefined && rotation === undefined && !mirror) {
        const parsed = parseRotationValue(rawRotation);
        if (parsed.rotation !== undefined) rotation = parsed.rotation;
        if (parsed.mirror) mirror = true;
      }
    } else if (type === 'fragmentselector') {
      const rawValue = readProperty(selector, 'value');
      if (typeof rawValue === 'string' && !region) {
        const match = rawValue.match(/(?:^|[#&])xywh=([^&]+)/i);
        if (match) region = parseRegionValue(match[1]);
      }
    }
  }

  return {
    ...(region ? { region } : {}),
    ...(rotation !== undefined ? { rotation } : {}),
    ...(mirror ? { mirror } : {}),
  };
};

const extractImageApiParamsFromUrl = (
  url: string,
): { region?: ImageRegion; rotation?: number; mirror?: boolean } => {
  const cleanUrl = url.split(/[?#]/, 1)[0] ?? '';
  const match = cleanUrl.match(
    /\/([^/]+)\/([^/]+)\/(!?\d+(?:\.\d+)?)\/[^/]+\.(?:jpg|jpeg|png|webp|tif|tiff|gif)$/i,
  );
  if (!match) return {};
  const [, rawRegion, , rawRotation] = match;
  const region = parseRegionValue(rawRegion);
  const { rotation, mirror } = parseRotationValue(rawRotation);
  return {
    ...(region ? { region } : {}),
    ...(rotation !== undefined ? { rotation } : {}),
    ...(mirror ? { mirror } : {}),
  };
};

const unwrapSpecificResource = (
  body: unknown,
  annotationSelector?: unknown,
): {
  resource: unknown;
  specificId?: string;
  specificLabel?: unknown;
  selectors: unknown[];
} => {
  const selectors: unknown[] = [...normaliseArray(annotationSelector)];
  if (!body || typeof body !== 'object') {
    return { resource: body, selectors };
  }
  const bodyObj = body as { getType?: () => string; type?: string; '@type'?: string };
  const rawType = (
    typeof bodyObj.getType === 'function' ? bodyObj.getType() : bodyObj.type ?? bodyObj['@type']
  )?.toLowerCase();

  if (rawType === 'specificresource' || rawType === 'oa:specificresource') {
    const source = readProperty(body, 'source');
    const bodySelector = readProperty(body, 'selector');
    if (bodySelector) selectors.push(...normaliseArray(bodySelector));
    if (source) {
      return {
        resource: source,
        specificId: readId(body),
        specificLabel: readProperty(body, 'label'),
        selectors,
      };
    }
  }

  const bodySelector = readProperty(body, 'selector');
  if (bodySelector) selectors.push(...normaliseArray(bodySelector));
  return { resource: body, selectors };
};

/**
 * Converts an IIIF body to a MediaSource
 */
const toMediaSource = (
  rawBody: unknown,
  canvas: unknown,
  locale = 'en',
  annotationSelector?: unknown,
): MediaSource | null => {
  const {
    resource: body,
    specificId,
    specificLabel,
    selectors,
  } = unwrapSpecificResource(rawBody, annotationSelector);

  const type = guessMediaType(body);
  if (!type) return null;

  const canvasId = typeof canvas === 'object' && canvas !== null
    ? (canvas as { id?: string }).id || readId(canvas as IIIFIdentifiable)
    : undefined;
  const id = specificId || readId(body as IIIFIdentifiable) || canvasId || `media-${Math.random()}`;
  
  const bodyObj = body as {
    getFormat?: () => string;
    format?: string;
    getWidth?: () => number;
    getHeight?: () => number;
    width?: number;
    height?: number;
    getProperty?: (prop: string) => unknown;
    duration?: number;
    label?: unknown;
  };
  
  const canvasObj = canvas as {
    getWidth?: () => number;
    getHeight?: () => number;
    getProperty?: (prop: string) => unknown;
    getDuration?: () => number;
    duration?: number;
  };
  
  // Get format using manifesto API if available
  const format = typeof bodyObj.getFormat === 'function' 
    ? bodyObj.getFormat() 
    : bodyObj?.format;
  
  // Get dimensions from canvas using manifesto API
  const canvasWidth = typeof canvasObj?.getWidth === 'function' ? canvasObj.getWidth() : undefined;
  const canvasHeight = typeof canvasObj?.getHeight === 'function' ? canvasObj.getHeight() : undefined;
  
  // Get dimensions from body using manifesto API if available
  const bodyWidth = typeof bodyObj.getWidth === 'function' ? bodyObj.getWidth() : bodyObj?.width;
  const bodyHeight = typeof bodyObj.getHeight === 'function' ? bodyObj.getHeight() : bodyObj?.height;
  
  const width = bodyWidth ?? canvasWidth;
  const height = bodyHeight ?? canvasHeight;
  
  // Get duration from body or canvas
  let duration = typeof bodyObj.getProperty === 'function' 
    ? bodyObj.getProperty('duration') 
    : bodyObj?.duration;
  if (!duration && typeof canvasObj.getDuration === 'function') {
    try {
      duration = canvasObj.getDuration();
    } catch {
      // getDuration may not be supported, use undefined
    }
  }
  
  // Get label (preferring localized language map over hardcoded en)
  const labelData =
    specificLabel ??
    (typeof bodyObj.getProperty === 'function'
      ? bodyObj.getProperty('label')
      : bodyObj?.label);
  const label = resolveLocalizedLabel(labelData, locale);
    
  // Get poster/thumbnail
  const posterData = typeof bodyObj.getProperty === 'function'
    ? (bodyObj.getProperty('poster') || bodyObj.getProperty('thumbnail'))
    : ((body as Record<string, unknown>)?.poster || (body as Record<string, unknown>)?.thumbnail);
  const poster = typeof posterData === 'string' 
    ? posterData 
    : Array.isArray(posterData) && posterData.length > 0
      ? (posterData[0] as { id?: string }).id
      : undefined;

  if (type === 'image') {
    const bodyIdUrl = readId(body) ?? '';
    const selectorParams = extractImageApiParamsFromSelectors(selectors);
    const urlParams = extractImageApiParamsFromUrl(bodyIdUrl);
    const region = selectorParams.region ?? urlParams.region;
    const rotation = selectorParams.rotation ?? urlParams.rotation;
    const mirror = selectorParams.mirror ?? urlParams.mirror;
    const serviceId = extractServiceId(body);
    if (serviceId) {
      return {
        type,
        id,
        src: ensureInfoJson(serviceId),
        format,
        width,
        height,
        label,
        ...(rotation !== undefined ? { rotation } : {}),
        ...(mirror ? { mirror } : {}),
        ...(region ? { region } : {}),
      };
    }

    if (!bodyIdUrl) return null;
    return {
      type,
      id,
      src: bodyIdUrl,
      format,
      width,
      height,
      label,
      ...(selectorParams.rotation !== undefined ? { rotation: selectorParams.rotation } : {}),
      ...(selectorParams.mirror ? { mirror: selectorParams.mirror } : {}),
      ...(selectorParams.region ? { region: selectorParams.region } : {}),
    };
  }

  const src = readId(body);
  if (!src) return null;

  return {
    type,
    id,
    src,
    format,
    width,
    height,
    duration: typeof duration === 'number' ? duration : undefined,
    poster,
    label,
  };
};

/**
 * Resolves media sources from a canvas object
 */
const resolveMediaFromCanvas = (canvas: unknown, locale = 'en'): ResolvedMedia => {
  if (!canvas) return { primary: null, alternates: [] };

  let sources: MediaSource[] = [];
  for (const { body, annotationSelector } of extractCanvasBodies(canvas)) {
    const source = toMediaSource(body, canvas, locale, annotationSelector);
    if (source) sources.push(source);
  }

  if (sources.length === 0) {
    sources = extractCanvasRenderings(canvas)
      .map((rendering) => toMediaSource(rendering, canvas, locale))
      .filter((source): source is MediaSource => source !== null);
  }

  const primary = sources[0] ?? null;
  const alternates = sources.slice(1);
  return { primary, alternates };
};

/**
 * Resolves media from a manifesto manifest object for a specific canvas
 */
export const resolveMedia = (
  manifestoObject: unknown,
  canvasId?: string,
  canvasIndex?: number,
  locale = 'en',
): ResolvedMedia => {
  const canvas = pickCanvas(manifestoObject, canvasId, canvasIndex);
  return resolveMediaFromCanvas(canvas, locale);
};

