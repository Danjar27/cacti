import type { Meta, StoryObj } from '@storybook/react-vite';
import CommitPanel from './CommitPanel';

const meta = {
	title: 'Changes/CommitPanel',
	component: CommitPanel,
	args: { selected: 2, branch: 'main', prepare: async () => true },
} satisfies Meta<typeof CommitPanel>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const NothingSelected: Story = { args: { selected: 0 } };
