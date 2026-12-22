<script lang="ts">
  import { onMount } from 'svelte';
  import { readable } from 'svelte/store';
  import { getViewerContext } from '../context';
  import { t } from '../../core/i18n';

  import 'ol/ol.css';
  import OlMap from 'ol/Map.js';
  import View from 'ol/View.js';
  import TileLayer from 'ol/layer/Tile.js';
  import OSM from 'ol/source/OSM.js';
  import Feature from 'ol/Feature.js';
  import Point from 'ol/geom/Point.js';
  import { Vector as VectorLayer } from 'ol/layer.js';
  import { Vector as VectorSource } from 'ol/source.js';
  import { Circle as CircleStyle, Fill, Stroke, Style } from 'ol/style.js';
  import { fromLonLat } from 'ol/proj.js';
  import PanelCloseButton from './PanelCloseButton.svelte';
  import { sanitizeHtml } from '../util/sanitiseHtml';

  interface Props {
    redesigned?: boolean;
    embedded?: boolean;
    onclose?: () => void;
  }

  let {
    redesigned = false,
    embedded = false,
    onclose = undefined,
  }: Props = $props();

  const viewer = getViewerContext();
  const {
    manifestTitle,
    manifestDescription,
    manifestAttribution,
    manifestLicence,
    manifestMetadata,
    manifestProviders,
    manifestGeoLocation,
  } = viewer.derived;
  const manifestHomepages = viewer.derived.manifestHomepages ?? readable([]);
  const manifestSeeAlso = viewer.derived.manifestSeeAlso ?? readable([]);
  const manifestRenderings = viewer.derived.manifestRenderings ?? readable([]);
  const canvasMetadata = viewer.derived.canvasMetadata ?? readable(null);

  let mapElement: HTMLDivElement;
  let map: OlMap | undefined;

  const markerFeature = new Feature();
  markerFeature.setStyle(
    new Style({
      image: new CircleStyle({
        radius: 7,
        fill: new Fill({ color: '#2563eb' }),
        stroke: new Stroke({ color: '#ffffff', width: 2 }),
      }),
    }),
  );

  onMount(() => {
    const vectorLayer = new VectorLayer({
      source: new VectorSource({ features: [markerFeature] }),
    });

    map = new OlMap({
      target: mapElement,
      layers: [
        new TileLayer({ source: new OSM() }),
        vectorLayer,
      ],
      view: new View({
        center: fromLonLat([0, 0]),
        zoom: 2,
      }),
    });

    return () => {
      map?.setTarget(undefined);
      map = undefined;
    };
  });

  $effect(() => {
    const location = $manifestGeoLocation;

    if (!location) {
      markerFeature.setGeometry(undefined);
      return;
    }

    const markerCoords = fromLonLat([location.lng, location.lat]);
    markerFeature.setGeometry(new Point(markerCoords));
    map?.getView().setCenter(markerCoords);
    map?.getView().setZoom(12);

    requestAnimationFrame(() => map?.updateSize());
  });
</script>

<section
  class="panel panel--metadata"
  class:panel--embedded={embedded}
  aria-label={$t('viewer.panels.metadata.label')}
