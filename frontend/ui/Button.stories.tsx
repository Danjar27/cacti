import { PlusIcon } from '@phosphor-icons/react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import Button from './Button';

const meta = {
	title: 'UI/Button',
	component: Button,
	args: { children: 'Button' },
	parameters: { docs: { story: { height: '120px' } } },
	render: (args) => (
		<div className="flex flex-wrap items-center gap-2">
			<Button {...args} />
			<Button {...args} size="sm" />
			<Button {...args} disabled />
			<Button {...args} icon aria-label="Add">
				<PlusIcon aria-hidden="true" />
			</Button>
		</div>
	),
} satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Secondary: Story = {};
export const Primary: Story = { args: { variant: 'primary' } };
export const Danger: Story = { args: { variant: 'danger' } };
export const Quiet: Story = { args: { variant: 'quiet' } };
