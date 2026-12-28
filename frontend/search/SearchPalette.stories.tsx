import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { repo } from '../../config/storybook/backend';
import SearchPalette from './SearchPalette';

const meta = {
	title: 'Search/SearchPalette',
	component: SearchPalette,
	args: {
		root: repo.root,
		onClose: fn(),
		go: { file: fn(), settings: fn(), branch: fn(), commit: fn(), stashes: fn() },
	},
} satisfies Meta<typeof SearchPalette>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
