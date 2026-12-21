import {
	ArrowCounterClockwiseIcon,
	FilesIcon,
	GearIcon,
	InfoIcon,
	KeyboardIcon,
	PaletteIcon,
	XIcon,
} from '@phosphor-icons/react';
import { getVersion } from '@tauri-apps/api/app';
import { useEffect, useState } from 'react';
import { type Bindings, capture, comboOf, HOTKEYS, type HotkeyAction, prettyCombo } from '../hotkeys';
import { MODES, type Mode, THEMES, useTheme } from '../themes';
import Checkbox from '../ui/Checkbox';
import { cn } from '../ui/cn';
import { button, card, overlay } from '../ui/styles';
import { toast } from '../ui/Toast';
import { blameEnabled, setBlameEnabled } from './blame';
import FilesSettings from './FilesSettings';
import { restoreEnabled, setRestoreEnabled } from './startup';

type Props = {
	bindings: Bindings;
	onChange: (b: Bindings) => void;
	onClose: () => void;
	/** The open project, for per-project settings. */
	project: { root: string; name: string } | null;
	initial?: Section;
};

const SECTIONS = [
	{ id: 'general', label: 'General', Icon: GearIcon },
	{ id: 'files', label: 'Files', Icon: FilesIcon },
	{ id: 'appearance', label: 'Appearance', Icon: PaletteIcon },
	{ id: 'shortcuts', label: 'Shortcuts', Icon: KeyboardIcon },
	{ id: 'about', label: 'About', Icon: InfoIcon },
] as const;
export type Section = (typeof SECTIONS)[number]['id'];

const heading = 'px-1 pb-2 text-lg font-semibold text-fg-strong';
const row = 'flex items-center gap-3 px-4 py-3';

/** Settings modal: sections on the left, the selected one on the right. */
export default function SettingsDialog({ bindings, onChange, onClose, project, initial }: Props) {
	const [section, setSection] = useState<Section>(initial ?? 'general');
	const current = SECTIONS.find((s) => s.id === section);

	return (
		<div className={overlay} data-overlay>
			<button
				type="button"
				tabIndex={-1}
				aria-label="Close settings"
				className="absolute inset-0 cursor-default"
				onClick={onClose}
			/>
			<form
				className="relative flex h-140 max-h-[92vh] w-220 max-w-[94vw] overflow-hidden rounded-xl border border-border-strong bg-panel shadow-popover"
				aria-label="Settings"
				onSubmit={(e) => e.preventDefault()}
				onKeyDown={(e) => e.key === 'Escape' && onClose()}
			>
				<nav className="flex w-56 flex-none flex-col gap-0.5 border-r border-border p-2">
					{SECTIONS.map(({ id, label, Icon }) => (
						<button
							key={id}
							type="button"
							className={cn('flex h-8.5 items-center gap-2.5 rounded-lg px-3 text-left', {
								'bg-control text-fg-strong': section === id,
								'text-subtle hover:bg-row-hover hover:text-fg-strong': section !== id,
							})}
							onClick={() => setSection(id)}
						>
							<Icon size={16} aria-hidden="true" />
							{label}
						</button>
					))}
				</nav>
				<div className="flex min-w-0 flex-1 flex-col">
					<div className="flex h-12 flex-none items-center gap-2 border-b border-border px-5">
						<span className="text-muted">Settings</span>
						<span className="text-dim">/</span>
						<span className="font-medium text-fg-strong">{current?.label}</span>
						<div className="flex-1" />
						<button type="button" className={button.icon} onClick={onClose} aria-label="Close settings" autoFocus>
							<XIcon size={16} aria-hidden="true" />
						</button>
					</div>
					<div className="min-h-0 flex-1 overflow-auto p-5">
						{section === 'general' && <General />}
						{section === 'files' && <FilesSettings root={project?.root ?? null} name={project?.name ?? null} />}
						{section === 'appearance' && <Appearance />}
						{section === 'shortcuts' && <Shortcuts bindings={bindings} onChange={onChange} />}
						{section === 'about' && <About />}
					</div>
				</div>
			</form>
		</div>
	);
}

