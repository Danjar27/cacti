import type { Meta, StoryObj } from '@storybook/react-vite';
import { button } from './styles';
import { ToastHost, toast } from './Toast';

const meta = {
	title: 'UI/Toast',
	component: ToastHost,
	render: () => (
		<div className="flex gap-2">
			<button type="button" className={button.base} onClick={() => toast('Committed')}>
				Success
			</button>
			<button type="button" className={button.danger} onClick={() => toast('Push rejected', 'error')}>
				Error
			</button>
			<button
				type="button"
				className={button.base}
				onClick={() =>
					toast('Hid docs', 'ok', [
						{ label: 'Undo', onClick: () => {} },
						{ label: 'Manage in Settings', onClick: () => {} },
					])
				}
			>
				With actions
			</button>
			<button
				type="button"
				className={button.base}
				onClick={() => toast("error: failed to push some refs to 'origin'\nhint: pull before pushing again.", 'error')}
			>
				Long error
			</button>
		</div>
	),
} satisfies Meta<typeof ToastHost>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
