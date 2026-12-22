import type {
  MangoAVChaptersElement,
  MangoAVTranscriptElement,
} from '@mango-iiif/av';

const CHAPTERS_STYLE_ID = 'mango-viewer-chapters-styles';
const TRANSCRIPT_STYLE_ID = 'mango-viewer-transcript-styles';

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

const COMPACT_TRANSCRIPT_CSS = `
  .panel {
    gap: 8px;
    padding: 0;
  }
  .list {
    gap: 4px;
    max-height: none;
    overflow: visible;
    padding: 0;
  }
  .row {
    align-items: baseline;
    gap: 8px;
    grid-template-columns: auto minmax(0, 1fr);
    padding: 4px 0;
  }
  .row > time {
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    min-width: 3.1em;
  }
  .row > time:empty {
    display: none;
  }
  .row:has(> time:empty) {
    gap: 0;
    grid-template-columns: minmax(0, 1fr);
    padding: 4px 0;
  }
  .row .text {
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;

const injectStyle = (
  root: ShadowRoot | null,
  styleId: string,
  css: string,
): void => {
  if (!root || root.getElementById(styleId)) return;
  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = css;
  root.append(style);
};

const attachShadowStyles = (
  element: { shadowRoot: ShadowRoot | null },
  styleId: string,
  css: string,
): (() => void) => {
  injectStyle(element.shadowRoot, styleId, css);
  const root = element.shadowRoot;
  if (!root || typeof MutationObserver === 'undefined') {
    return () => undefined;
  }
  const observer = new MutationObserver(() => injectStyle(root, styleId, css));
  observer.observe(root, { childList: true });
  return () => observer.disconnect();
};

/**
 * Keeps compact, flush chapter spacing applied inside `<mango-av-chapters>`'s
 * shadow root across manifest/canvas re-renders.
 */
export const attachCompactChaptersStyles = (
  element: MangoAVChaptersElement,
): (() => void) =>
  attachShadowStyles(element, CHAPTERS_STYLE_ID, COMPACT_CHAPTERS_CSS);

/**
 * Removes redundant horizontal padding and collapses empty `<time>` columns
 * inside `<mango-av-transcript>` (for example plain-text transcripts such as
 * IIIF Cookbook recipe 0017 that have no cue timestamps).
 */
export const attachCompactTranscriptStyles = (
  element: MangoAVTranscriptElement,
): (() => void) =>
  attachShadowStyles(element, TRANSCRIPT_STYLE_ID, COMPACT_TRANSCRIPT_CSS);
