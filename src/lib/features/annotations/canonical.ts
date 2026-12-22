/**
 * The bridge between canonical annotation documents and Mango's editor.
 *
 * The rule this file exists to enforce: the canonical document is the truth,
 * and `ResolvedAnnotation` is a lens over it. Nothing here rebuilds a document
 * from a projection — edits are patch operations addressed at canonical paths,
 * so a body Mango does not display, a refined selector it cannot draw, and a
 * vendor extension it has never heard of all survive an edit to the text.
 *
 * That is the difference from the adapter this replaces, which serialized a
 * flattened value back over the top of the original and lost everything it had
 * not modelled.
 */

import {
  createAnnotation,
  createTarget,
  createTextualBody,
  createTaggingBody,
  htmlToText,
  parseWebAnnotation,
  parseWebAnnotationPage,
  patchAnnotation,
  projectAnnotation,
  refOf,
  repathAnnotation,
  removeBody,
  addBody,
  setBodyLanguage,
  setBodyPurpose,
  setBodyTextDirection,
  setLabel,
  setMotivation,
  setStyleClass,
  setTargetGeometry,
  setTextualBodyValue,
  simplifyPathShape,
  stringLabel,
  type AnnotationProjection,
  type CanonicalAnnotation,
  type CanonicalAnnotationPage,
  type CanonicalLabel,
  type CanonicalResource,
  type CanonicalStylesheet,
  type Diagnostic,
  type NeutralShape,
  type PatchOperation,
  type TemporalFragment,
} from '@mango-iiif/w3c-parser';
import type {
  AnnotationBody,
  AnnotationPoint,
  ResolvedAnnotation,
} from '../../iiif/annotationResolver';
import type { AnnotationTool } from './model';
import type { AnnotationEditability, AnnotationProvenance } from './model';
import {
  DEFAULT_BODY_PURPOSE,
  DEFAULT_MOTIVATION,
  MANGO_NOTE_KEY,
  mintDraftId,
} from './profile';
import {
  bodyStyleForStyleClass,
  hintsForStyleClass,
  hintsFromInlineStyle,
  type PresentationHints,
} from './style';
import { toPresentation3 } from './interop';

export type ProjectionPolicy = {
  /** Languages to prefer when an annotation carries text in several. */
  preferredLanguages?: readonly string[];
};

const DEFAULT_LANGUAGES = ['en'];

/** Expands BCP 47 locales (e.g. `cy-GB` -> `['cy-GB', 'cy', 'en']`) while preserving order. */
export const expandPreferredLanguages = (
  preferredLanguages?: readonly string[],
): string[] => {
  const input = preferredLanguages?.length ? preferredLanguages : DEFAULT_LANGUAGES;
  const expanded: string[] = [];
  const add = (tag: string) => {
    const trimmed = tag.trim();
    if (trimmed && !expanded.includes(trimmed)) expanded.push(trimmed);
  };
  for (const raw of input) {
    add(raw);
    const base = raw.split('-')[0];
    if (base) add(base);
  }
  return expanded.length ? expanded : [...DEFAULT_LANGUAGES];
};

/**
 * Picks the best localized text from a canonical label (string or language map),
 * returning both the string and the BCP 47 tag it came from.
 */
const selectLocalizedLabel = (
  label: CanonicalLabel | undefined,
  preferredLanguages: readonly string[],
): { value: string; language?: string } | undefined => {
  if (!label) return undefined;
  if (label.form === 'string') {
    return label.value.trim() ? { value: label.value } : undefined;
  }

  const entries = Object.entries(label.value).filter(([, values]) => values.length > 0);
  if (entries.length === 0) return undefined;

  for (const wanted of preferredLanguages) {
    const lower = wanted.toLowerCase();
    const exact = entries.find(([lang]) => lang.toLowerCase() === lower);
    if (exact) {
      return {
        value: exact[1].join(' '),
        language: exact[0] === 'none' ? undefined : exact[0],
      };
    }
    const base = lower.split('-')[0];
    const prefix = entries.find(([lang]) => lang.toLowerCase().split('-')[0] === base);
    if (prefix) {
      return {
        value: prefix[1].join(' '),
        language: prefix[0] === 'none' ? undefined : prefix[0],
      };
    }
  }

  const none = entries.find(([lang]) => lang === 'none');
  if (none) return { value: none[1].join(' ') };

  const [firstLang, firstValues] = entries[0];
  return {
    value: firstValues.join(' '),
    language: firstLang === 'none' ? undefined : firstLang,
  };
};

const pickBestLanguageItem = <T extends { language?: string }>(
  items: readonly T[],
  preferredLanguages: readonly string[],
): T | undefined => {
  if (items.length === 0) return undefined;
  for (const wanted of preferredLanguages) {
    const lower = wanted.toLowerCase();
    const exact = items.find((item) => item.language?.toLowerCase() === lower);
    if (exact) return exact;
    const base = lower.split('-')[0];
    const prefix = items.find((item) => item.language?.toLowerCase().split('-')[0] === base);
    if (prefix) return prefix;
  }
  return items.find((item) => !item.language) ?? items[0];
};

