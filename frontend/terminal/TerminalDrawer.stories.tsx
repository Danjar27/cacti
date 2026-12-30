import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import TerminalDrawer from './TerminalDrawer';

const meta = {
	title: 'Panels/TerminalDrawer',
	component: TerminalDrawer,
	args: { tab: 'story', visible: true, height: 220, onClose: fn() },
} satisfies Meta<typeof TerminalDrawer>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
