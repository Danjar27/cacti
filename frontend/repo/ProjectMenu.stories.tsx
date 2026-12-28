import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { repo } from '../../config/storybook/backend';
import ProjectMenu, { Avatar } from './ProjectMenu';

const meta = {
	title: 'Repository/ProjectMenu',
	component: ProjectMenu,
	args: { root: repo.root, onOpen: fn(), onPick: fn(), onSettings: fn() },
} satisfies Meta<typeof ProjectMenu>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Menu: Story = {};
export const Avatars: Story = { render: () => <Avatar path={repo.root} /> };
