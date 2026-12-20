import type { Meta, StoryObj } from '@storybook/svelte-vite';
import ToolsPanel from '../../../../src/lib/viewer/ui/ToolsPanel.svelte';

const meta = {
  title: 'Panels/ToolsPanel',
  component: ToolsPanel,
  tags: ['autodocs'],
  parameters: {
    mango: { width: '320px', panelMode: true, mediaType: 'image' },
  },
} satisfies Meta<typeof ToolsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ImageCanvas: Story = {
  args: {
    redesigned: true,
    onclose: () => undefined,
  },
};

export const NonImageMediaDisabled: Story = {
  parameters: {
    mango: { width: '320px', panelMode: true, mediaType: 'audio' },
  },
  args: {
    redesigned: true,
    onclose: () => undefined,
  },
};
