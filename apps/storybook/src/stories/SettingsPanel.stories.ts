import type { Meta, StoryObj } from '@storybook/svelte-vite';
import SettingsPanel from '../../../../src/lib/viewer/ui/SettingsPanel.svelte';

const meta = {
  title: 'Panels/SettingsPanel',
  component: SettingsPanel,
  tags: ['autodocs'],
  parameters: {
    mango: { width: '320px', panelMode: true },
  },
} satisfies Meta<typeof SettingsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    redesigned: true,
    onclose: () => undefined,
  },
};
