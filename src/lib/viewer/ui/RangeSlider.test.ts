import { mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RangeSlider from './RangeSlider.svelte';

const mounted: Array<ReturnType<typeof mount>> = [];

afterEach(() => {
  mounted.splice(0).forEach((component) => unmount(component));
  document.body.replaceChildren();
});

describe('RangeSlider', () => {
  it('renders a bi-directional fill from centerOrigin and resets on double-click', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const oninput = vi.fn();

    mounted.push(
      mount(RangeSlider, {
        target,
        props: {
          ariaLabel: 'Brightness',
          min: 0,
          max: 200,
          value: 150,
          defaultValue: 100,
          centerOrigin: true,
          oninput,
        },
      }),
    );

    const tick = target.querySelector<HTMLElement>('.mango-slider__tick');
    const fill = target.querySelector<HTMLElement>('.mango-slider__fill');
    expect(tick?.style.left).toBe('50%');
    expect(fill?.style.left).toBe('50%');
    expect(fill?.style.width).toBe('25%');

    const input = target.querySelector<HTMLInputElement>('input[type="range"]');
    input?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(oninput).toHaveBeenCalledWith(100);
  });

  it('fills from the left edge for standard 0-100 sliders and emits input updates', () => {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const oninput = vi.fn();

    mounted.push(
      mount(RangeSlider, {
        target,
        props: {
          ariaLabel: 'Layer opacity',
          min: 0,
          max: 100,
          value: 40,
          oninput,
        },
      }),
    );

    expect(target.querySelector('.mango-slider__tick')).toBeNull();
    const fill = target.querySelector<HTMLElement>('.mango-slider__fill');
    expect(fill?.style.left).toBe('0%');
    expect(fill?.style.width).toBe('40%');

    const input = target.querySelector<HTMLInputElement>('input[type="range"]');
    expect(input).toBeTruthy();
    input!.value = '75';
    input!.dispatchEvent(new Event('input', { bubbles: true }));
    expect(oninput).toHaveBeenCalledWith(75);
  });
});
