import type { Meta, StoryObj } from '@storybook/react-vite';
import SearchField from './SearchField';

const meta = {
	title: 'UI/SearchField',
	parameters: { docs: { story: { height: '160px' } } },
	component: SearchField,
	args: { placeholder: 'Search...' },
} satisfies Meta<typeof SearchField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
