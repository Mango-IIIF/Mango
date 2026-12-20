import type { Meta, StoryObj } from '@storybook/svelte-vite';
import GalleryStrip from '../../../../src/lib/viewer/ui/GalleryStrip.svelte';
import { makeMockCanvases } from './mockThumbnails';

const largeBook = makeMockCanvases(120);
const shortBook = makeMockCanvases(4);

const meta = {
  title: 'Navigation/GalleryStrip',
  component: GalleryStrip,
  tags: ['autodocs'],
  argTypes: {
    layout: { control: 'inline-radio', options: ['strip', 'grid'] },
    selectedCanvasIndex: { control: { type: 'number', min: 0, max: 119 } },
  },
} satisfies Meta<typeof GalleryStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MultiPageWithScrubber: Story = {
  args: {
    canvases: largeBook.canvases,
    canvasThumbnails: largeBook.thumbnails,
    selectedCanvasIndex: 11,
    layout: 'strip',
    onviewall: () => undefined,
  },
};

export const ShortManifest: Story = {
  args: {
    canvases: shortBook.canvases,
    canvasThumbnails: shortBook.thumbnails,
    selectedCanvasIndex: 1,
    layout: 'strip',
    onviewall: () => undefined,
  },
};

export const SidebarGrid: Story = {
  parameters: {
    mango: { width: '320px', panelMode: true },
  },
  args: {
    canvases: largeBook.canvases.slice(0, 18),
    canvasThumbnails: largeBook.thumbnails.slice(0, 18),
    selectedCanvasIndex: 4,
    layout: 'grid',
    onviewall: () => undefined,
  },
};
