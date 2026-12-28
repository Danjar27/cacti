import type { Meta, StoryObj } from '@storybook/react-vite';
import { repo } from '../../config/storybook/backend';
import FilesSettings from './FilesSettings';

const meta = {
	title: 'Settings/FilesSettings',
	component: FilesSettings,
	args: { root: repo.root, name: repo.name },
} satisfies Meta<typeof FilesSettings>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
