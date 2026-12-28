import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { repo } from '../../config/storybook/backend';
import { useBindings } from '../hotkeys';
import SettingsDialog from './SettingsDialog';

const meta = {
	title: 'Settings/SettingsDialog',
	component: SettingsDialog,
	args: { bindings: {} as never, onChange: fn(), onClose: fn(), project: repo },
	render: function WithBindings(args) {
		const [bindings, setBindings] = useBindings();
		return <SettingsDialog {...args} bindings={bindings} onChange={setBindings} />;
	},
} satisfies Meta<typeof SettingsDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

export const General: Story = { args: { initial: 'general' } };
export const Files: Story = { args: { initial: 'files' } };
export const Appearance: Story = { args: { initial: 'appearance' } };
export const Shortcuts: Story = { args: { initial: 'shortcuts' } };
export const About: Story = { args: { initial: 'about' } };
