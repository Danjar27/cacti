import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Avatar } from '../repo/ProjectMenu';
import Logo from './Logo';
import { Rail, RailItem } from './Rail';

const meta = {
	title: 'UI/Rail',
	component: Rail,
	args: { label: 'Projects', top: <Logo size={18} />, children: null },
	parameters: { docs: { story: { height: '260px' } } },
	render: function Demo(args) {
		const [on, setOn] = useState('cacti');
		return (
			<Rail {...args}>
				{['cacti', 'dotfiles', 'design-lab'].map((name) => (
					<RailItem key={name} name={name} current={on === name} onClick={() => setOn(name)} onClose={() => {}}>
						<Avatar path={name} />
					</RailItem>
				))}
			</Rail>
		);
	},
} satisfies Meta<typeof Rail>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