/**
 * Purposes whose bodies are display text rather than tags or metadata.
 *
 * Ordered: an annotation carrying both a transcription and a comment shows the
 * comment, because the comment is what the annotator wrote about the region and
 * the transcription is what was already there.
 */
const TEXT_PURPOSES = ['commenting', 'describing', 'transcribing', 'editing'];

/* ------------------------------------------------------------------------- */
/* Geometry                                                                   */
/* ------------------------------------------------------------------------- */

/** The editor tool that authors a given shape, or null when none does. */
export const shapeTool = (
  shape: NeutralShape,
): Exclude<AnnotationTool, 'select'> | null => {
  switch (shape.type) {
    case 'rect':
      return 'rectangle';
    case 'point':
      return 'point';
    case 'polygon':
      return 'polygon';
    case 'line':
      return 'line';
    case 'freehand':
      return 'freehand';
    default:
      return null;
  }
};

/**
 * Collapses a `path` projection to a shape the editor can hold.
 *
 * A single open subpath is a freehand stroke and a single closed one is a
 * polygon, which covers everything Annotorello- and Recogito-style clients
 * emit. Genuine multi-subpath geometry has no editor representation and is
 * reported as render-only rather than silently flattened into one stroke that
 * joins two separate marks together.
 */
const shapeFromPath = (shape: NeutralShape): { shape: NeutralShape; editable: boolean } => {
  if (shape.type !== 'path') return { shape, editable: true };
  const simplified = simplifyPathShape(shape.geometry);
  if (simplified.type !== 'path') return { shape: simplified, editable: true };
  return { shape, editable: false };
};

/** Geometry fields of a `ResolvedAnnotation`, from a neutral shape. */
const geometryFromShape = (
  shape: NeutralShape,
): Pick<ResolvedAnnotation, 'shapeType' | 'rect' | 'point' | 'polygon'> => {
  switch (shape.type) {
    case 'rect':
      return { shapeType: 'rect', rect: shape.geometry };
    case 'point':
      return { shapeType: 'point', point: shape.geometry };
    case 'polygon':
      return { shapeType: 'polygon', polygon: { points: shape.geometry.points } };
    case 'freehand':
      return { shapeType: 'freehand', polygon: { points: shape.geometry.points } };
    case 'line':
      return {
        shapeType: 'line',
        polygon: { points: [shape.geometry.start, shape.geometry.end] },
      };
    case 'path': {
      // Drawable but not editable: every subpath's points, so the shape is
      // visible, with `shapeType` left unset so nothing offers to edit it.
      const points = shape.geometry.subpaths.flatMap((subpath) => subpath.points);
      return points.length ? { polygon: { points } } : {};
    }
    default:
      return {};
  }
};

/**
 * The neutral shape a `ResolvedAnnotation`'s geometry describes.
 *
 * `shapeType` is authoritative because every path shape shares the `polygon`
 * slot and the slot alone cannot say whether the last point joins the first.
 */
export const shapeFromResolved = (
  annotation: Pick<ResolvedAnnotation, 'shapeType' | 'rect' | 'point' | 'polygon'>,
): NeutralShape => {
  if (annotation.rect) return { type: 'rect', geometry: annotation.rect };
  if (annotation.point) return { type: 'point', geometry: annotation.point };
  const points: AnnotationPoint[] = annotation.polygon?.points ?? [];
  if (!points.length) return { type: 'none' };
  if (annotation.shapeType === 'line' && points.length >= 2) {
    return {
      type: 'line',
      geometry: { start: points[0], end: points[points.length - 1] },
    };
  }
  if (annotation.shapeType === 'freehand') return { type: 'freehand', geometry: { points } };
  return { type: 'polygon', geometry: { points } };
};

/* ------------------------------------------------------------------------- */
/* Projection: canonical document to Mango's rendering view                    */
/* ------------------------------------------------------------------------- */

/**
 * The web link a body points at, if it has one.
 *
 * A SpecificResource names its resource in `source` — the cookbook's
 * tagging-external-resource recipe links a Wikidata entity this way — and an
 * external body with no value is itself the resource. Only http(s) is kept: the
 * value ends up in an `href`, and a `javascript:` IRI there would run.
 */
const linkFor = (
  body: AnnotationProjection['bodies'][number],
  resource: CanonicalResource | undefined,
): string | undefined => {
  const candidate = resource?.source?.id ?? (body.isExternal ? body.id : undefined);
  return candidate && /^https?:\/\//i.test(candidate) ? candidate : undefined;
};

const labelFor = (
  resource: CanonicalResource | undefined,
  preferredLanguages: readonly string[],
): { value: string; language?: string } | undefined =>
  selectLocalizedLabel(resource?.label, preferredLanguages) ??
  selectLocalizedLabel(resource?.source?.label, preferredLanguages);

