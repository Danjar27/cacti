import { PlusIcon } from '@phosphor-icons/react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import Button from './Button';
import { SectionHeader } from './Section';

const meta = {
	title: 'UI/SectionHeader',
	component: SectionHeader,
	args: { children: 'Branches' },
	parameters: { docs: { story: { height: '140px' } } },
	render: function Demo(args) {
		const [open, setOpen] = useState(true);
		return (
			<div className="w-72">
				<SectionHeader {...args} count={4} />
				<SectionHeader
					{...args}
					open={open}
					onToggle={() => setOpen(!open)}
					actions={
						<Button variant="quiet" size="sm" icon aria-label="Add">
							<PlusIcon aria-hidden="true" />
						</Button>
					}
				/>
			</div>
		);
	},
} satisfies Meta<typeof SectionHeader>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
