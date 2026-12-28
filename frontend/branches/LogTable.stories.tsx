import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { loadColumns } from './columns';
import LogTable from './LogTable';

const meta = {
	title: 'Branches/LogTable',
	component: LogTable,
	args: {
		version: '0',
		branch: null,
		selected: null,
		jumpTo: null,
		tip: null,
		context: null,
		filter: '',
		author: '',
		onSelect: fn(),
		onAuthors: fn(),
		columns: loadColumns(''),
		filters: { branches: 'Branches', author: 'Author' },
		label: (r) => r.name,
	},
} satisfies Meta<typeof LogTable>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
