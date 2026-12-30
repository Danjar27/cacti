import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import ConsoleDrawer from './ConsoleDrawer';

const meta = {
	title: 'Panels/ConsoleDrawer',
	component: ConsoleDrawer,
	args: { version: 0, height: 220, onClose: fn() },
} satisfies Meta<typeof ConsoleDrawer>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
