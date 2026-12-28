import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import OpenRepo from './OpenRepo';

const meta = {
	title: 'Repository/OpenRepo',
	component: OpenRepo,
	args: { onOpen: fn(), onPick: fn(), error: null },
} satisfies Meta<typeof OpenRepo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Failed: Story = { args: { error: 'Not a Git repository: /tmp' } };
