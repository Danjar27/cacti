import type { Meta, StoryObj } from '@storybook/react-vite';
import ChangesTab from './ChangesTab';

const meta = { title: 'Changes/ChangesTab', component: ChangesTab, args: { version: 0 } } satisfies Meta<
	typeof ChangesTab
>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
