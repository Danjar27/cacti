import type { Meta, StoryObj } from '@storybook/react-vite';
import theme from '../theme.css?raw';

// Read from the stylesheet, so a new token shows up here without editing this file.
const TOKENS = [...(/@theme \{([\s\S]*?)\n\}/.exec(theme)?.[1] ?? '').matchAll(/^\t(--[\w-]+):\s*([^;]+);/gm)].map(
	([, name, value]) => ({ name, value }),
);
const tokens = (prefix: string) =>
	TOKENS.filter((t) => t.name.startsWith(prefix) && !t.name.slice(2).includes('--') && t.value !== 'initial');

/** The value in the theme on screen, which may override the stylesheet's fallback. */
const current = (name: string, fallback: string) =>
	getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

/** The only steps the app uses. */
const SPACING = [1, 2, 4, 6, 8, 12];

function Token({ name, value, children }: { name: string; value: string; children: React.ReactNode }) {
	return (
		<div className="flex items-center gap-4 border-outline-variant border-b py-2">
			<span className="w-56 flex-none font-mono text-code text-on-neutral">{name}</span>
			<span className="w-72 flex-none select-text truncate font-mono text-code text-on-neutral-variant" title={value}>
				{value}
			</span>
			{children}
		</div>
	);
}

const meta = { title: 'Documentation/Design tokens', tags: ['!autodocs'] } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Colors: Story = {
	render: () => (
		<div>
			{tokens('--color-').map((t) => (
				<Token key={t.name} name={t.name} value={current(t.name, t.value)}>
					<span className="h-8 w-24 rounded-md border border-outline" style={{ background: `var(${t.name})` }} />
				</Token>
			))}
		</div>
	),
};

export const Typography: Story = {
	render: () => (
		<div>
			{tokens('--font-').map((t) => (
				<Token key={t.name} name={t.name} value={t.value}>
					<span className="text-title" style={{ fontFamily: t.value }}>
						Cacti 0123456789
					</span>
				</Token>
			))}
			{tokens('--text-').map((t) => {
				const part = (key: string) => TOKENS.find((p) => p.name === `${t.name}--${key}`)?.value;
				const lineHeight = part('line-height');
				const head = ['--text-title', '--text-heading', '--text-display'].includes(t.name);
				return (
					<Token key={t.name} name={t.name} value={`${t.value} / ${lineHeight}`}>
						<span
							className="text-on-neutral"
							style={{
								fontSize: t.value,
								lineHeight,
								fontWeight: part('font-weight'),
								letterSpacing: part('letter-spacing'),
								fontFamily: head ? 'var(--font-head)' : undefined,
							}}
						>
							Branches and commits
						</span>
					</Token>
				);
			})}
		</div>
	),
};

export const Spacing: Story = {
	render: () => (
		<div>
			{SPACING.map((step) => (
				<Token key={step} name={`${step}`} value={`${step * 4}px`}>
					<span className="h-4 bg-primary" style={{ width: step * 4 }} />
				</Token>
			))}
		</div>
	),
};

export const Radii: Story = {
	render: () => (
		<div>
			{[...tokens('--radius-'), { name: 'rounded-full', value: '9999px' }].map((t) => (
				<Token key={t.name} name={t.name} value={t.value}>
					<span
						className="h-10 w-24 border border-outline bg-neutral-container-high"
						style={{ borderRadius: t.value }}
					/>
				</Token>
			))}
		</div>
	),
};

export const Shadows: Story = {
	render: () => (
		<div>
			{tokens('--shadow-').map((t) => (
				<Token key={t.name} name={t.name} value={current(t.name, t.value)}>
					<span
						className="m-6 h-16 w-40 rounded-lg bg-neutral-container-high"
						style={{ boxShadow: `var(${t.name}, ${t.value})` }}
					/>
				</Token>
			))}
		</div>
	),
};
