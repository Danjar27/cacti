import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { refs, repo, worktrees } from '../../config/storybook/backend';
import BranchTree from './BranchTree';

const meta = {
	title: 'Branches/BranchTree',
	component: BranchTree,
	args: {
		refs,
		worktrees,
		root: repo.root,
		selected: 'LocalBranchmain',
		marked: [],
		pins: ['LocalBranchmain'],
		isolated: null,
		onSelect: fn(),
	},
} satisfies Meta<typeof BranchTree>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