>
  {#if !embedded}
    <div class="panel__header">
      <div class="panel__title">{$t('viewer.panels.metadata.title')}</div>
      <PanelCloseButton
        lucide={redesigned}
        label={$t('viewer.panels.metadata.close')}
        {onclose}
      />
    </div>
  {/if}
  <div class="panel__body metadata" class:metadata--redesigned={redesigned}>
    <div class="metadata__map" hidden={!$manifestGeoLocation}>
      <div class="metadata__map-target" bind:this={mapElement}></div>
    </div>

    {#if $manifestTitle}
      {#if redesigned}
        <div class="metadata__block metadata__block--title">
          <div class="metadata__block-title">{$t('viewer.panels.metadata.resourceTitle')}</div>
          <div class="metadata__block-value">{$manifestTitle}</div>
        </div>
      {:else}
        <div class="metadata__label">{$manifestTitle}</div>
      {/if}
    {/if}
    {#if $manifestDescription}
      <div class="metadata__description">
        {@html sanitizeHtml($manifestDescription)}
      </div>
    {/if}
    {#if $manifestProviders.length > 0}
      <div class="metadata__block">
        <div class="metadata__block-title">
          {$t('viewer.panels.metadata.provider')}
        </div>

        {#each $manifestProviders as provider}
          <div class="metadata__provider">
            {#if provider.logo?.id}
              <img
                src={provider.logo.id}
                alt=""
                class="metadata__provider-logo"
              />
            {/if}

            <div class="metadata__provider-body">
              <div class="metadata__provider-name">{provider.label}</div>

              {#if provider.homepage?.id}
                <a
                  class="metadata__link"
                  href={provider.homepage.id}
                  target="_blank"
                  rel="noreferrer"
                >
                  {provider.homepage.label || provider.homepage.id}
                </a>
              {/if}

              {#if provider.seeAlso?.id}
                <a
                  class="metadata__link"
                  href={provider.seeAlso.id}
                  target="_blank"
                  rel="noreferrer"
                >
                  {provider.seeAlso.label || provider.seeAlso.id}
                </a>
              {/if}
            </div>
          </div>
        {/each}
      </div>
    {/if}
    {#if $manifestAttribution.value}
      <div class="metadata__block">
        <div class="metadata__block-title">
          {$manifestAttribution.label ||
            $t('viewer.panels.metadata.attribution')}
        </div>
        <div class="metadata__block-value">
          {@html sanitizeHtml($manifestAttribution.value)}
        </div>
      </div>
    {/if}
    {#if $manifestLicence}
      <div class="metadata__block">
        <div class="metadata__block-title">
          {$t('viewer.panels.metadata.license')}
        </div>
        <div class="metadata__block-value">
          <a
            class="metadata__link"
            href={$manifestLicence}
            target="_blank"
            rel="noreferrer"
          >
            {$manifestLicence}
          </a>
        </div>
      </div>
    {/if}
    {#if $manifestHomepages.length > 0}
      <div class="metadata__block">
        <div class="metadata__block-title">
          {$t('viewer.panels.metadata.homepage')}
        </div>
        <div class="metadata__links">
          {#each $manifestHomepages as page (page.id)}
            <a
              class="metadata__link"
              href={page.id}
              target="_blank"
              rel="noreferrer"
            >
              {page.label || page.id}
            </a>
          {/each}
        </div>
      </div>
    {/if}
    {#if $manifestRenderings.length > 0}
      <div class="metadata__block">
        <div class="metadata__block-title">
          {$t('viewer.panels.metadata.rendering')}
        </div>
        <div class="metadata__links">
          {#each $manifestRenderings as item (item.id)}
            <a
              class="metadata__link"
              href={item.id}
              target="_blank"
              rel="noreferrer"
            >
              {item.label || item.id}{#if item.format} ({item.format}){/if}
            </a>
          {/each}
        </div>
      </div>
    {/if}
    {#if $manifestSeeAlso.length > 0}
      <div class="metadata__block">
        <div class="metadata__block-title">
          {$t('viewer.panels.metadata.seeAlso')}
        </div>
        <div class="metadata__links">
          {#each $manifestSeeAlso as item (item.id)}
            <a
              class="metadata__link"
              href={item.id}
              target="_blank"
              rel="noreferrer"
            >
              {item.label || item.id}{#if item.format} ({item.format}){/if}
            </a>
          {/each}
        </div>
      </div>
    {/if}
    {#if $manifestMetadata.length > 0}
      <dl class="metadata__list">
        {#each $manifestMetadata as item}
          <dt class="metadata__term">{item.label}</dt>
          <dd class="metadata__value">
            {#if item.values && item.values.length > 1}
              {#each item.values as val}
                <div class="metadata__value-line">{@html sanitizeHtml(val)}</div>
              {/each}
            {:else}
              {@html sanitizeHtml(item.value)}
            {/if}
          </dd>
        {/each}
      </dl>
    {:else if !$manifestDescription && !$manifestAttribution.value && !$manifestLicence && $manifestProviders.length === 0 && !$manifestGeoLocation && $manifestHomepages.length === 0 && $manifestRenderings.length === 0 && $manifestSeeAlso.length === 0 && !$canvasMetadata}
      <div class="panel__empty">
        {$t('viewer.panels.metadata.empty')}
      </div>
    {/if}

    {#if $canvasMetadata}
      <div class="metadata__canvas-section">
        <div class="metadata__canvas-heading">
          {$t('viewer.panels.metadata.currentPage')}
          {#if $canvasMetadata.label}
            <span class="metadata__canvas-label">— {$canvasMetadata.label}</span>
          {/if}
        </div>
        {#if $canvasMetadata.summary}
          <div class="metadata__description">
            {@html sanitizeHtml($canvasMetadata.summary)}
          </div>
        {/if}
        {#if $canvasMetadata.attribution.value}
          <div class="metadata__block">
            <div class="metadata__block-title">
              {$canvasMetadata.attribution.label || $t('viewer.panels.metadata.attribution')}
            </div>
            <div class="metadata__block-value">
              {@html sanitizeHtml($canvasMetadata.attribution.value)}
            </div>
          </div>
        {/if}
        {#if $canvasMetadata.licence}
          <div class="metadata__block">
            <div class="metadata__block-title">{$t('viewer.panels.metadata.license')}</div>
            <div class="metadata__block-value">
              <a class="metadata__link" href={$canvasMetadata.licence} target="_blank" rel="noreferrer">
                {$canvasMetadata.licence}
              </a>
            </div>
          </div>
        {/if}
        {#if $canvasMetadata.homepages.length > 0}
          <div class="metadata__block">
            <div class="metadata__block-title">{$t('viewer.panels.metadata.homepage')}</div>
            <div class="metadata__links">
              {#each $canvasMetadata.homepages as page (page.id)}
                <a class="metadata__link" href={page.id} target="_blank" rel="noreferrer">
                  {page.label || page.id}
                </a>
              {/each}
            </div>
          </div>
        {/if}
        {#if $canvasMetadata.renderings.length > 0}
          <div class="metadata__block">
            <div class="metadata__block-title">{$t('viewer.panels.metadata.rendering')}</div>
            <div class="metadata__links">
              {#each $canvasMetadata.renderings as item (item.id)}
                <a class="metadata__link" href={item.id} target="_blank" rel="noreferrer">
                  {item.label || item.id}{#if item.format} ({item.format}){/if}
                </a>
              {/each}
            </div>
          </div>
        {/if}
        {#if $canvasMetadata.seeAlso.length > 0}
          <div class="metadata__block">
            <div class="metadata__block-title">{$t('viewer.panels.metadata.seeAlso')}</div>
            <div class="metadata__links">
              {#each $canvasMetadata.seeAlso as item (item.id)}
                <a class="metadata__link" href={item.id} target="_blank" rel="noreferrer">
                  {item.label || item.id}{#if item.format} ({item.format}){/if}
                </a>
              {/each}
            </div>
          </div>
        {/if}
        {#if $canvasMetadata.metadata.length > 0}
          <dl class="metadata__list">
            {#each $canvasMetadata.metadata as item}
              <dt class="metadata__term">{item.label}</dt>
              <dd class="metadata__value">
                {#if item.values && item.values.length > 1}
                  {#each item.values as val}
                    <div class="metadata__value-line">{@html sanitizeHtml(val)}</div>
                  {/each}
                {:else}
                  {@html sanitizeHtml(item.value)}
                {/if}
              </dd>
            {/each}
          </dl>
        {/if}
      </div>
    {/if}
  </div>
</section>

<style>
  .metadata {
    display: grid;
    gap: 10px;
  }

  .metadata__label {
    font-size: 14px;
    font-weight: 600;
    color: var(--viewer-text);
  }

  .metadata__map-target {
    width: 100%;
    height: 220px;
  }

  .metadata__description {
    font-size: 12px;
    color: var(--viewer-text);
    line-height: 1.5;
  }

  .metadata__block {
    display: grid;
    gap: 4px;
  }

  .metadata__block-title {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--viewer-muted);
  }

  .metadata__block-value {
    font-size: 12px;
    color: var(--viewer-text);
  }

  .metadata__links {
    display: grid;
    gap: 4px;
    font-size: 12px;
    color: var(--viewer-text);
  }

  .metadata__link {
    color: inherit;
    word-break: break-all;
  }

  .metadata__list {
    display: grid;
    grid-template-columns: 1fr;
    gap: 4px;
    margin: 0;
  }

  .metadata__term {
    font-size: 12px;
    color: var(--viewer-muted);
    margin: 6px 0 0;
  }

  .metadata__term:first-child {
    margin-top: 0;
  }

  .metadata__value {
    font-size: 12px;
    color: var(--viewer-text);
    margin: 0 0 8px;
  }

  .metadata__value:last-child {
    margin-bottom: 0;
  }

  .metadata__value-line + .metadata__value-line {
    margin-top: 4px;
  }

  .metadata__canvas-section {
    display: grid;
    gap: 8px;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 2px solid var(--viewer-panel-border);
  }

  .metadata__canvas-heading {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--viewer-accent-2, #2ac7ff);
  }

  .metadata__canvas-label {
    font-weight: 500;
    text-transform: none;
    letter-spacing: normal;
    color: var(--viewer-muted);
  }

  .metadata__provider-logo {
    display: block;
    width: auto;
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }

  .metadata__provider-body,
  .metadata__provider-name {
    line-height: 1.8em;
    font-weight: bold;
  }

  .metadata__provider-body a {
    display: block;
  }

  .metadata--redesigned {
    gap: 0;
  }

  .metadata--redesigned .metadata__description,
  .metadata--redesigned .metadata__block {
    padding-block: 11px;
    border-bottom: 1px solid var(--viewer-panel-border);
  }

  .metadata--redesigned .metadata__block {
    gap: 5px;
  }

  .metadata--redesigned .metadata__block-value,
  .metadata--redesigned .metadata__value {
    font-size: 12px;
    line-height: 1.5;
  }

  .metadata--redesigned .metadata__list {
    gap: 0;
  }

  .metadata--redesigned .metadata__term {
    padding-top: 11px;
    border-top: 1px solid var(--viewer-panel-border);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    margin: 0;
  }

  .metadata--redesigned .metadata__term:first-child {
    border-top: 0;
  }

  .metadata--redesigned .metadata__value {
    padding-block: 5px 11px;
    margin: 0;
  }
</style>
