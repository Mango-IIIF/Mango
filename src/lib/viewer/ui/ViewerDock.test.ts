import { mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ViewerDock from './ViewerDock.svelte';

const mounted: Array<ReturnType<typeof mount>> = [];
const targets: HTMLElement[] = [];

afterEach(() => {
  mounted.splice(0).forEach((component) => unmount(component));
  targets.splice(0).forEach((target) => target.remove());
});

const renderDock = (props: Record<string, unknown> = {}) => {
  const target = document.createElement('div');
  document.body.appendChild(target);
  targets.push(target);
  mounted.push(
    mount(ViewerDock, {
      target,
      props: { variant: 'sidebar', ...props },
    }),
  );
  return target;
};

describe('ViewerDock navigation availability', () => {
  it('does not render controls without an implemented action', () => {
    const target = renderDock();

    expect(target.textContent).toContain('IIIF manifests');
    expect(target.textContent).not.toContain('Download');
    expect(target.textContent).not.toContain('Share');
    expect(target.textContent).not.toContain('Cite');
  });

  it('renders the horizontal mobile navigation instead of the desktop sidebar', () => {
    const target = renderDock({ mobile: true, allowThumbnails: true });

    expect(target.querySelector('.viewer-mobile-nav')).toBeTruthy();
    expect(target.querySelector('.viewer-sidebar')).toBeNull();
    expect(target.querySelector('[aria-label="Gallery"]')).toBeTruthy();
  });

  it('labels the chapters control as Chapters rather than Collections', () => {
    const target = renderDock({ allowChapters: true, allowCollection: false });

    expect(target.textContent).toContain('Chapters');
    expect(target.textContent).not.toContain('Collections');
  });

  it('surfaces Compare control and active-state indicators', () => {
    const target = renderDock({
      allowTools: true,
      allowLayers: true,
      allowAnnotations: true,
      toolsModified: true,
      layersModified: true,
      annotationCount: 5,
    });

    expect(target.textContent).toContain('Compare');
    expect(target.querySelectorAll('.viewer-sidebar__dot')).toHaveLength(2);
    expect(target.querySelector('.viewer-sidebar__count')?.textContent).toBe('5');
  });
});
