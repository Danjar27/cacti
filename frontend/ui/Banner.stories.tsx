import { WarningIcon } from '@phosphor-icons/react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import Banner from './Banner';
import Button from './Button';

const meta = {
	title: 'UI/Banner',
	component: Banner,
	args: {
		icon: <WarningIcon aria-hidden="true" />,
		children: 'A rebase is in progress.',
		actions: <Button size="sm">Abort</Button>,
	},
	parameters: { docs: { story: { height: '100px' } } },
} satisfies Meta<typeof Banner>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
