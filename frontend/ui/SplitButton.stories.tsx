import { CaretDownIcon } from '@phosphor-icons/react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import Button from './Button';
import SplitButton from './SplitButton';

const meta = {
	title: 'UI/SplitButton',
	component: SplitButton,
	args: {
		action: (
			<Button variant="quiet" className="px-[12px]">
				Open
			</Button>
		),
		menu: (
			<Button variant="quiet" icon aria-label="Choose app" className="w-[28px]">
				<CaretDownIcon size={12} aria-hidden="true" />
			</Button>
		),
	},
	render: (args) => (
		<div className="flex">
			<SplitButton {...args} />
		</div>
	),
} satisfies Meta<typeof SplitButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
