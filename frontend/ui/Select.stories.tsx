import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import Select from './Select';

const meta = {
	title: 'UI/Select',
	component: Select,
	args: {
		label: 'Branch',
		value: '',
		placeholder: 'Any branch',
		options: [
			{ value: '', label: 'All' },
			{ value: 'main', label: 'main' },
			{ value: 'dev', label: 'dev' },
		],
		onChange: () => {},
	},
	render: function Controlled(args) {
		const [value, setValue] = useState(args.value);
		return (
			<div className="flex">
				<Select {...args} value={value} onChange={setValue} />
			</div>
		);
	},
} satisfies Meta<typeof Select>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
