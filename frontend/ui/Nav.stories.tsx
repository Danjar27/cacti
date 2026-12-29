import { GitBranchIcon } from '@phosphor-icons/react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Nav, NavItem } from './Nav';

const meta = {
	title: 'UI/Nav',
	component: Nav,
	args: { label: 'Sections', children: null },
	parameters: { docs: { story: { height: '270px' } } },
	render: function Demo(args) {
		const [on, setOn] = useState('a');
		const item = (id: string, extra = {}) => (
			<NavItem current={on === id} onClick={() => setOn(id)} {...extra}>
				Item {id}
			</NavItem>
		);
		return (
			<div className="flex flex-col items-start gap-4">
				<Nav {...args}>
					{item('a', { icon: <GitBranchIcon aria-hidden="true" />, count: 3 })}
					{item('b')}
				</Nav>
				<Nav {...args} bare>
					{item('a', { onClose: () => {}, closeLabel: 'Close a' })}
					{item('b')}
				</Nav>
				<Nav {...args} bare tabs>
					{item('a')}
					{item('b')}
				</Nav>
				<Nav {...args} vertical className="w-48">
					{item('a')}
					{item('b')}
				</Nav>
			</div>
		);
	},
} satisfies Meta<typeof Nav>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
