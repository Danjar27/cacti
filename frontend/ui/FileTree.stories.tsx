import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { changes } from '../../config/storybook/backend';
import FileTree from './FileTree';

const meta = { title: 'UI/FileTree', component: FileTree, args: { files: changes, onSelect: fn() } } satisfies Meta<
	typeof FileTree
>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
