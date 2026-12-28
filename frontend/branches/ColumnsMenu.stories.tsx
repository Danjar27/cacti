import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import ColumnsMenu from './ColumnsMenu';
import { loadColumns } from './columns';

const meta = {
	title: 'Branches/ColumnsMenu',
	component: ColumnsMenu,
	args: { shown: loadColumns(''), onToggle: () => {} },
	render: function Controlled(args) {
		const [shown, setShown] = useState(args.shown);
		return (
			<div className="flex">
				<ColumnsMenu shown={shown} onToggle={(key) => setShown((s) => ({ ...s, [key]: !s[key] }))} />
			</div>
		);
	},
} satisfies Meta<typeof ColumnsMenu>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
