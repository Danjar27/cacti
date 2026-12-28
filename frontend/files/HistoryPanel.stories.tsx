import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import HistoryPanel from './HistoryPanel';

const meta = {
	title: 'Files/HistoryPanel',
	component: HistoryPanel,
	args: { path: 'frontend/greet.ts', file: true, onClose: fn(), onOpenDiff: fn(), onShowCommit: fn() },
} satisfies Meta<typeof HistoryPanel>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
