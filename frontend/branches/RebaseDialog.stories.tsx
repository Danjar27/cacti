import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { commits } from '../../config/storybook/backend';
import RebaseDialog from './RebaseDialog';

const meta = {
	title: 'Branches/RebaseDialog',
	component: RebaseDialog,
	args: { from: commits[3].hash, branch: 'main', onClose: fn() },
} satisfies Meta<typeof RebaseDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
