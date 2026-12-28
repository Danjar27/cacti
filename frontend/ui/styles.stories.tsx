import type { Meta, StoryObj } from '@storybook/react-vite';
import { button, card, count, field, keyHint, row, sectionHeader, sectionIcon } from './styles';

const meta = {
	title: 'Foundations/Styles',
	parameters: {
		docs: {
			description: { component: 'Class strings shared by several views, from `ui/styles.ts`.' },
			story: { height: '200px' },
		},
	},
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Buttons: Story = {
	render: () => (
		<div className="flex gap-2">
			{Object.entries(button).map(([name, className]) => (
				<button key={name} type="button" className={className}>
					{name === 'icon' ? '+' : name}
				</button>
			))}
		</div>
	),
};

export const Surfaces: Story = {
	render: () => (
		<div className={`${card} flex w-72 flex-col gap-2 p-3`}>
			<div className={sectionHeader}>
				Section <span className={count}>3</span>
				<button type="button" className={sectionIcon}>
					+
				</button>
			</div>
			<input className={field} placeholder="Field" />
			<div className={`${row} hover:bg-row-hover`}>Row</div>
			<div className={`${row} bg-selected text-fg-strong`}>Selected row</div>
			<div className="relative h-6">
				<span className={keyHint}>⌘K</span>
			</div>
		</div>
	),
};
