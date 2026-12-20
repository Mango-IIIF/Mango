import type { Meta, StoryObj } from '@storybook/svelte-vite';
import CompareToolbar from '../../../../src/lib/features/workspace/CompareToolbar.svelte';

const meta = {
  title: 'Workspace/CompareToolbar',
  component: CompareToolbar,
  tags: ['autodocs'],
  argTypes: {
    activeLayout: {
      control: 'select',
      options: ['1x2', '2x1', '1x2-panel', '2x2', 'curtain'],
    },
    syncZoom: { control: 'boolean' },
    syncPages: { control: 'boolean' },
    splitReadout: { control: 'text' },
  },
} satisfies Meta<typeof CompareToolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SideBySideSynced: Story = {
  args: {
    activeLayout: '1x2',
    syncZoom: true,
    syncPages: false,
    splitReadout: '',
  },
};

export const DraggingSplitReadout: Story = {
  args: {
    activeLayout: '1x2',
    syncZoom: true,
    syncPages: true,
    splitReadout: '62% / 38%',
  },
};

export const CurtainMode: Story = {
  args: {
    activeLayout: 'curtain',
    syncPages: true,
  },
};
