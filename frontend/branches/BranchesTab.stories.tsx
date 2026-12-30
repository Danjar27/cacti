import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import BranchesTab from './BranchesTab';

const meta = {
	title: 'Branches/BranchesTab',
	component: BranchesTab,
	args: {
		version: 0,
		syncing: false,
		logBranch: null,
		reveal: null,
		onOpenWorktree: fn(),
		onSync: fn(),
		setLogBranch: fn(),
		onRevealed: fn(),
	},
} satisfies Meta<typeof BranchesTab>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
