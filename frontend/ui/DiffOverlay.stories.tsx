import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { diff } from '../../config/storybook/backend';
import DiffOverlay from './DiffOverlay';

const meta = {
	title: 'UI/DiffOverlay',
	component: DiffOverlay,
	args: { hash: 'a1b2c3d', oldPath: null, title: diff.path, load: async () => diff, onClose: fn() },
} satisfies Meta<typeof DiffOverlay>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
