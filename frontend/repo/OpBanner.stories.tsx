import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import OpBanner from './OpBanner';

const meta = {
	title: 'Repository/OpBanner',
	parameters: { docs: { story: { height: '160px' } } },
	component: OpBanner,
	args: { op: 'Rebase', conflicts: 0, tab: 'branches', onShowConflicts: fn() },
} satisfies Meta<typeof OpBanner>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Ready: Story = {};
export const Conflicts: Story = { args: { op: 'Merge', conflicts: 2 } };
