<script lang="ts">
  interface Props {
    id?: string | undefined;
    name?: string | undefined;
    ariaLabel?: string | undefined;
    min?: number;
    max?: number;
    step?: number;
    value: number;
    defaultValue?: number | undefined;
    /** When true, fills bi-directionally from `defaultValue` (or midpoint) with a neutral center tick. */
    centerOrigin?: boolean;
    disabled?: boolean;
    oninput?: ((value: number) => void) | undefined;
    onchange?: ((value: number) => void) | undefined;
    onreset?: (() => void) | undefined;
  }

  let {
    id = undefined,
    name = undefined,
    ariaLabel = undefined,
    min = 0,
    max = 100,
    step = 1,
    value,
    defaultValue = undefined,
    centerOrigin = false,
    disabled = false,
    oninput = undefined,
    onchange = undefined,
    onreset = undefined,
  }: Props = $props();

  const span = $derived(Math.max(max - min, 1e-6));
  const clampedValue = $derived(Math.min(max, Math.max(min, value)));
  const valuePercent = $derived(((clampedValue - min) / span) * 100);
  const anchorValue = $derived(
    defaultValue !== undefined ? Math.min(max, Math.max(min, defaultValue)) : (min + max) / 2,
  );
  const anchorPercent = $derived(((anchorValue - min) / span) * 100);
  const fillLeft = $derived(centerOrigin ? Math.min(anchorPercent, valuePercent) : 0);
  const fillWidth = $derived(centerOrigin ? Math.abs(valuePercent - anchorPercent) : valuePercent);

  const handleInput = (event: Event) => {
    const next = Number((event.currentTarget as HTMLInputElement).value);
    if (Number.isFinite(next)) oninput?.(next);
  };

  const handleChange = (event: Event) => {
    const next = Number((event.currentTarget as HTMLInputElement).value);
    if (Number.isFinite(next)) onchange?.(next);
  };

  const handleDoubleClick = () => {
    if (disabled) return;
    if (onreset) {
      onreset();
      return;
    }
    if (defaultValue !== undefined) {
      oninput?.(defaultValue);
      onchange?.(defaultValue);
    }
  };
</script>

<div
  class="mango-slider"
  class:mango-slider--disabled={disabled}
>
  <div class="mango-slider__track" aria-hidden="true">
    {#if centerOrigin}
      <span class="mango-slider__tick" style:left={`${anchorPercent}%`}></span>
    {/if}
    <span
      class="mango-slider__fill"
      style:left={`${fillLeft}%`}
      style:width={`${fillWidth}%`}
    ></span>
  </div>
  <input
    {id}
    {name}
    class="mango-slider__input"
    type="range"
    {min}
    {max}
    {step}
    value={clampedValue}
    {disabled}
    aria-label={ariaLabel}
    oninput={handleInput}
    onchange={handleChange}
    ondblclick={handleDoubleClick}
  />
</div>

<style>
  .mango-slider {
    position: relative;
    display: flex;
    align-items: center;
    width: 100%;
    height: 24px;
    user-select: none;
  }

  .mango-slider--disabled {
    opacity: 0.48;
  }

  .mango-slider__track {
    position: relative;
    width: 100%;
    height: 4px;
    border-radius: 999px;
    background: var(--viewer-slider-track, rgba(255, 255, 255, 0.16));
    pointer-events: none;
  }

  .mango-slider__tick {
    position: absolute;
    top: -3px;
    width: 2px;
    height: 10px;
    transform: translateX(-50%);
    border-radius: 1px;
    background: var(--viewer-slider-tick, rgba(255, 255, 255, 0.34));
    pointer-events: none;
  }

  .mango-slider__fill {
    position: absolute;
    top: 0;
    bottom: 0;
    border-radius: 999px;
    background: var(--viewer-slider-fill, var(--viewer-accent-2, #5cc2eb));
    pointer-events: none;
  }

  .mango-slider__input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    appearance: none;
    -webkit-appearance: none;
    background: transparent;
    cursor: pointer;
    z-index: 2;
  }

  .mango-slider__input:disabled {
    cursor: not-allowed;
  }

  .mango-slider__input::-webkit-slider-runnable-track {
    height: 4px;
    background: transparent;
    border: 0;
  }

  .mango-slider__input::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 14px;
    height: 14px;
    margin-top: -5px;
    border-radius: 999px;
    background: var(--viewer-slider-thumb-bg, var(--viewer-surface, #151921));
    border: 2px solid var(--viewer-slider-thumb-border, var(--viewer-accent-2, #5cc2eb));
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.32);
    transition: transform 120ms ease, box-shadow 120ms ease;
  }

  .mango-slider__input:hover:not(:disabled)::-webkit-slider-thumb {
    transform: scale(1.14);
  }

  .mango-slider__input:focus-visible {
    outline: none;
  }

  .mango-slider__input:focus-visible::-webkit-slider-thumb {
    box-shadow:
      0 0 0 3px color-mix(in srgb, var(--viewer-focus-ring, #5cc2eb) 32%, transparent),
      0 1px 4px rgba(0, 0, 0, 0.32);
  }

  .mango-slider__input::-moz-range-track {
    height: 4px;
    background: transparent;
    border: 0;
  }

  .mango-slider__input::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border-radius: 999px;
    background: var(--viewer-slider-thumb-bg, var(--viewer-surface, #151921));
    border: 2px solid var(--viewer-slider-thumb-border, var(--viewer-accent-2, #5cc2eb));
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.32);
    transition: transform 120ms ease, box-shadow 120ms ease;
  }

  .mango-slider__input:hover:not(:disabled)::-moz-range-thumb {
    transform: scale(1.14);
  }

  .mango-slider__input:focus-visible::-moz-range-thumb {
    box-shadow:
      0 0 0 3px color-mix(in srgb, var(--viewer-focus-ring, #5cc2eb) 32%, transparent),
      0 1px 4px rgba(0, 0, 0, 0.32);
  }

  @media (prefers-reduced-motion: reduce) {
    .mango-slider__input::-webkit-slider-thumb,
    .mango-slider__input::-moz-range-thumb {
      transition: none;
    }
  }
</style>
