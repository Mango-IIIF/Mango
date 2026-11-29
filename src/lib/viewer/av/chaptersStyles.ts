import type { MangoAVChaptersElement } from '@mango-iiif/av';

const CHAPTERS_STYLE_ID = 'mango-viewer-chapters-styles';

const COMPACT_CHAPTERS_CSS = `
  .panel {
    gap: 4px;
    padding: 0;
  }
  .list {
    gap: 1px;
    max-height: none;
    overflow: visible;
  }
  .list .list {
    border-left: 1px solid var(--mango-av-border);
    margin-left: 10px;
    padding-left: 8px;
  }
  .list > li:has(> .row > time:empty) > .list {
    border-left: 0;
    margin-left: 0;
    padding-left: 0;
  }
  .row {
    align-items: baseline;
    border-radius: 4px;
    font-size: 13px;
    gap: 8px;
    grid-template-columns: auto minmax(0, 1fr);
    line-height: 1.35;
    padding: 5px 8px;
  }
  .row > time {
    color: var(--mango-av-muted);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    min-width: 3.1em;
  }
  .row > time:empty {
    display: none;
  }
  .row:has(> time:empty) {
    color: var(--mango-av-muted);
    font-size: 11px;
    font-weight: 700;
    gap: 0;
    grid-template-columns: minmax(0, 1fr);
    letter-spacing: 0.06em;
    padding: 2px 2px 6px;
    text-transform: uppercase;
  }
`;

const injectChaptersStyles = (element: MangoAVChaptersElement): void => {
  const root = element.shadowRoot;
  if (!root || root.getElementById(CHAPTERS_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = CHAPTERS_STYLE_ID;
  style.textContent = COMPACT_CHAPTERS_CSS;
  root.append(style);
};

/**
 * Keeps compact, flush chapter spacing applied inside `<mango-av-chapters>`'s
 * shadow root across manifest/canvas re-renders.
 */
export const attachCompactChaptersStyles = (
  element: MangoAVChaptersElement,
): (() => void) => {
  injectChaptersStyles(element);
  const root = element.shadowRoot;
  if (!root || typeof MutationObserver === 'undefined') {
    return () => undefined;
  }
  const observer = new MutationObserver(() => injectChaptersStyles(element));
  observer.observe(root, { childList: true });
  return () => observer.disconnect();
};