function Shortcuts({ bindings, onChange }: Pick<Props, 'bindings' | 'onChange'>) {
	const [recording, setRecording] = useState<HotkeyAction | null>(null);

	// A window listener, not a button handler: WebKit doesn't focus buttons on click.
	useEffect(() => {
		if (!recording) {
			return;
		}
		capture.active = true;
		const onKey = (e: KeyboardEvent) => {
			const combo = comboOf(e);
			if (!combo) {
				return;
			}
			e.preventDefault();
			e.stopPropagation();
			if (e.key === 'Escape') {
				setRecording(null);
			} else if (e.metaKey || e.ctrlKey || e.altKey) {
				const clash = HOTKEYS.find((h) => h.id !== recording && bindings[h.id] === combo);
				if (clash) {
					toast(`${prettyCombo(combo)} is already used by "${clash.label}"`, 'error');
				} else {
					onChange({ ...bindings, [recording]: combo });
					setRecording(null);
				}
			}
		};
		window.addEventListener('keydown', onKey, true);
		return () => {
			window.removeEventListener('keydown', onKey, true);
			capture.active = false;
		};
	}, [recording, bindings, onChange]);

	const groups = [...new Set(HOTKEYS.map((h) => h.group))];
	return (
		<div className="flex flex-col gap-6">
			{groups.map((group) => (
				<section key={group}>
					<h2 className={heading}>{group}</h2>
					<div className={cn(card, 'divide-y divide-border')}>
						{HOTKEYS.filter((h) => h.group === group).map((h) => (
							<div key={h.id} className={row}>
								<span className="flex-1">{h.label}</span>
								<button
									type="button"
									className={cn(button.small, 'min-w-24', { 'border-accent text-accent': recording === h.id })}
									onClick={() => setRecording(recording === h.id ? null : h.id)}
								>
									{recording === h.id ? 'Press keys…' : prettyCombo(bindings[h.id])}
								</button>
								<button
									type="button"
									className={button.icon}
									aria-label={`Reset ${h.label}`}
									title="Reset to default"
									disabled={bindings[h.id] === h.fallback}
									onClick={() => onChange({ ...bindings, [h.id]: h.fallback })}
								>
									<ArrowCounterClockwiseIcon size={15} aria-hidden="true" />
								</button>
							</div>
						))}
					</div>
				</section>
			))}
		</div>
	);
}

function General() {
	const [on, setOn] = useState(restoreEnabled);
	const [blame, setBlame] = useState(blameEnabled);
	return (
		<section>
			<h2 className={heading}>General</h2>
			<div className={cn(card, 'divide-y divide-border')}>
				<label className={cn(row, 'cursor-pointer')}>
					<span className="flex-1">Reopen projects on launch</span>
					<Checkbox
						checked={on}
						onChange={(e) => {
							setOn(e.target.checked);
							setRestoreEnabled(e.target.checked);
						}}
					/>
				</label>
				<label className={cn(row, 'cursor-pointer')}>
					<span className="flex-1">Show blame in files</span>
					<Checkbox
						checked={blame}
						onChange={(e) => {
							setBlame(e.target.checked);
							setBlameEnabled(e.target.checked);
						}}
					/>
				</label>
			</div>
		</section>
	);
}

function About() {
	const [version, setVersion] = useState('dev');
	useEffect(() => {
		getVersion().then(setVersion, () => undefined);
	}, []);
	return (
		<section>
			<h2 className={heading}>Cacti</h2>
			<div className={cn(card, 'divide-y divide-border')}>
				<div className={row}>
					<span className="flex-1">Version</span>
					<span className="text-muted">{version}</span>
				</div>
			</div>
		</section>
	);
}

const MODE_LABEL: Record<Mode, string> = { system: 'System', light: 'Light', dark: 'Dark' };
const choice = 'flex flex-col items-center gap-2 rounded-xl border p-3';

function Appearance() {
	const [{ theme, mode }, set] = useTheme();
	return (
		<div className="flex flex-col gap-6">
			<section>
				<h2 className={heading}>Color scheme</h2>
				<div className="grid grid-cols-3 gap-3">
					{MODES.map((m) => (
						<button
							key={m}
							type="button"
							className={cn(choice, {
								'border-accent bg-control text-fg-strong': mode === m,
								'border-border text-subtle hover:bg-row-hover': mode !== m,
							})}
							onClick={() => set({ theme, mode: m })}
						>
							{MODE_LABEL[m]}
						</button>
					))}
				</div>
			</section>
			<section>
				<h2 className={heading}>Theme</h2>
				<div className="grid grid-cols-3 gap-3">
					{THEMES.map((t) => (
						<button
							key={t.id}
							type="button"
							className={cn(choice, {
								'border-accent bg-control text-fg-strong': theme === t.id,
								'border-border text-subtle hover:bg-row-hover': theme !== t.id,
							})}
							onClick={() => set({ theme: t.id, mode })}
						>
							<span className="flex gap-2">
								{(['light', 'dark'] as const).map((m) => (
									<Swatch key={m} theme={t.id} mode={m} />
								))}
							</span>
							{t.name}
						</button>
					))}
				</div>
			</section>
		</div>
	);
}

/** A theme's own tokens, previewed by scoping its attributes to the swatch. */
function Swatch({ theme, mode }: { theme: string; mode: 'light' | 'dark' }) {
	return (
		<span
			data-theme={theme}
			data-mode={mode}
			className="flex size-10 items-center justify-center rounded-full border border-border-strong bg-editor"
			aria-hidden="true"
		>
			<span className="size-4 rounded-full bg-accent" />
		</span>
	);
}
