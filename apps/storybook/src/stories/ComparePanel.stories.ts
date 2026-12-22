import type { Meta, StoryObj } from '@storybook/svelte-vite';
import ComparePanel from '../../../../src/lib/viewer/ui/ComparePanel.svelte';

const meta = {
  title: 'Workspace/ComparePanel',
  component: ComparePanel,
  tags: ['autodocs'],
  parameters: {
    mango: { width: '320px', panelMode: true },
  },
} satisfies Meta<typeof ComparePanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    onclose: () => undefined,
  },
};
