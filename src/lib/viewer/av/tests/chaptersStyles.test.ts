import { describe, expect, it } from 'vitest';
import type { MangoAVTranscriptElement } from '@mango-iiif/av';
import { attachCompactTranscriptStyles } from '../chaptersStyles';

describe('attachCompactTranscriptStyles', () => {
  it('injects flush transcript styles that collapse empty time columns and re-injects on shadow DOM re-render', async () => {
    const host = document.createElement('div');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<section class="panel"><ol class="list"></ol></section>';

    const detach = attachCompactTranscriptStyles(host as unknown as MangoAVTranscriptElement);

    const style = root.getElementById('mango-viewer-transcript-styles');
    expect(style).not.toBeNull();
    expect(style?.textContent).toContain('.row > time:empty');
    expect(style?.textContent).toContain('grid-template-columns: minmax(0, 1fr)');
    expect(style?.textContent).toContain('padding: 4px 0');

    // Simulate @mango-iiif/av re-rendering via innerHTML replacement
    root.innerHTML = '<section class="panel"><ol class="list"><li><button class="row"><time></time><span class="text">Plain text</span></button></li></ol></section>';
    await Promise.resolve();

    expect(root.getElementById('mango-viewer-transcript-styles')).not.toBeNull();
    detach();
  });
});