/**
 * Classifies a body for the list and the Canvas-content check.
 *
 * The canonical resource decides, not the projection: a projection reports text
 * and an image body has none, so classifying on the projection alone would file
 * every image as untyped and let a Presentation 2 painting annotation through as
 * an ordinary comment.
 */
const bodyFromProjection = (
  body: AnnotationProjection['bodies'][number],
  resource: CanonicalResource | undefined,
  preferredLanguages: readonly string[],
  annotation: CanonicalAnnotation,
  choiceGroup?: string,
  externalStylesheets?: Record<string, string>,
): AnnotationBody => {
  const embeddedTextSource =
    resource?.kind === 'SpecificResource' &&
    resource.source?.kind === 'TextualBody' &&
    typeof resource.source.value === 'string' &&
    resource.source.value.trim().length > 0
      ? resource.source
      : undefined;

  const isImage =
    Boolean(resource?.type.includes('Image')) ||
    Boolean(resource?.source?.type.includes('Image')) ||
    Boolean(body.format?.startsWith('image/'));
  const resolvedFormat = body.format ?? embeddedTextSource?.format;
  const isHtml =
    body.isHtml ||
    Boolean(resolvedFormat?.toLowerCase().includes('html'));
  const resolvedValue = embeddedTextSource?.value ?? body.text;
  const resolvedLanguage = body.language ?? embeddedTextSource?.language?.[0];
  const href = embeddedTextSource ? undefined : linkFor(body, resource);
  const localizedLabel = labelFor(resource, preferredLanguages);
  const styleClass = resource?.styleClass ?? resource?.source?.styleClass;
  const style = bodyStyleForStyleClass(annotation, styleClass, externalStylesheets);

  return {
    path: body.path,
    type: isImage
      ? 'image'
      : isHtml
        ? 'html'
        : embeddedTextSource
          ? 'text'
          : body.isExternal
            ? 'unknown'
            : 'text',
    ...(isImage ? { src: body.id ?? resource?.source?.id } : { value: resolvedValue }),
    ...(localizedLabel ? { label: localizedLabel.value } : {}),
    ...(localizedLabel?.language ? { labelLanguage: localizedLabel.language } : {}),
    ...(!isImage && href ? { href } : {}),
    ...(choiceGroup ? { choiceGroup } : {}),
    ...(styleClass ? { styleClass } : {}),
    ...(style ? { style } : {}),
    format: resolvedFormat,
    language: resolvedLanguage,
    textDirection: body.textDirection ?? embeddedTextSource?.textDirection,
    purpose: body.purposes[0] ?? resource?.purpose[0] ?? embeddedTextSource?.purpose[0],
  };
};

/** Every body in the document, flattened, so a projection path can be resolved. */
const bodyByPath = (
  annotation: CanonicalAnnotation,
): {
  resources: Map<string, CanonicalResource>;
  choiceGroupByPath: Map<string, string>;
} => {
  const resources = new Map<string, CanonicalResource>();
  const choiceGroupByPath = new Map<string, string>();
  const visit = (resource: CanonicalResource, choiceGroup?: string) => {
    resources.set(resource.path, resource);
    const activeGroup = choiceGroup ?? (resource.kind === 'Choice' ? resource.path : undefined);
    if (choiceGroup) choiceGroupByPath.set(resource.path, choiceGroup);
    if (resource.source) visit(resource.source, activeGroup);
    for (const item of resource.items) visit(item, activeGroup);
  };
  for (const body of annotation.bodies) visit(body);
  return { resources, choiceGroupByPath };
};

/**
 * Extracts deduplicated classification labels (`purpose: 'classifying'`) in the
 * viewer's preferred language so cards can display them as compact badges
 * instead of treating them as the main heading or body copy.
 */
export const selectClassifications = (
  bodies: readonly AnnotationBody[] | undefined,
  preferredLanguages?: readonly string[],
): string[] => {
  if (!bodies?.length) return [];
  const langs = expandPreferredLanguages(preferredLanguages);
  const classifying = bodies.filter(
    (body) => body.purpose === 'classifying' && Boolean(body.value?.trim()),
  );
  if (classifying.length === 0) return [];

  const distinctLanguages = new Set(
    classifying.map((body) => body.language?.toLowerCase()).filter(Boolean),
  );
  if (distinctLanguages.size > 1) {
    const chosen = pickBestLanguageItem(classifying, langs);
    return chosen?.value?.trim() ? [chosen.value.trim()] : [];
  }

  return Array.from(new Set(classifying.map((body) => body.value!.trim())));
};

/**
 * Collapses `Choice` alternatives and parallel multi-language text bodies to the
 * viewer's preferred language for display, omitting text already shown in the
 * card heading and classification bodies shown as badges.
 */
