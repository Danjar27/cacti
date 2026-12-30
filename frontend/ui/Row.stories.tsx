import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { useMarks } from '../files/useMarks';
import ContextMenu, { type MenuState } from './ContextMenu';
import FileIcon from './FileIcon';
import { quiet, Row, RowList } from './Row';

const meta = {
	title: 'UI/Row',
	component: RowList,
	parameters: { docs: { story: { height: '260px' } } },
	render: () => (
		<RowList className="w-72 flex-none">
			<Row>
				Hovered row <span className={quiet}>2</span>
			</Row>
			<Row selected>
				Selected row <span className={`${quiet} ml-auto`}>3</span>
			</Row>
			<Row>Plain row</Row>
			<Row depth={1}>Nested row</Row>
			<Row tall>
				<span>Two lines</span>
				<span className={quiet}>second line</span>
			</Row>
		</RowList>
	),
} satisfies Meta<typeof RowList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const STATES = [
	{ label: 'Idle', note: 'nothing' },
	{ label: 'Hover', note: 'faint fill', className: 'bg-hover' },
	{ label: 'Pressed', note: 'stronger fill', className: 'bg-press' },
	{ label: 'Marked', note: 'neutral, joins like selected', marked: true },
	{ label: 'Selected', note: 'dimmed accent', selected: true },
	{ label: 'Keyboard focus', note: 'inner outline', className: 'outline-2 outline-primary -outline-offset-2' },
	{ label: 'Selected + hover', note: 'full accent', selected: true, className: 'bg-primary-container' },
	{ label: 'Menu open', note: 'stays lit under its menu', className: 'bg-hover' },
];

const RUNS = [
	{ title: 'One selected', picked: [1] },
	{ title: 'Two adjacent', picked: [1, 2] },
	{ title: 'A block', picked: [0, 1, 2, 3] },
	{ title: 'Two blocks', picked: [0, 1, 3, 4] },
];

const FILES = ['api.ts', 'App.tsx', 'main.tsx', 'theme.css', 'themes.ts', 'Workspace.tsx', 'hotkeys.ts'];

const TRANSITIONS = [
	['Idle → Hover → Idle', 'pointer enters and leaves'],
	['Hover → Pressed → Selected', 'click'],
	['Selected → Selected + hover → Selected', 'pointer enters and leaves'],
	['Selected → Selected + Selected', '⌘-click a neighbor: the two join'],
	['Selected → Block', '⇧-click: the range joins'],
	['Block → Two blocks', '⌘-click a row in the middle: it splits'],
	['Idle → Menu open → Idle', 'right-click, then Escape or click away'],
];

function Heading({ children }: { children: string }) {
	return <div className="px-4 pb-1 text-caption font-semibold text-on-neutral-variant">{children}</div>;
}

/** Click, ⌘-click, ⇧-click, right-click and Tab through the rows. */
function Playground() {
	const [sel, setSel] = useState<string | null>(FILES[1]);
	const [menu, setMenu] = useState<MenuState>(null);
	const { mark, isPicked } = useMarks(sel);
	return (
		<div className="w-64">
			<Heading>Try it: click, ⌘, ⇧, right-click</Heading>
			<RowList>
				{FILES.map((name) => (
					<Row
						key={name}
						data-path={name}
						selected={isPicked(name)}
						onClick={(e) => mark(name, e) || setSel(name)}
						onContextMenu={(e) => {
							e.preventDefault();
							setMenu({ x: e.clientX, y: e.clientY, items: [{ label: 'Show history…', onClick: () => {} }] });
						}}
					>
						<FileIcon path={name} />
						{name}
					</Row>
				))}
			</RowList>
			<ContextMenu menu={menu} onClose={() => setMenu(null)} />
		</div>
	);
}

/** Every state a row can be in, how selected neighbors join, and what moves a row between them. */
export const States: Story = {
	parameters: { docs: { story: { height: '640px' } } },
	render: () => (
		<div className="flex flex-col gap-6 text-on-neutral">
			<div className="flex flex-wrap items-start gap-6">
				<div className="w-80">
					<Heading>States</Heading>
					<RowList>
						{STATES.map((s) => (
							<Row key={s.label} selected={s.selected} marked={s.marked} className={s.className}>
								{s.label}
								<span className={`${quiet} ml-auto text-caption`}>{s.note}</span>
							</Row>
						))}
					</RowList>
				</div>
				<Playground />
			</div>
			<div className="flex flex-wrap items-start gap-2">
				{RUNS.map((run) => (
					<div key={run.title} className="w-44">
						<Heading>{run.title}</Heading>
						<RowList>
							{FILES.slice(0, 5).map((name, i) => (
								<Row key={name} selected={run.picked.includes(i)}>
									<FileIcon path={name} />
									{name}
								</Row>
							))}
						</RowList>
					</div>
				))}
			</div>
			<div className="px-4">
				<div className="pb-1 text-caption font-semibold text-on-neutral-variant">
					Transitions (instant: colors never animate)
				</div>
				{TRANSITIONS.map(([from, how]) => (
					<div key={from} className="flex gap-4 py-1">
						<span className="w-64 flex-none">{from}</span>
						<span className="text-on-neutral-variant">{how}</span>
					</div>
				))}
			</div>
		</div>
	),
};
