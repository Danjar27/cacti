import type { Meta, StoryObj } from '@storybook/react-vite';
import Button from './Button';
import { ToastHost, toast } from './Toast';

const meta = {
	title: 'UI/Toast',
	component: ToastHost,
	render: () => (
		<div className="flex gap-2">
			<Button onClick={() => toast('Committed')}>Success</Button>
			<Button variant="danger" onClick={() => toast('Push rejected', 'error')}>
				Error
			</Button>
			<Button
				onClick={() =>
					toast('Hid docs', 'ok', [
						{ label: 'Undo', onClick: () => {} },
						{ label: 'Manage in Settings', onClick: () => {} },
					])
				}
			>
				With actions
			</Button>
			<Button
				onClick={() => toast("error: failed to push some refs to 'origin'\nhint: pull before pushing again.", 'error')}
			>
				Long error
			</Button>
		</div>
	),
} satisfies Meta<typeof ToastHost>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
