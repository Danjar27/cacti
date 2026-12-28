import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card, Pane, PaneBar } from './Pane';

const meta = {
	title: 'UI/Pane',
	component: Pane,
	parameters: { docs: { story: { height: '260px' } } },
	render: () => (
		<div className="bg-neutral p-4">
			<Pane className="w-80">
				<PaneBar>Panel bar</PaneBar>
				<div className="p-2">
					<Card>
						<div className="p-4">First</div>
						<div className="p-4">Second</div>
					</Card>
				</div>
			</Pane>
		</div>
	),
} satisfies Meta<typeof Pane>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
