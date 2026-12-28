import type { Meta, StoryObj } from '@storybook/react-vite';
import { changes } from '../../config/storybook/backend';
import WorkingDiff from './WorkingDiff';

const meta = {
	title: 'Changes/WorkingDiff',
	component: WorkingDiff,
	args: {
		sel: { file: changes[0], side: 'unstaged' },
		version: 0,
		status: { staged: [], unstaged: [changes[0]], untracked: [], conflicted: [] },
	},
} satisfies Meta<typeof WorkingDiff>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
