import type { Meta, StoryObj } from '@storybook/react-vite';
import Button from './Button';
import { ask, confirmDanger, DialogHost } from './Dialog';

const meta = {
	title: 'UI/Dialog',
	component: DialogHost,
	render: () => (
		<div className="flex gap-2">
			<Button
				variant="primary"
				onClick={() =>
					ask({ title: 'New branch', input: { label: 'Name' }, checkbox: { label: 'Check out', value: true } })
				}
			>
				Prompt
			</Button>
			<Button variant="danger" onClick={() => confirmDanger('Delete branch', 'Delete fix/old-bug?')}>
				Confirm
			</Button>
		</div>
	),
} satisfies Meta<typeof DialogHost>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
