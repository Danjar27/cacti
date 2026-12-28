import type { Meta, StoryObj } from '@storybook/react-vite';
import { rows } from '../../config/storybook/backend';
import GraphCell from './GraphCell';

const meta = {
	title: 'Branches/GraphCell',
	parameters: { docs: { story: { height: '160px' } } },
	component: GraphCell,
	args: { row: rows[0].graph, width: 40, head: true },
} satisfies Meta<typeof GraphCell>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Head: Story = {};
export const Merge: Story = { args: { row: rows[1].graph, prev: rows[0].graph, head: false } };