export const selectDisplayBodies = (
  bodies: readonly AnnotationBody[] | undefined,
  preferredLanguages?: readonly string[],
  heading?: string,
): AnnotationBody[] => {
  if (!bodies?.length) return [];
  const langs = expandPreferredLanguages(preferredLanguages);

  // 1. Resolve each Choice group to its single best language alternative.
  const choiceResolved: AnnotationBody[] = [];
  const handledGroups = new Set<string>();
  for (const body of bodies) {
    if (!body.choiceGroup) {
      choiceResolved.push(body);
      continue;
    }
    if (handledGroups.has(body.choiceGroup)) continue;
    handledGroups.add(body.choiceGroup);
    const alternatives = bodies.filter((entry) => entry.choiceGroup === body.choiceGroup);
    const chosen = pickBestLanguageItem(alternatives, langs);
    if (chosen) choiceResolved.push(chosen);
  }

  // 2. If top-level text/html bodies carry parallel translations (same purpose,
  //    multiple distinct languages), pick the preferred language instead of
  //    stacking every translation vertically.
  const deduped: AnnotationBody[] = [];
  const handledLangBuckets = new Set<string>();
  for (const body of choiceResolved) {
    const isTranslatableText =
      (body.type === 'text' || body.type === 'html') && Boolean(body.value?.trim()) && Boolean(body.language);
    if (!isTranslatableText) {
      deduped.push(body);
      continue;
    }
    const bucketKey = `${body.type}::${body.purpose ?? ''}`;
    const siblings = choiceResolved.filter(
      (entry) =>
        entry.type === body.type &&
        (entry.purpose ?? '') === (body.purpose ?? '') &&
        Boolean(entry.value?.trim()) &&
        Boolean(entry.language),
    );
    const distinctLanguages = new Set(siblings.map((entry) => entry.language?.toLowerCase()));
    if (distinctLanguages.size <= 1) {
      deduped.push(body);
      continue;
    }
    if (handledLangBuckets.has(bucketKey)) continue;
    handledLangBuckets.add(bucketKey);
    const chosen = pickBestLanguageItem(siblings, langs);
    if (chosen) deduped.push(chosen);
  }

  // 3. Omit classifying bodies (rendered as compact chips) and plain-text
  //    bodies whose exact value is already the card's heading.
  const normalizedHeading = heading?.trim();
  return deduped.filter((body) => {
    if (body.purpose === 'classifying') return false;
    if (body.type === 'image') return Boolean(body.src);
    if (body.type === 'html') return Boolean(body.value);
    if (body.type === 'text') {
      const value = body.value?.trim();
      if (!value) return false;
      return !normalizedHeading || value !== normalizedHeading;
    }
    return false;
  });
};

/**
 * Projects a canonical annotation into the shape the renderer and list use.
 *
 * The projection carries `document` and `targetPath` so any consumer can get
 * back to the resource that produced a value in order to patch it. That back
 * reference is what makes this a lens rather than a copy.
 */
