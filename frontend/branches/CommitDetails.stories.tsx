import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { details } from '../../config/storybook/backend';
import CommitDetails from './CommitDetails';

const meta = {
	title: 'Branches/CommitDetails',
	component: CommitDetails,
	args: { hash: details.hash, onOpenFile: fn(), onClose: fn() },
} satisfies Meta<typeof CommitDetails>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
