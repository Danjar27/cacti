import type { Meta, StoryObj } from '@storybook/react-vite';
import StashesTab from './StashesTab';

const meta = { title: 'Stashes/StashesTab', component: StashesTab, args: { version: 0 } } satisfies Meta<
	typeof StashesTab
>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