export const projectToResolved = (
  annotation: CanonicalAnnotation,
  options: {
    provenance?: AnnotationProvenance;
    canvasId?: string;
    policy?: ProjectionPolicy;
    externalStylesheets?: Record<string, string>;
  } = {},
): ResolvedAnnotation | null => {
  const preferredLanguages = expandPreferredLanguages(options.policy?.preferredLanguages);
  const projection = projectAnnotation(annotation, {
    preferredLanguages,
    bodyPurposes: TEXT_PURPOSES,
    untypedBodiesMatch: true,
  });

  // A target for another Canvas is not this Canvas's annotation. Matching on
  // the source rather than dropping the annotation entirely keeps multi-target
  // annotations usable: one of their targets may well be this Canvas.
  const target =
    projection.targets.find(
      (entry) => !options.canvasId || !entry.source || entry.source === options.canvasId,
    ) ?? projection.targets[0];
  if (!target) return null;

  const resolvedShape = shapeFromPath(target.shape);
  const geometry = geometryFromShape(resolvedShape.shape);

  // Carry the SvgSelector markup on the projection. Renderers no longer need it
  // to tell an open path from a closed one — `shapeType` says so — but keeping
  // it means a shape Mango cannot edit can still be described exactly.
  const canonicalTarget = annotation.targets.find((entry) => entry.path === target.path);
  const svg = canonicalTarget?.selectors.find(
    (selector) => selector.path === target.selectorPath && selector.kind === 'SvgSelector',
  )?.value;
  if (geometry.polygon && svg) geometry.polygon = { ...geometry.polygon, svg };

  const styleClass = target.styleClass;
  const style = hintsForStyleClass(annotation, styleClass, options.externalStylesheets);
  const inlineStyle =
    typeof annotation.targets[0]?.extensions?.style === 'string'
      ? (annotation.targets[0].extensions.style as string)
      : undefined;
  const styleHints: PresentationHints | undefined =
    style.hints ?? hintsFromInlineStyle(inlineStyle);

  const editability: AnnotationEditability = !resolvedShape.editable
    ? 'render-only'
    : resolvedShape.shape.type === 'none' && target.preservedSelectors.length > 0
      ? 'unsupported'
      : 'editable';

  const note = annotation.extensions[MANGO_NOTE_KEY];
  const { resources, choiceGroupByPath } = bodyByPath(annotation);
  const projectedBodies = projection.bodies.map((body) =>
    bodyFromProjection(
      body,
      resources.get(body.path),
      preferredLanguages,
      annotation,
      choiceGroupByPath.get(body.path),
      options.externalStylesheets,
    ),
  );

  // Resolve tags respecting Choice alternatives so a bilingual tagging Choice
  // renders in the viewer's language rather than concatenating all languages.
  const resolvedTagBodies: AnnotationBody[] = [];
  const handledTagGroups = new Set<string>();
  for (const body of projectedBodies) {
    if (body.purpose !== 'tagging' || !body.value?.trim()) continue;
    if (body.choiceGroup) {
      if (handledTagGroups.has(body.choiceGroup)) continue;
      handledTagGroups.add(body.choiceGroup);
      const groupTags = projectedBodies.filter(
        (entry) =>
          entry.choiceGroup === body.choiceGroup &&
          entry.purpose === 'tagging' &&
          Boolean(entry.value?.trim()),
      );
      const chosen = pickBestLanguageItem(groupTags, preferredLanguages);
      if (chosen) resolvedTagBodies.push(chosen);
    } else {
      resolvedTagBodies.push(body);
    }
  }
  const tags = resolvedTagBodies.map((body) => body.value!.trim());

  const localizedAnnotationLabel = selectLocalizedLabel(annotation.label, preferredLanguages);

  // Determine the primary display text and its language:
  // 1. Selected textual body (`projection.text`), unless it only came from a
  //    `classifying` body (e.g. "Person") when a real tag/label/text body exists
  // 2. Tagging bodies (in the preferred language)
  // 3. Localized labels on linked/identifying SpecificResource bodies (e.g. Wikidata entities)
  // 4. Fallback to `projection.text` if classifying is all the annotation carries
  const labeledResourceBodies = projectedBodies.filter((body) => Boolean(body.label?.trim()));
  const matchingTextBodies = projection.text
    ? projectedBodies.filter((body) => body.value === projection.text)
    : [];
  const textIsOnlyClassifying =
    matchingTextBodies.length > 0 &&
    matchingTextBodies.every((body) => body.purpose === 'classifying');

  let text: string | undefined;
  let textLanguage: string | undefined;
  if (projection.text && !textIsOnlyClassifying) {
    text = projection.text;
    textLanguage = pickBestLanguageItem(matchingTextBodies, preferredLanguages)?.language;
  } else if (tags.length > 0) {
    text = tags.join(', ');
    textLanguage = resolvedTagBodies[0]?.language;
  } else if (labeledResourceBodies.length > 0) {
    const uniqueLabels = Array.from(
      new Set(labeledResourceBodies.map((body) => body.label!.trim())),
    );
    text = uniqueLabels.join(', ');
    textLanguage = labeledResourceBodies[0]?.labelLanguage;
  } else if (projection.text) {
    text = projection.text;
    textLanguage = pickBestLanguageItem(matchingTextBodies, preferredLanguages)?.language;
  } else {
    const firstTextualBody = projectedBodies.find(
      (body) => (body.type === 'html' || body.type === 'text') && Boolean(body.value?.trim()),
    );
    if (firstTextualBody?.value) {
      text =
        firstTextualBody.type === 'html'
          ? htmlToText(firstTextualBody.value)
          : firstTextualBody.value.trim();
      textLanguage = firstTextualBody.language;
    }
  }

  return {
    id: projection.id ?? mintDraftId(),
    ...geometry,
    time: target.temporal
      ? {
          start: target.temporal.start,
          end: Number.isFinite(target.temporal.end) ? target.temporal.end : undefined,
        }
      : undefined,
    text,
    ...(textLanguage ? { textLanguage } : {}),
    label: localizedAnnotationLabel?.value ?? projection.label,
    ...(localizedAnnotationLabel?.language
      ? { labelLanguage: localizedAnnotationLabel.language }
      : {}),
    notes: typeof note === 'string' ? note : undefined,
    tags,
    bodies: projectedBodies,
    motivation: projection.motivations.length ? projection.motivations : undefined,
    stylesheets: annotation.stylesheets
      .filter((sheet) => sheet.isReference && sheet.id)
      .map((sheet) => sheet.id as string),
    targetStyleClass: styleClass,
    targetStyle: inlineStyle,
    styleHints,
    document: annotation,
    targetPath: target.path,
    selectorPath: target.selectorPath,
    provenance: options.provenance,
    editability,
    diagnostics: projection.diagnostics,
  };
};

