import { mount, unmount } from 'svelte';
import { writable } from 'svelte/store';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VIEWER_CONTEXT_KEY } from '../context';
import SearchPanel from './SearchPanel.svelte';

const mounted: Array<ReturnType<typeof mount>> = [];
const targets: HTMLElement[] = [];

afterEach(() => {
  mounted.splice(0).forEach((component) => unmount(component));
  targets.splice(0).forEach((target) => target.remove());
});

describe('SearchPanel', () => {
  it('displays both annotation label and body text without duplicating identical values', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    targets.push(target);

    const hits = [
      {
        id: 'anno-1',
        label: 'John Jones',
        text: 'Standing at the back on the right, in army uniform.',
      },
      {
        id: 'anno-2',
        label: 'Studio portrait',
        text: 'Studio portrait',
      },
      {
        id: 'anno-3',
        text: 'Body only hit',
      },
    ];

    const context = new Map<unknown, unknown>([
      [
        VIEWER_CONTEXT_KEY,
        {
          state: {
            searchQuery: writable('John'),
            selectedSearchResultId: writable(null),
          },
          derived: {
            searchHits: writable(hits),
          },
          controller: {
            setSearchQuery: vi.fn(),
            handleSearchResultClick: vi.fn(),
          },
        },
      ],
    ]);

    mounted.push(mount(SearchPanel, { target, context }));

    const buttons = Array.from(target.querySelectorAll('.search-list__button'));
    expect(buttons).toHaveLength(3);

    expect(buttons[0].querySelector('.search-list__label')?.textContent?.trim()).toBe('John Jones');
    expect(buttons[0].querySelector('.search-list__text')?.textContent?.trim()).toBe(
      'Standing at the back on the right, in army uniform.',
    );

    expect(buttons[1].querySelector('.search-list__label')?.textContent?.trim()).toBe('Studio portrait');
    expect(buttons[1].querySelector('.search-list__text')).toBeNull();

    expect(buttons[2].querySelector('.search-list__label')).toBeNull();
    expect(buttons[2].querySelector('.search-list__text')?.textContent?.trim()).toBe('Body only hit');
  });
});
