import { TrashIcon } from '@phosphor-icons/react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import Button from './Button';
import { MenuItem, MenuSeparator, Popover } from './Popover';

const meta = {
	title: 'UI/Popover',
	component: Popover,
	parameters: { docs: { story: { height: '260px' } } },
	render: () => (
		<>
			<Button popoverTarget="pop-demo">Open</Button>
			<Popover id="pop-demo" className="w-56">
				<MenuItem checked>Checked</MenuItem>
				<MenuItem trailing={<span className="text-caption text-on-neutral-variant">⌘K</span>}>With shortcut</MenuItem>
				<MenuSeparator />
				<MenuItem danger icon={<TrashIcon aria-hidden="true" />}>
					Delete
				</MenuItem>
			</Popover>
		</>
	),
} satisfies Meta<typeof Popover>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