/**
 * Normalises whatever a caller hands in before the parser sees it.
 *
 * Applied at the entry points rather than at one call site, because a host
 * passing a Presentation 2 annotation — or a bare string target carrying a
 * media fragment — reaches the model through `addAnnotation` and the repository
 * as well as through the manifest. Doing this in the IIIF resolver alone meant
 * those routes silently lost the region.
 */
const normalizeInput = (json: unknown): unknown => {
  if (Array.isArray(json)) return json.map(normalizeInput);
  if (!json || typeof json !== 'object') return json;
  const record = json as Record<string, unknown>;
  if (Array.isArray(record.items)) {
    return { ...record, items: record.items.map(normalizeInput) };
  }
  if (Array.isArray(record.resources)) {
    return { ...record, resources: record.resources.map(normalizeInput) };
  }
  return toPresentation3(record);
};

/** Parses one annotation and projects it, keeping the parser's diagnostics. */
export const resolveAnnotationJson = (
  json: unknown,
  options: {
    provenance?: AnnotationProvenance;
    canvasId?: string;
    policy?: ProjectionPolicy;
  } = {},
): { annotation: ResolvedAnnotation | null; diagnostics: Diagnostic[] } => {
  try {
    const { document, diagnostics } = parseWebAnnotation(normalizeInput(json));
    const annotation = projectToResolved(document, options);
    return {
      annotation,
      diagnostics: annotation ? [...diagnostics, ...(annotation.diagnostics ?? [])] : diagnostics,
    };
  } catch {
    // `AnnotationParseError` means the input cannot be represented at all —
    // not a document Mango can show, and not one it should invent a shape for.
    return { annotation: null, diagnostics: [] };
  }
};

/** Parses an AnnotationPage and projects every annotation on it. */
export const resolvePageJson = (
  json: unknown,
  options: {
    provenance?: AnnotationProvenance;
    canvasId?: string;
    policy?: ProjectionPolicy;
  } = {},
): {
  page: CanonicalAnnotationPage | null;
  annotations: ResolvedAnnotation[];
  diagnostics: Diagnostic[];
} => {
  try {
    const { document, diagnostics } = parseWebAnnotationPage(normalizeInput(json), {
      allowBareArrays: true,
    });
    const annotations: ResolvedAnnotation[] = [];
    const all = [...diagnostics];
    for (const item of document.items) {
      const resolved = projectToResolved(item, options);
      if (!resolved) continue;
      annotations.push(resolved);
      all.push(...(resolved.diagnostics ?? []));
    }
    return { page: document, annotations, diagnostics: all };
  } catch {
    return { page: null, annotations: [], diagnostics: [] };
  }
};

/* ------------------------------------------------------------------------- */
/* Authoring                                                                  */
/* ------------------------------------------------------------------------- */

export type CreateInput = {
  id?: string;
  canvasId: string;
  shape: NeutralShape;
  temporal?: TemporalFragment;
  text?: string;
  /**
   * Parallel publishable text bodies, for example translations of the same
   * annotation. `text` remains the convenient single-body authoring form;
   * callers that already have a language map should use this collection so no
   * translation has to be collapsed into a display projection first.
   */
  textBodies?: readonly {
    value: string;
    purpose?: string;
    format?: string;
    language?: string;
    textDirection?: string;
  }[];
  label?: string;
  note?: string;
  tags?: readonly string[];
  motivation?: string;
  bodyPurpose?: string;
  language?: string;
  styleClass?: string;
  stylesheet?: CanonicalStylesheet | null;
};

/**
 * Builds a canonical annotation from an authoring action.
 *
 * `motivation` defaults to `commenting` and `styleClass` is a separate argument
 * from it, which is the structural reason `motivation: "mine"` cannot recur:
 * there is no parameter through which a layer name could reach the motivation
 * field, and `createAnnotation` would refuse it if there were.
 */
export const createMangoAnnotation = (input: CreateInput): CanonicalAnnotation => {
  const bodies: CanonicalResource[] = [];
  for (const entry of input.textBodies ?? []) {
    const value = entry.value.trim();
    if (!value) continue;
    bodies.push(
      createTextualBody(value, {
        purpose: entry.purpose ?? input.bodyPurpose ?? DEFAULT_BODY_PURPOSE,
        ...(entry.format ? { format: entry.format } : {}),
        ...(entry.language ? { language: entry.language } : {}),
        ...(entry.textDirection ? { textDirection: entry.textDirection } : {}),
      }),
    );
  }
  const text = input.text?.trim();
  if (text) {
    bodies.push(
      createTextualBody(text, {
        purpose: input.bodyPurpose ?? DEFAULT_BODY_PURPOSE,
        ...(input.language ? { language: input.language } : {}),
      }),
    );
  }
  for (const tag of input.tags ?? []) {
    const value = tag.trim().replace(/\s+/g, ' ');
    if (value) bodies.push(createTaggingBody(value));
  }

  const annotation = createAnnotation({
    id: input.id ?? mintDraftId(),
    motivation: input.motivation ?? DEFAULT_MOTIVATION,
    bodies,
    targets: [
      createTarget(input.canvasId, input.shape, {
        ...(input.temporal ? { temporal: input.temporal } : {}),
        ...(input.styleClass ? { styleClass: input.styleClass } : {}),
      }),
    ],
    ...(input.label ? { label: stringLabel(input.label) } : {}),
    ...(input.stylesheet ? { stylesheets: [input.stylesheet] } : {}),
  });

  const note = input.note?.trim();
  const withNoteApplied = note ? withNote(annotation, note) : annotation;
  /*
   * Builders give each resource a default path, so two bodies built separately
   * arrive carrying the same one. Patch operations address by path, and an
   * ambiguous path means an edit to the comment can land on the tag — which it
   * did. Repathing assigns each node its real position before anything can
   * reference it.
   */
  return repathAnnotation(withNoteApplied);
};

