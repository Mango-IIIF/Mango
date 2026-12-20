import type { Meta, StoryObj } from '@storybook/svelte-vite';
import StageGalleryView from '../../../../src/lib/viewer/ui/StageGalleryView.svelte';
import { makeMockCanvases } from './mockThumbnails';

const mockBook = makeMockCanvases(24);

const meta = {
  title: 'Navigation/StageGalleryView',
  component: StageGalleryView,
  tags: ['autodocs'],
} satisfies Meta<typeof StageGalleryView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FullGalleryGrid: Story = {
  args: {
    canvases: mockBook.canvases,
    thumbnails: mockBook.thumbnails,
    selectedCanvasIndex: 5,
    onselect: () => undefined,
    onback: () => undefined,
  },
};
