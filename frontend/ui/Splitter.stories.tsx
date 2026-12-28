import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import Splitter from './Splitter';

const meta = {
	title: 'UI/Splitter',
	component: Splitter,
	args: { onResize: () => {} },
	render: function Resizable() {
		const [width, setWidth] = useState(240);
		return (
			<div className="flex h-60">
				<div className="rounded-lg border border-outline-variant bg-neutral-container p-4" style={{ width }}>
					Drag the handle
				</div>
				<Splitter onResize={(dx) => setWidth((w) => w + dx)} />
			</div>
		);
	},
} satisfies Meta<typeof Splitter>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