/**
 * Attaches a private note as an application extension.
 *
 * Not a body. A body is publishable content by construction, so a private note
 * stored as one is a private note that gets published the first time anybody
 * exports — which is exactly what Mango used to do with `describing` bodies.
 */
const withNote = (
  annotation: CanonicalAnnotation,
  note: string | undefined,
): CanonicalAnnotation => {
  const extensions = { ...annotation.extensions };
  if (note?.trim()) extensions[MANGO_NOTE_KEY] = note.trim();
  else delete extensions[MANGO_NOTE_KEY];
  return { ...annotation, extensions };
};

/* ------------------------------------------------------------------------- */
/* Editing                                                                    */
/* ------------------------------------------------------------------------- */

const tagValue = (body: CanonicalResource): string => (body.value ?? '').trim();

const isTagBody = (body: CanonicalResource): boolean => body.purpose.includes('tagging');

/**
 * The body a text edit should address.
 *
 * The first body carrying display text, never simply the first body: an
 * annotation whose first body is a tag would otherwise have its tag overwritten
 * with the comment, which is the sibling-clobbering bug in a new costume.
 */
const displayBody = (
  annotation: CanonicalAnnotation,
  bodyPath?: string,
): CanonicalResource | undefined =>
  annotation.bodies.find(
    (body) =>
      (!bodyPath || body.path === bodyPath) &&
      !isTagBody(body) &&
      body.kind === 'TextualBody' &&
      (body.purpose.length === 0 || body.purpose.some((purpose) => TEXT_PURPOSES.includes(purpose))),
  );

/**
 * Translates a Mango-level edit into patch operations.
 *
 * Only fields the patch actually carries produce operations, so a save that
 * changes the label cannot rewrite the geometry, and an edit Mango has no
 * operation for leaves the document alone rather than approximating it.
 */
const operationsForPatch = (
  annotation: CanonicalAnnotation,
  patch: Partial<ResolvedAnnotation>,
  options: {
    language?: string;
    bodyPurpose?: string;
    textDirection?: string;
    bodyPath?: string;
    createBody?: boolean;
  } = {},
): PatchOperation[] => {
  const operations: PatchOperation[] = [];
  const addressedBody = options.createBody
    ? undefined
    : displayBody(annotation, options.bodyPath);

  if (patch.text !== undefined) {
    const body = addressedBody;
    const value = patch.text.trim();
    if (body) {
      operations.push(setTextualBodyValue(refOf(body), patch.text));
      // An emptied body is removed rather than left as an empty string: an
      // empty TextualBody is a body that says nothing, and it round-trips
      // through every consumer as content the annotation does not have.
      if (!value) operations.push(removeBody(refOf(body)));
    } else if (value) {
      operations.push(
        addBody(
          createTextualBody(patch.text, {
            purpose: options.bodyPurpose ?? DEFAULT_BODY_PURPOSE,
            ...(options.language ? { language: options.language } : {}),
            ...(options.textDirection ? { textDirection: options.textDirection } : {}),
          }),
          options.createBody ? annotation.bodies.length : 0,
        ),
      );
    }
  }

  // Language and direction address the body the text came from, so setting a
  // language cannot move a tag into another one.
  if (options.language !== undefined) {
    const body = addressedBody;
    if (body) {
      operations.push(
        setBodyLanguage(refOf(body), options.language ? [options.language] : []),
      );
    }
  }

  if (options.textDirection !== undefined) {
    const body = addressedBody;
    if (body) {
      operations.push(
        setBodyTextDirection(refOf(body), options.textDirection || undefined),
      );
    }
  }

  if (options.bodyPurpose !== undefined) {
    const body = addressedBody;
    if (body) {
      operations.push(
        setBodyPurpose(refOf(body), options.bodyPurpose ? [options.bodyPurpose] : []),
      );
    }
  }

  if (patch.label !== undefined) {
    operations.push(setLabel(patch.label.trim() ? stringLabel(patch.label) : undefined));
  }

  if (patch.motivation !== undefined) {
    const motivations = patch.motivation?.filter(Boolean) ?? [];
    if (motivations.length) operations.push(setMotivation(motivations));
  }

  if (patch.tags !== undefined) {
    const wanted = patch.tags.map((tag) => tag.trim().replace(/\s+/g, ' ')).filter(Boolean);
    const existing = annotation.bodies.filter(isTagBody);
    const keep = new Set(wanted.map((tag) => tag.toLowerCase()));
    for (const body of existing) {
      if (!keep.has(tagValue(body).toLowerCase())) operations.push(removeBody(refOf(body)));
    }
    const present = new Set(existing.map((body) => tagValue(body).toLowerCase()));
    for (const tag of wanted) {
      if (!present.has(tag.toLowerCase())) operations.push(addBody(createTaggingBody(tag)));
    }
  }

  const geometryChanged =
    patch.rect !== undefined ||
    patch.point !== undefined ||
    patch.polygon !== undefined ||
    patch.shapeType !== undefined;
  if (geometryChanged) {
    const target = annotation.targets[0];
    if (target) {
      const shape = shapeFromResolved({
        shapeType: patch.shapeType,
        rect: patch.rect,
        point: patch.point,
        polygon: patch.polygon,
      });
      if (shape.type !== 'none') {
        operations.push(setTargetGeometry(refOf(target), shape));
      }
    }
  }

  if (patch.targetStyleClass !== undefined) {
    const target = annotation.targets[0];
    if (target) {
      operations.push(setStyleClass(refOf(target), patch.targetStyleClass || undefined));
    }
  }

  return operations;
};

