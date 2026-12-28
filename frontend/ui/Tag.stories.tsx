import type { Meta, StoryObj } from '@storybook/react-vite';
import Tag from './Tag';

const meta = {
	title: 'UI/Tag',
	component: Tag,
	args: { tone: 'branch', children: 'main' },
	parameters: { docs: { story: { height: '100px' } } },
	render: (args) => (
		<div className="flex gap-2">
			{(['branch', 'tag', 'added', 'error', 'caution', 'neutral'] as const).map((tone) => (
				<Tag key={tone} {...args} tone={tone}>
					{tone}
				</Tag>
			))}
		</div>
	),
} satisfies Meta<typeof Tag>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
