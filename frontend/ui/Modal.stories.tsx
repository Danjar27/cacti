import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import Button from './Button';
import Modal from './Modal';

const meta = {
	title: 'UI/Modal',
	component: Modal,
	args: { label: 'Example', onClose: () => {}, children: null },
	parameters: { docs: { story: { height: '260px' } } },
	render: function Demo(args) {
		const [open, setOpen] = useState(true);
		return (
			<>
				<Button onClick={() => setOpen(true)}>Open</Button>
				{open && (
					<Modal {...args} onClose={() => setOpen(false)} className="w-96">
						<div className="p-6">Press Escape or the scrim to close.</div>
					</Modal>
				)}
			</>
		);
	},
} satisfies Meta<typeof Modal>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
