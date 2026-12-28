import type { Meta, StoryObj } from '@storybook/react-vite';
import Button from './Button';
import Track from './Track';

const meta = {
	title: 'UI/Track',
	component: Track,
	args: {
		children: ['Branch', 'Tag', 'Author'].map((label) => <Button key={label}>{label}</Button>),
	},
	render: (args) => (
		<div className="flex">
			<Track {...args} />
		</div>
	),
} satisfies Meta<typeof Track>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
