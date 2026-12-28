import type { Meta, StoryObj } from '@storybook/react-vite';
import { ask, confirmDanger, DialogHost } from './Dialog';
import { button } from './styles';

const meta = {
	title: 'UI/Dialog',
	component: DialogHost,
	render: () => (
		<div className="flex gap-2">
			<button
				type="button"
				className={button.primary}
				onClick={() =>
					ask({ title: 'New branch', input: { label: 'Name' }, checkbox: { label: 'Check out', value: true } })
				}
			>
				Prompt
			</button>
			<button
				type="button"
				className={button.danger}
				onClick={() => confirmDanger('Delete branch', 'Delete fix/old-bug?')}
			>
				Confirm
			</button>
		</div>
	),
} satisfies Meta<typeof DialogHost>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
