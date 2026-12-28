import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import FilesTab from './FilesTab';

const meta = {
	title: 'Files/FilesTab',
	component: FilesTab,
	args: { jump: null, onShowCommit: fn(), onJumped: fn() },
} satisfies Meta<typeof FilesTab>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
