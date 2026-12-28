import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Tile, TileGroup } from './Tile';

const meta = {
	title: 'UI/Tile',
	component: TileGroup,
	args: { label: 'Mode', columns: 3, children: null },
	parameters: { docs: { story: { height: '120px' } } },
	render: function Demo(args) {
		const [on, setOn] = useState('system');
		return (
			<TileGroup {...args}>
				{['system', 'light', 'dark'].map((v) => (
					<Tile key={v} name="mode" value={v} checked={on === v} onChange={() => setOn(v)}>
						{v}
					</Tile>
				))}
			</TileGroup>
		);
	},
} satisfies Meta<typeof TileGroup>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
