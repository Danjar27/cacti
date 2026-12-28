import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Field, TextArea } from './Field';

const meta = {
	title: 'UI/Field',
	component: Field,
	args: { placeholder: 'Branch name' },
	parameters: { docs: { story: { height: '200px' } } },
	render: (args) => (
		<div className="flex w-72 flex-col gap-2">
			<Field {...args} />
			<Field {...args} icon={<MagnifyingGlassIcon aria-hidden="true" />} />
			<Field {...args} invalid defaultValue="not valid" />
			<TextArea rows={3} placeholder="Message" />
		</div>
	),
} satisfies Meta<typeof Field>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
