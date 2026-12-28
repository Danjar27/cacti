import type { Meta, StoryObj } from '@storybook/react-vite';
import { diff, newText } from '../../config/storybook/backend';
import DiffView, { Reader } from './DiffView';

const meta = {
	title: 'UI/DiffView',
	component: DiffView,
	args: { diff, comparison: 'HEAD ↔ working tree' },
} satisfies Meta<typeof DiffView>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Diff: Story = {};
export const Binary: Story = { args: { diff: { ...diff, binary: true } } };
export const ReadOnlyFile: Story = {
	render: () => <Reader path="greet.ts" text={newText} find={['greet']} line={2} />,
};
