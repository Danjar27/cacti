import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { repo } from '../../config/storybook/backend';
import StatusBar from './StatusBar';

const meta = {
	title: 'Repository/StatusBar',
	parameters: { docs: { story: { height: '160px' } } },
	component: StatusBar,
	args: { root: repo.root, branch: 'main', detached: false, changes: 3, panel: null, onToggle: fn(), hints: null },
} satisfies Meta<typeof StatusBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
