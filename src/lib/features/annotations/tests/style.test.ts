import { describe, expect, it } from 'vitest';
import { projectToResolved, resolveAnnotationJson } from '../canonical';
import { parseAnnotationCss } from '../style';

const cookbook0045Css = `
.author1note {
  color: #f00;
  background-color: #fff;
  border-color: #f00;
}
.author1highlight {
  color: #f00;
  border-color: #f00;
}
.author2note {
  color: #1a1;
  background-color: #fff;
  border-color: #0f0;
  background-image: url(https://attacker.example/exfil.png);
}
`;

describe('annotation CSS styling (0045-css)', () => {
  it('parses allowlisted text/box CSS properties while rejecting unsafe values and selectors', () => {
    const parsed = parseAnnotationCss(cookbook0045Css);
    expect(parsed.rules.find((r) => r.className === 'author1note')?.declarations).toEqual({
      color: '#f00',
      'background-color': '#fff',
      'border-color': '#f00',
    });
    expect(parsed.rules.find((r) => r.className === 'author2note')?.declarations).toEqual({
      color: '#1a1',
      'background-color': '#fff',
      'border-color': '#0f0',
    });
    expect(parsed.rejected).toContain('property:background-image');
  });

  it('unwraps SpecificResource(TextualBody) HTML bodies and applies safe inline CssStylesheet styles', () => {
    const raw = {
      id: 'https://iiif.io/api/cookbook/recipe/0045-css/page/p2/anno-1',
      type: 'Annotation',
      motivation: 'commenting',
      stylesheet: {
        type: 'CssStylesheet',
        value: cookbook0045Css,
      },
      body: {
        id: 'https://iiif.io/api/cookbook/recipe/0045-css/body/sr1',
        type: 'SpecificResource',
        styleClass: 'author1note',
        source: {
          id: 'https://iiif.io/api/cookbook/recipe/0045-css/body/text1',
          type: 'TextualBody',
          language: 'en',
          format: 'text/html',
          value: '<p>Three of the four pursuits.</p>',
        },
      },
      target: {
        type: 'SpecificResource',
        source: 'https://iiif.io/api/cookbook/recipe/0045-css/canvas/p1',
        styleClass: 'author1highlight',
        selector: {
          type: 'FragmentSelector',
          value: 'xywh=700,1250,1850,1150',
        },
      },
    };

    const { annotation } = resolveAnnotationJson(raw);
    expect(annotation).not.toBeNull();
    expect(annotation?.text).toBe('Three of the four pursuits.');
    expect(annotation?.styleHints?.strokeColor).toBe('#f00');
    expect(annotation?.bodies?.[0]).toMatchObject({
      type: 'html',
      value: '<p>Three of the four pursuits.</p>',
      styleClass: 'author1note',
      style: 'color: #f00; background-color: #fff; border-color: #f00; border-style: solid; border-width: 1px',
    });
    expect(annotation?.bodies?.[0]?.href).toBeUndefined();
  });

  it('applies fetched external stylesheet text when provided via externalStylesheets map', () => {
    const raw = {
      id: 'https://iiif.io/api/cookbook/recipe/0045-css/page/p2/anno-2',
      type: 'Annotation',
      motivation: 'commenting',
      stylesheet: 'https://iiif.io/api/cookbook/recipe/0045-css/style.css',
      body: {
        id: 'https://iiif.io/api/cookbook/recipe/0045-css/body/sr2',
        type: 'SpecificResource',
        styleClass: 'author2note',
        source: {
          id: 'https://iiif.io/api/cookbook/recipe/0045-css/body/text2',
          type: 'TextualBody',
          language: 'en',
          format: 'text/html',
          value: '<p>Contrast with natural beauty.</p>',
        },
      },
      target: {
        type: 'SpecificResource',
        source: 'https://iiif.io/api/cookbook/recipe/0045-css/canvas/p1',
        styleClass: 'author1highlight',
        selector: {
          type: 'FragmentSelector',
          value: 'xywh=170,160,2200,1000',
        },
      },
    };

    const { annotation } = resolveAnnotationJson(raw);
    expect(annotation?.document).toBeDefined();
    expect(annotation?.bodies?.[0]?.style).toBeUndefined();

    const styled = projectToResolved(annotation!.document!, {
      externalStylesheets: {
        'https://iiif.io/api/cookbook/recipe/0045-css/style.css': cookbook0045Css,
      },
    });
    expect(styled?.styleHints?.strokeColor).toBe('#f00');
    expect(styled?.bodies?.[0]?.style).toContain('color: #1a1');
    expect(styled?.bodies?.[0]?.style).toContain('border-color: #0f0');
  });
});
