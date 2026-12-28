import type { Meta, StoryObj } from '@storybook/react-vite';
import UpdateButton from './UpdateButton';

const meta = {
	title: 'Repository/UpdateButton',
	parameters: { docs: { story: { height: '160px' } } },
	component: UpdateButton,
} satisfies Meta<typeof UpdateButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
