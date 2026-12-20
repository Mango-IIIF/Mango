<script lang="ts">
  import { Settings } from '@lucide/svelte';
  import type { WorkspaceLayoutPreset } from '../../core/types/workspace';
  import { VIEWER_THEME_IDS, type ViewerTheme } from '../../core/themes';
  import { supportedLocales, t } from '../../core/i18n';

  interface Props {
    activeLayout?: WorkspaceLayoutPreset;
    theme?: ViewerTheme;
    locale?: string;
    placement?: 'left' | 'right';
    onlayoutchange?: ((layout: WorkspaceLayoutPreset) => void) | undefined;
    onthemechange?: ((theme: ViewerTheme) => void) | undefined;
    onlocalechange?: ((locale: string) => void) | undefined;
  }

  let {
    activeLayout = '1x1',
    theme = 'dark',
    locale = 'en',
    placement = 'left',
    onlayoutchange = undefined,
    onthemechange = undefined,
    onlocalechange = undefined,
  }: Props = $props();

  let open = $state(false);

  const layouts: Array<{ value: WorkspaceLayoutPreset; labelKey: string }> = [
    { value: '1x1', labelKey: 'workspace.compare.single' },
    { value: '1x2', labelKey: 'workspace.compare.sideBySide' },
    { value: '2x1', labelKey: 'workspace.compare.stacked' },
    { value: '1x2-panel', labelKey: 'workspace.compare.oneByTwo' },
    { value: '2x2', labelKey: 'workspace.compare.grid' },
    { value: 'curtain', labelKey: 'workspace.compare.curtain' },
  ];
</script>

<div class="settings-wrap">
  <button
    class="settings-trigger"
    type="button"
    aria-label={$t('workspace.settings')}
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    <Settings size={18} aria-hidden="true" />
  </button>

  {#if open}
    <div
      class="settings-popover"
      class:settings-popover--right={placement === 'right'}
      role="dialog"
      aria-label={$t('workspace.settings')}
    >
      <section class="settings-section">
        <h3>{$t('workspace.layout')}</h3>
        <div class="layout-grid">
          {#each layouts as layout (layout.value)}
            <button
              type="button"
              class="layout-option"
              class:layout-option--active={layout.value === activeLayout}
              onclick={() => onlayoutchange?.(layout.value)}
            >
              {$t(layout.labelKey)}
            </button>
          {/each}
        </div>
      </section>

      <section class="settings-section">
        <h3>{$t('workspace.theme')}</h3>
        <div class="segment">
          {#each VIEWER_THEME_IDS as option (option)}
            <button
              type="button"
              class:segment__btn--active={theme === option}
              class="segment__btn"
              onclick={() => onthemechange?.(option)}
            >
              {$t(`workspace.theme${option[0].toUpperCase()}${option.slice(1)}`)}
            </button>
          {/each}
        </div>
      </section>

      <section class="settings-section">
        <h3>{$t('workspace.language')}</h3>
        <select
          name="workspace-language"
          aria-label={$t('workspace.language')}
          value={locale}
          onchange={(event) => onlocalechange?.((event.currentTarget as HTMLSelectElement).value)}
        >
          {#each supportedLocales as option (option)}
            <option value={option}>{option.toUpperCase()}</option>
          {/each}
        </select>
      </section>
    </div>
  {/if}
</div>

<style>
  .settings-wrap {
    position: relative;
  }

  .settings-trigger {
    display: inline-grid;
    place-items: center;
    border: 1px solid var(--viewer-panel-border);
    border-radius: var(--viewer-card-radius, 8px);
    background: var(--viewer-card-bg);
    color: var(--viewer-text);
    width: 40px;
    height: 40px;
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease;
  }

  .settings-trigger:hover {
    background: var(--viewer-card-hover-bg);
    border-color: var(--viewer-accent-2);
  }

  .settings-popover {
    position: absolute;
    left: 0;
    bottom: 48px;
    width: 264px;
    padding: 14px;
    border-radius: var(--viewer-card-radius, 8px);
    background: var(--viewer-panel);
    color: var(--viewer-text);
    border: 1px solid var(--viewer-panel-border-strong, var(--viewer-panel-border));
    box-shadow: 0 14px 30px rgba(0, 0, 0, 0.36);
    display: grid;
    gap: 12px;
    z-index: 25;
  }

  .settings-popover--right {
    left: 48px;
    bottom: 0;
  }

  .settings-section {
    display: grid;
    gap: 8px;
  }

  h3 {
    margin: 0;
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--viewer-muted);
  }

  .layout-grid,
  .segment {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }

  .layout-option,
  .segment__btn,
  select {
    border-radius: var(--viewer-control-radius, 6px);
    border: 1px solid var(--viewer-card-border, var(--viewer-panel-border));
    background: var(--viewer-card-bg);
    color: var(--viewer-text);
    font: inherit;
    padding: 7px 9px;
    font-size: 11.5px;
    font-weight: 600;
  }

  .layout-option,
  .segment__btn {
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease;
  }

  .layout-option:hover,
  .segment__btn:hover {
    background: var(--viewer-card-hover-bg);
  }

  .layout-option--active,
  .segment__btn--active {
    background: color-mix(in srgb, var(--viewer-accent-2, #5cc2eb) 15%, transparent);
    border-color: var(--viewer-accent-2, #5cc2eb);
  }
</style>
