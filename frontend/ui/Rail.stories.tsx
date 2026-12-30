import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Avatar } from '../repo/ProjectMenu';
import Logo from './Logo';
import { Rail, RailGroup, RailItem } from './Rail';

const meta = {
	title: 'UI/Rail',
	component: Rail,
	args: { label: 'Projects', top: <Logo size={18} />, children: null },
	parameters: { docs: { story: { height: '260px' } } },
	render: function Demo(args) {
		const [on, setOn] = useState('cacti');
		const [names, setNames] = useState(['cacti', 'dotfiles', 'design-lab']);
		const move = (from: string, to: string) =>
			setNames((all) => {
				const next = all.filter((name) => name !== from);
				next.splice(all.indexOf(to), 0, from);
				return next;
			});
		return (
			<Rail {...args} onMove={move}>
				{names.map((name) => (
					<RailItem
						key={name}
						sortId={name}
						name={name}
						current={on === name}
						onClick={() => setOn(name)}
						onClose={() => {}}
					>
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

/** A project with a worktree open. */
export const Grouped: Story = {
	render: (args) => (
		<Rail {...args}>
			<RailGroup label="cacti and its worktrees">
				<RailItem name="cacti" current={false} onClick={() => {}} onClose={() => {}}>
					<Avatar path="cacti" />
				</RailItem>
				<RailItem name="test · worktree of cacti" current onClick={() => {}} onClose={() => {}}>
					<Avatar path="test" of="cacti" />
				</RailItem>
			</RailGroup>
		</Rail>
	),
};
