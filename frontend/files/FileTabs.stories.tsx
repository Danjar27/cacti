import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import FileTabs from './FileTabs';

const meta = {
	title: 'Files/FileTabs',
	parameters: { docs: { story: { height: '160px' } } },
	component: FileTabs,
	args: {
		tabs: [
			{ path: 'frontend/greet.ts', pinned: true },
			{ path: 'package.json', pinned: false },
		],
		active: 'frontend/greet.ts',
		onSelect: fn(),
		onPin: fn(),
		onClose: fn(),
	},
} satisfies Meta<typeof FileTabs>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
