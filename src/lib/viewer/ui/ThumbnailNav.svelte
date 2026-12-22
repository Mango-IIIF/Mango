<script lang="ts">
  import { formatTime } from '@mango-iiif/annotation/model';
  import { t } from '../../core/i18n';
  import type { ThumbnailNavItem } from '../iiif/structures';

  interface Props {
    items: ThumbnailNavItem[];
    label?: string;
    layout?: 'strip' | 'grid';
    selectedCanvasIndex?: number;
    mediaTime?: number;
    isAV?: boolean;
    onselect: (item: ThumbnailNavItem) => void;
  }

  let {
    items,
    label = '',
    layout = 'strip',
    selectedCanvasIndex = 0,
    mediaTime = 0,
    isAV = false,
    onselect,
  }: Props = $props();

  const isItemActive = (item: ThumbnailNavItem): boolean => {
    if (item.canvasIndex !== selectedCanvasIndex) return false;
    if (isAV && item.time) {
      const { start, end } = item.time;
      if (end !== undefined && end > start) {
        return mediaTime >= start && mediaTime < end;
      }
      return mediaTime >= start;
    }
    return !item.time;
  };
</script>

<nav
  class="thumb-nav thumb-nav--{layout}"
  aria-label={label || $t('viewer.panels.contents.tocLabel')}
>
  <ul class="thumb-nav__list">
    {#each items as item (item.id)}
      {@const active = isItemActive(item)}
      <li class="thumb-nav__item">
        <button
          type="button"
          class="thumb-nav__button"
          class:thumb-nav__button--active={active}
          aria-current={active ? 'true' : undefined}
          title={item.label || $t('viewer.panels.contents.fallback')}
          onclick={() => onselect(item)}
        >
          <span class="thumb-nav__frame">
            <img src={item.thumbnailUrl} alt="" loading="lazy" />
            {#if item.time}
              <span class="thumb-nav__time" aria-hidden="true">
                {formatTime(item.time.start)}
              </span>
            {/if}
          </span>
          <span class="thumb-nav__label">
            {item.label || $t('viewer.panels.contents.fallback')}
          </span>
        </button>
      </li>
    {/each}
  </ul>
</nav>

<style>
  .thumb-nav {
    min-width: 0;
  }

  .thumb-nav--strip {
    padding: 8px 12px;
    border-top: 1px solid var(--viewer-panel-border, rgba(255, 255, 255, 0.12));
    background: var(--viewer-panel, #121922);
  }

  .thumb-nav__list {
    list-style: none;
    margin: 0;
    padding: 0;
    min-width: 0;
  }

  .thumb-nav--strip .thumb-nav__list {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    scrollbar-width: thin;
    padding-bottom: 2px;
  }

  .thumb-nav--grid .thumb-nav__list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
    gap: 10px;
  }

  .thumb-nav__item {
    min-width: 0;
  }

  .thumb-nav--strip .thumb-nav__item {
    flex: 0 0 132px;
  }

  .thumb-nav__button {
    display: grid;
    gap: 5px;
    width: 100%;
    padding: 4px;
    border: 1px solid var(--viewer-panel-border, rgba(255, 255, 255, 0.12));
    border-radius: var(--viewer-control-radius, 6px);
    background: var(--viewer-well-bg, rgba(255, 255, 255, 0.04));
    color: var(--viewer-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: border-color 140ms ease, background-color 140ms ease;
  }

  .thumb-nav__button:hover {
    border-color: var(--viewer-panel-border-strong, var(--viewer-panel-border));
    background: var(--viewer-card-hover-bg, rgba(255, 255, 255, 0.08));
  }

  .thumb-nav__button--active {
    border-color: var(--viewer-accent-2, #2ac7ff);
    background: color-mix(in srgb, var(--viewer-accent-2, #2ac7ff) 14%, transparent);
  }

  .thumb-nav__frame {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: 4px;
    background: #000;
  }

  .thumb-nav__frame img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .thumb-nav__time {
    position: absolute;
    right: 4px;
    bottom: 4px;
    padding: 1px 5px;
    border-radius: 3px;
    background: rgba(0, 0, 0, 0.78);
    color: #fff;
    font-size: 10px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1.4;
  }

  .thumb-nav__label {
    font-size: 11px;
    line-height: 1.3;
    color: var(--viewer-text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 0 2px;
  }

  .thumb-nav__button--active .thumb-nav__label {
    color: var(--viewer-accent-2, #2ac7ff);
    font-weight: 600;
  }
</style>
