import type { Meta, StoryObj } from '@storybook/svelte-vite';
import StageToolbar from '../../../../src/lib/viewer/ui/StageToolbar.svelte';

const meta = {
  title: 'Navigation/StageToolbar',
  component: StageToolbar,
  tags: ['autodocs'],
  argTypes: {
    layoutMode: {
      control: 'inline-radio',
      options: ['single', 'two-page', 'continuous', 'gallery'],
    },
    rotation: { control: 'inline-radio', options: [0, 90, 180, 270] },
    zoomPercent: { control: { type: 'number', min: 10, max: 800, step: 10 } },
  },
} satisfies Meta<typeof StageToolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MultiPageImage: Story = {
  args: {
    mediaType: 'image',
    hasSource: true,
    canZoom: true,
    selectedCanvasIndex: 13,
    totalCanvases: 184,
    zoomPercent: 125,
    rotation: 0,
    layoutMode: 'single',
    onlayoutModeChange: () => undefined,
  },
};

export const NarrowEmbed: Story = {
  parameters: {
    mango: { width: '360px' },
  },
  args: {
    mediaType: 'image',
    hasSource: true,
    canZoom: true,
    selectedCanvasIndex: 2,
    totalCanvases: 48,
    zoomPercent: 100,
    rotation: 90,
    layoutMode: 'two-page',
    onlayoutModeChange: () => undefined,
  },
};

export const SingleCanvas: Story = {
  args: {
    mediaType: 'image',
    hasSource: true,
    canZoom: true,
    selectedCanvasIndex: 0,
    totalCanvases: 1,
    zoomPercent: 100,
    rotation: 0,
  },
};