export type ApplyResult = {
  document: CanonicalAnnotation;
  diagnostics: Diagnostic[];
  changed: boolean;
};

/**
 * Applies a Mango-level edit to a canonical document.
 *
 * Notes and stylesheets are applied outside `patchAnnotation` because they are
 * not W3C body or target operations — the note is a Mango extension and the
 * stylesheet is annotation-level. Everything the parser owns goes through the
 * parser, so a rejected operation rejects the whole patch instead of leaving
 * the document half-changed.
 */
export const applyPatch = (
  annotation: CanonicalAnnotation,
  patch: Partial<ResolvedAnnotation>,
  options: {
    language?: string;
    bodyPurpose?: string;
    textDirection?: string;
    bodyPath?: string;
    createBody?: boolean;
    stylesheet?: CanonicalStylesheet | null;
  } = {},
): ApplyResult => {
  const operations = operationsForPatch(annotation, patch, options);
  let document = annotation;
  const diagnostics: Diagnostic[] = [];
  let changed = false;

  if (operations.length) {
    const result = patchAnnotation(annotation, operations);
    diagnostics.push(...result.diagnostics);
    if (result.changed) {
      document = result.document;
      changed = true;
    }
  }

  if (patch.notes !== undefined) {
    const next = withNote(document, patch.notes);
    changed = changed || next.extensions[MANGO_NOTE_KEY] !== document.extensions[MANGO_NOTE_KEY];
    document = next;
  }

  if (options.stylesheet !== undefined) {
    const stylesheets = options.stylesheet ? [options.stylesheet] : [];
    document = { ...document, stylesheets, stylesheetCardinality: stylesheets.length ? 'single' : 'absent' };
    changed = true;
  }

  return { document, diagnostics, changed };
};

/**
 * Applies an edit to a projection by way of its canonical document.
 *
 * The projection is rebuilt from the patched document rather than merged over
 * the old one, so the two cannot disagree about what the annotation now says.
 * A projection with no document behind it — one built by hand, or supplied by a
 * host as a plain object — falls back to a shallow merge, which is lossy but is
 * the most that can be done when there is no document to be lossless about.
 */
export const applyResolvedPatch = (
  annotation: ResolvedAnnotation,
  patch: Partial<ResolvedAnnotation>,
  options: {
    language?: string;
    bodyPurpose?: string;
    textDirection?: string;
    bodyPath?: string;
    createBody?: boolean;
    stylesheet?: CanonicalStylesheet | null;
  } = {},
): ResolvedAnnotation => {
  if (!annotation.document) return { ...annotation, ...patch };
  const { document, changed } = applyPatch(annotation.document, patch, options);
  if (!changed) return { ...annotation, ...patch };
  const projected = projectToResolved(document, { provenance: annotation.provenance });
  return projected
    ? { ...projected, id: annotation.id, provenance: annotation.provenance }
    : { ...annotation, ...patch };
};

/** Plain text for search and list display, HTML bodies and resource labels included. */
export const searchTextFor = (annotation: ResolvedAnnotation): string =>
  [
    annotation.label,
    annotation.text,
    ...(annotation.bodies ?? []).flatMap((body) => [
      body.label,
      body.type === 'html' ? htmlToText(body.value ?? '') : (body.value ?? ''),
    ]),
    ...(annotation.tags ?? []),
  ]
    .filter(Boolean)
    .join(' ');
