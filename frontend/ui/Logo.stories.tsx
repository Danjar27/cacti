import type { Meta, StoryObj } from '@storybook/react-vite';
import Logo from './Logo';

const meta = {
	title: 'UI/Logo',
	parameters: { docs: { story: { height: '160px' } } },
	component: Logo,
	args: { size: 24 },
} satisfies Meta<typeof Logo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Large: Story = { args: { size: 96 } };
