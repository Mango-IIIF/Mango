<script lang="ts">
  import { readable } from 'svelte/store';
  import { formatTime } from '@mango-iiif/annotation/model';
  import { getViewerContext } from '../context';
  import { t } from '../../core/i18n';
  import { sanitizeHtml } from '../util/sanitiseHtml';
  import {
    expandPreferredLanguages,
    selectClassifications,
    selectDisplayBodies,
  } from '../../features/annotations/canonical';
  import type {
    AnnotationBody,
    AnnotationTime,
    ResolvedAnnotation,
  } from '../../iiif/annotationResolver';
  import PanelCloseButton from './PanelCloseButton.svelte';

  interface Props {
    redesigned?: boolean;
    embedded?: boolean;
    onclose?: (() => void) | undefined;
  }

  let {
    redesigned = false,
    embedded = false,
    onclose = undefined,
  }: Props = $props();

  const viewer = getViewerContext();
  const { overlayAnnotations, uiLocale, metadataLocale, mediaType } = viewer.derived;
  const listAnnotations = viewer.derived.displayAnnotations ?? overlayAnnotations;
  const { activeAnnotationId, keepAnnotationsVisible } = viewer.state;
  const mediaTime = viewer.state.mediaTime ?? readable(0);
  const controller = viewer.controller;
  const isAVMedia = $derived($mediaType === 'audio' || $mediaType === 'video');

  const preferredLanguages = $derived(
    expandPreferredLanguages([$uiLocale, $metadataLocale, 'en']),
  );

  const headingFor = (annotation: ResolvedAnnotation): string =>
    annotation.label || annotation.text || $t('viewer.panels.annotations.fallback');

  const headingLanguageFor = (annotation: ResolvedAnnotation): string | undefined =>
    annotation.label ? annotation.labelLanguage : annotation.textLanguage;

  const linkLabelFor = (body: AnnotationBody, heading: string): string => {
    const label = body.label?.trim();
    if (label && label !== heading.trim()) return label;
    return body.href ?? '';
  };

  /*
   * Selecting zooms to the annotation's region, or opens it in the editor.
   * An annotation on the whole canvas has no region, so outside the editor a
   * click would do nothing and the card should not look clickable.
   */
  const isPlaced = (annotation: ResolvedAnnotation) =>
    Boolean(annotation.rect || annotation.point || annotation.polygon);

  const isSelectable = (annotation: ResolvedAnnotation) =>
    isPlaced(annotation) || Boolean(annotation.time);

  const formatTimestamp = (seconds: number): string =>
    formatTime(seconds, { padHours: true });

  const formatTimeRange = (time: AnnotationTime): string =>
    time.end !== undefined && time.end > time.start
      ? `${formatTimestamp(time.start)} – ${formatTimestamp(time.end)}`
      : formatTimestamp(time.start);

  const isPlayingAtTime = (annotation: ResolvedAnnotation, currentTime: number): boolean => {
    if (!isAVMedia || !annotation.time) return false;
    const { start, end } = annotation.time;
    if (end !== undefined && end > start) {
      return currentTime >= start && currentTime <= end;
    }
    return currentTime >= start && currentTime <= start + 1;
  };

  const selectAnnotation = (id: string) => {
    controller.handleAnnotationSelect({ id });
  };
</script>

