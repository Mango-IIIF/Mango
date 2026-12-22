import type { Meta, StoryObj } from '@storybook/svelte-vite';
import RangeSlider from '../../../../src/lib/viewer/ui/RangeSlider.svelte';

const meta = {
  title: 'Primitives/RangeSlider',
  component: RangeSlider,
  tags: ['autodocs'],
  parameters: {
    mango: { width: '320px' },
  },
  argTypes: {
    min: { control: 'number' },
    max: { control: 'number' },
    step: { control: 'number' },
    value: { control: { type: 'range', min: 0, max: 200, step: 1 } },
    defaultValue: { control: 'number' },
    centerOrigin: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
} satisfies Meta<typeof RangeSlider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Standard: Story = {
  args: {
    ariaLabel: 'Layer opacity',
    min: 0,
    max: 100,
    value: 65,
    defaultValue: 100,
    centerOrigin: false,
  },
};

export const CenterOriginBoosted: Story = {
  args: {
    ariaLabel: 'Contrast',
    min: 0,
    max: 200,
    value: 145,
    defaultValue: 100,
    centerOrigin: true,
  },
};

export const CenterOriginReduced: Story = {
  args: {
    ariaLabel: 'Saturation',
    min: 0,
    max: 200,
    value: 55,
    defaultValue: 100,
    centerOrigin: true,
  },
};

export const Disabled: Story = {
  args: {
    ariaLabel: 'Disabled slider',
    min: 0,
    max: 100,
    value: 50,
    disabled: true,
  },
};
