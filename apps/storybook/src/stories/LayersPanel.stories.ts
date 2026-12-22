import type { Meta, StoryObj } from '@storybook/svelte-vite';
import LayersPanel from '../../../../src/lib/viewer/ui/LayersPanel.svelte';

const meta = {
  title: 'Panels/LayersPanel',
  component: LayersPanel,
  tags: ['autodocs'],
  parameters: {
    mango: { width: '320px', panelMode: true },
  },
} satisfies Meta<typeof LayersPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MultispectralStack: Story = {
  args: {
    redesigned: true,
    onclose: () => undefined,
  },
};