{#snippet cardContent(annotation: ResolvedAnnotation)}
  {@const heading = headingFor(annotation)}
  {@const headingLang = headingLanguageFor(annotation)}
  {@const classifications = selectClassifications(annotation.bodies, preferredLanguages)}
  {@const displayBodies = selectDisplayBodies(annotation.bodies, preferredLanguages, heading)}
  {@const pageLabel = annotation.pageLabel?.trim()}
  {@const showPageLabel = Boolean(pageLabel && !classifications.includes(pageLabel))}
  {#if annotation.motivation?.includes('tagging') || classifications.length > 0 || showPageLabel || annotation.time}
    <div class="annotation-list__header">
      {#if annotation.motivation?.includes('tagging') || classifications.length > 0 || showPageLabel}
        <div class="annotation-list__badges">
          {#if annotation.motivation?.includes('tagging')}
            <span class="annotation-list__badge">{$t('viewer.panels.annotations.tag')}</span>
          {/if}
          {#if showPageLabel}
            <span class="annotation-list__badge annotation-list__badge--classification">
              {pageLabel}
            </span>
          {/if}
          {#each classifications as classification (classification)}
            <span class="annotation-list__badge annotation-list__badge--classification">
              {classification}
            </span>
          {/each}
        </div>
      {/if}
      {#if annotation.time}
        <time class="annotation-list__meta">
          {formatTimeRange(annotation.time)}
        </time>
      {/if}
    </div>
  {/if}
  <div class="annotation-list__label" lang={headingLang}>
    {heading}
  </div>
  {#if displayBodies.length}
    <div class="annotation-list__bodies">
      {#each displayBodies as body}
        {#if body.type === 'image' && body.src}
          <figure
            class="annotation-body annotation-body--image {body.styleClass ?? ''}"
            style={body.style}
          >
            <img
              src={body.src}
              alt={heading}
              loading="lazy"
            />
          </figure>
        {:else if body.type === 'html' && body.value}
          <div
            class="annotation-body annotation-body--html {body.styleClass ?? ''}"
            lang={body.language}
            style={body.style}
          >
            {@html sanitizeHtml(body.value)}
          </div>
        {:else if body.value}
          <div
            class="annotation-body annotation-body--text {body.styleClass ?? ''}"
            lang={body.language}
            style={body.style}
          >
            {body.value}
          </div>
        {/if}
      {/each}
    </div>
  {/if}
{/snippet}

<section
  class="panel panel--annotations"
  class:panel--embedded={embedded}
  aria-label={$t('viewer.panels.annotations.label')}
>
  {#if !embedded}
    <div class="panel__header">
      <div class="panel__title">{$t('viewer.panels.annotations.title')}</div>
      <PanelCloseButton
        lucide={redesigned}
        label={$t('viewer.panels.annotations.close')}
        {onclose}
      />
    </div>
  {/if}
  {#if !isAVMedia}
    <button
      type="button"
      role="switch"
      class="annotation-visibility-toggle"
      class:annotation-visibility-toggle--active={$keepAnnotationsVisible}
      aria-checked={$keepAnnotationsVisible}
      onclick={() => keepAnnotationsVisible.update((visible) => !visible)}
    >
      <span class="annotation-visibility-toggle__copy">
        <span class="annotation-visibility-toggle__label">
          {$t('viewer.panels.annotations.keepVisible')}
        </span>
        <span class="annotation-visibility-toggle__description">
          {$t('viewer.panels.annotations.keepVisibleDescription')}
        </span>
      </span>
      <span class="annotation-visibility-toggle__switch" aria-hidden="true">
        <span></span>
      </span>
    </button>
  {/if}
  <div class="panel__body">
    {#if $listAnnotations.length === 0}
      <div class="panel__empty">
        {$t('viewer.panels.annotations.emptyList')}
      </div>
    {:else}
      <ul class="annotation-list">
        {#each $listAnnotations as annotation}
          {@const playingActive = isPlayingAtTime(annotation, $mediaTime)}
          <li
            class="annotation-list__item {annotation.motivation?.includes('tagging') ? 'annotation-list__item--tag' : ''}"
            class:annotation-list__item--placed={isPlaced(annotation)}
            class:annotation-list__item--active={annotation.id === $activeAnnotationId || playingActive}
            aria-current={playingActive ? 'time' : undefined}
          >
            {#if isSelectable(annotation)}
              <button
                class="annotation-list__select"
                type="button"
                onclick={() => selectAnnotation(annotation.id)}
              >
                {@render cardContent(annotation)}
              </button>
            {:else}
              <div class="annotation-list__content">
                {@render cardContent(annotation)}
              </div>
            {/if}
            <!-- In the card but outside the button: a link nested in a button
                 is invalid and clicking it would also select the annotation. -->
            {#if annotation.bodies?.some((body) => body.href)}
              {@const heading = headingFor(annotation)}
              <ul class="annotation-list__links">
                {#each annotation.bodies.filter((body) => body.href) as body}
                  {@const linkLabel = linkLabelFor(body, heading)}
                  <li>
                    <a
                      href={body.href}
                      lang={linkLabel !== body.href ? body.labelLanguage : undefined}
                      title={linkLabel !== body.href ? body.href : undefined}
                      target="_blank"
                      rel="noopener noreferrer">{linkLabel}</a
                    >
                  </li>
                {/each}
              </ul>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</section>

<style>
  .annotation-visibility-toggle {
    width: 100%;
    margin: 0 0 12px;
    padding: 9px 11px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border: 1px solid var(--viewer-panel-border, rgba(255, 255, 255, 0.12));
    border-radius: var(--viewer-control-radius, 8px);
    background: var(--viewer-well-bg, rgba(255, 255, 255, 0.045));
    color: var(--viewer-text);
    text-align: left;
    cursor: pointer;
  }

  .annotation-visibility-toggle:hover {
    background: var(--viewer-toolbar-button-hover-bg, rgba(255, 255, 255, 0.075));
  }

  .annotation-visibility-toggle:focus-visible {
    outline: 2px solid var(--viewer-focus-ring, var(--viewer-accent-2, #2ac7ff));
    outline-offset: 2px;
  }

  .annotation-visibility-toggle__copy {
    display: grid;
    gap: 3px;
    min-width: 0;
  }

  .annotation-visibility-toggle__label {
    font-size: 12px;
    font-weight: 650;
    line-height: 1.3;
  }

  .annotation-visibility-toggle__description {
    color: var(--viewer-muted);
    font-size: 11px;
    line-height: 1.35;
  }

  .annotation-visibility-toggle__switch {
    flex: 0 0 auto;
    width: 34px;
    height: 20px;
    box-sizing: border-box;
    padding: 2px;
    border: 1px solid var(--viewer-panel-border, rgba(255, 255, 255, 0.18));
    border-radius: 999px;
    background: var(--viewer-panel-border, rgba(255, 255, 255, 0.12));
    transition: background-color 160ms ease, border-color 160ms ease;
  }

  .annotation-visibility-toggle__switch span {
    display: block;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--viewer-text);
    transition: transform 160ms ease;
  }

  .annotation-visibility-toggle--active .annotation-visibility-toggle__switch {
    border-color: var(--viewer-link, var(--viewer-accent-2, #2ac7ff));
    background: var(--viewer-link, var(--viewer-accent-2, #2ac7ff));
  }

  .annotation-visibility-toggle--active .annotation-visibility-toggle__switch span {
    background: #ffffff;
    transform: translateX(14px);
  }

  .annotation-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 8px;
  }

  .annotation-list__item {
    display: grid;
    gap: 6px;
    padding: 8px 10px;
    border-radius: 10px;
    background: var(--viewer-well-bg, rgba(255, 255, 255, 0.05));
    font-size: 12px;
    border: 1px solid var(--viewer-panel-border, transparent);
  }

  .annotation-list__content {
    display: grid;
    gap: 6px;
  }

  .annotation-list__select {
    display: grid;
    gap: 6px;
    width: 100%;
    margin: 0;
    padding: 0;
    appearance: none;
    background: none;
    border: 0;
    border-radius: 6px;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .annotation-list__item--tag {
    border: 1px solid rgba(255, 79, 162, 0.35);
    background: rgba(255, 79, 162, 0.08);
  }

  /* Drawn on the canvas: matches the default layer colour of the shape. */
  .annotation-list__item--placed {
    border: 1px solid rgba(167, 139, 250, 0.4);
    background: rgba(167, 139, 250, 0.1);
  }

  .annotation-list__item--active {
    border-color: var(--viewer-focus-ring, var(--viewer-accent-2, #2ac7ff));
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--viewer-focus-ring, #2ac7ff) 35%, transparent);
  }

  .annotation-list__select:focus-visible {
    outline: 2px solid var(--viewer-focus-ring, var(--viewer-accent-2, #2ac7ff));
    outline-offset: 2px;
  }

  .annotation-list__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .annotation-list__badges {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    min-width: 0;
  }

  .annotation-list__badge {
    padding: 2px 6px;
    border-radius: 999px;
    background: rgba(255, 79, 162, 0.2);
    color: var(--viewer-text);
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  .annotation-list__badge--classification {
    background: var(--viewer-panel, rgba(255, 255, 255, 0.08));
    border: 1px solid var(--viewer-panel-border, rgba(255, 255, 255, 0.14));
    color: var(--viewer-muted);
    text-transform: none;
    letter-spacing: 0.02em;
  }

  .annotation-list__label {
    color: var(--viewer-text);
    font-weight: 600;
    line-height: 1.4;
  }

  .annotation-list__meta {
    margin-left: auto;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--viewer-muted);
  }

  .annotation-list__bodies {
    display: grid;
    gap: 6px;
  }

  .annotation-list__links {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 2px;
    font-size: 11px;
    line-height: 1.4;
  }

  .annotation-list__links a {
    color: var(--viewer-link, var(--viewer-accent-2, #2ac7ff));
    overflow-wrap: anywhere;
  }

  .annotation-body {
    color: var(--viewer-text);
    font-size: 12px;
    line-height: 1.4;
  }

  .annotation-body[style] {
    padding: 6px 8px;
    border-radius: 6px;
  }

  .annotation-body--image {
    margin: 0;
  }

  .annotation-body--image img {
    width: 100%;
    border-radius: 8px;
    display: block;
    border: 1px solid rgba(255, 255, 255, 0.08);
  }

  :global(.annotation-body--html p) {
    margin: 0 0 6px;
  }

  :global(.annotation-body--html p:last-child) {
    margin-bottom: 0;
  }

  :global(.annotation-body--html a) {
    color: var(--viewer-link, var(--viewer-accent-2, #2ac7ff));
  }

  :global(.annotation-body--html img) {
    max-width: 100%;
    height: auto;
    border-radius: 6px;
  }
</style>
