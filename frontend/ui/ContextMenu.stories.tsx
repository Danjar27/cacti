import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { refs } from '../../config/storybook/backend';
import { bulkMenu } from '../branches/bulk';
import { syncItems } from '../branches/SyncActions';
import ContextMenu from './ContextMenu';

const meta = {
	title: 'UI/ContextMenu',
	component: ContextMenu,
	args: {
		onClose: fn(),
		menu: {
			x: 24,
			y: 24,
			items: [
				{ label: 'Show history…', onClick: fn() },
				'sep',
				{ label: 'Unavailable', onClick: fn(), disabled: true },
			],
		},
	},
} satisfies Meta<typeof ContextMenu>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const BranchSync: Story = { args: { menu: { x: 24, y: 24, items: syncItems(refs[0], false, fn()) } } };
export const SeveralBranches: Story = {
	args: { menu: { x: 24, y: 24, items: bulkMenu(refs.slice(0, 3), false, fn()) } },
};
