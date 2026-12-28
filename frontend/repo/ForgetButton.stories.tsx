import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import ForgetButton from './ForgetButton';

const meta = {
	title: 'Repository/ForgetButton',
	parameters: { docs: { story: { height: '160px' } } },
	component: ForgetButton,
	args: { path: '/Users/sam/code/blog', onForgotten: fn() },
	render: (args) => (
		<div className="group relative w-64 rounded-lg bg-control py-2 pl-3">
			Hover this row
			<ForgetButton {...args} />
		</div>
	),
} satisfies Meta<typeof ForgetButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
