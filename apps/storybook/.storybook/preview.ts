import type { Preview } from '@storybook/svelte-vite';
import '../../../src/lib/core/themes.css';
import ViewerStoryDecorator from '../src/decorators/ViewerStoryDecorator.svelte';

const preview: Preview = {
  globalTypes: {
    theme: {
      name: 'Theme',
      description: 'Mango viewer colour theme',
      toolbar: {
        icon: 'paintbrush',
        items: [
          { value: 'dark', title: 'Dark' },
          { value: 'light', title: 'Light' },
          { value: 'sepia', title: 'Sepia' },
          { value: 'midnight', title: 'Midnight' },
        ],
        dynamicTitle: true,
      },
    },
    locale: {
      name: 'Locale',
      description: 'Mango interface language',
      toolbar: {
        icon: 'globe',
        items: [
          { value: 'en', title: 'English (en)' },
          { value: 'cy', title: 'Cymraeg (cy)' },
          { value: 'es', title: 'Español (es)' },
          { value: 'fr', title: 'Français (fr)' },
          { value: 'ja', title: '日本語 (ja)' },
        ],
        dynamicTitle: true,
      },
    },
    containerWidth: {
      name: 'Width',
      description: 'Simulated container width for container queries',
      toolbar: {
        icon: 'sidebar',
        items: [
          { value: 'auto', title: 'Full width' },
          { value: '320px', title: 'Sidebar / Narrow (320px)' },
          { value: '420px', title: 'Mobile embed (420px)' },
          { value: '720px', title: 'Tablet (720px)' },
          { value: '1040px', title: 'Desktop (1040px)' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'dark',
    locale: 'en',
    containerWidth: 'auto',
  },
  decorators: [
    (_story, context) => ({
      Component: ViewerStoryDecorator,
      props: {
        theme: (context.globals.theme as 'dark' | 'light' | 'sepia' | 'midnight') ?? 'dark',
        locale: (context.globals.locale as string) ?? 'en',
        width:
          context.globals.containerWidth && context.globals.containerWidth !== 'auto'
            ? (context.globals.containerWidth as string)
            : ((context.parameters.mango?.width as string | undefined) ?? 'auto'),
        panelMode: Boolean(context.parameters.mango?.panelMode),
        mediaType: context.parameters.mango?.mediaType ?? 'image',
        layers: context.parameters.mango?.layers,
      },
    }),
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    layout: 'padded',
  },
};

export default preview;
