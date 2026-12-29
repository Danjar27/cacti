import {
	ArrowCounterClockwiseIcon,
	CheckIcon,
	FilesIcon,
	GearIcon,
	InfoIcon,
	KeyboardIcon,
	MonitorIcon,
	MoonIcon,
	PaletteIcon,
	SunIcon,
	XIcon,
} from '@phosphor-icons/react';
import { getVersion } from '@tauri-apps/api/app';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type Bindings, capture, comboOf, HOTKEYS, type HotkeyAction, prettyCombo } from '../hotkeys';
import { MODES, type Mode, THEMES, useResolvedMode, useTheme } from '../themes';
import Button from '../ui/Button';
import { cn } from '../ui/cn';
import Modal from '../ui/Modal';
import { Nav, NavItem } from '../ui/Nav';
import { Card, PaneBar } from '../ui/Pane';
import Switch from '../ui/Switch';
import { Tile, TileGroup } from '../ui/Tile';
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

const heading = 'px-1 pb-2 text-heading text-on-neutral';
const subheading = 'px-1 pb-2 font-semibold text-on-neutral-variant';
const row = 'flex min-h-(--track-height) items-center gap-4 px-4 py-1';

/** Settings modal: every section in one scrolling column, with anchors to them on the left. */
export default function SettingsDialog({ bindings, onChange, onClose, project, initial }: Props) {
	const [section, setSection] = useState<Section>(initial ?? 'general');
	const scroller = useRef<HTMLDivElement>(null);
	const jump = (id: Section) => {
		const box = scroller.current;
		const target = box?.querySelector<HTMLElement>(`[data-section="${id}"]`);
		if (box && target) {
			box.scrollTop = target.offsetTop - box.offsetTop;
			setSection(id);
		}
	};
	// Opening at a section, as the search palette does.
	// biome-ignore lint/correctness/useExhaustiveDependencies: only on open.
	useEffect(() => jump(initial ?? 'general'), []);
	/** Marks the last section whose top has been scrolled to. */
	const spy = (e: React.UIEvent<HTMLDivElement>) => {
		const box = e.currentTarget;
		const passed = SECTIONS.filter(({ id }) => {
			const el = box.querySelector<HTMLElement>(`[data-section="${id}"]`);
			return el && el.offsetTop - box.offsetTop <= box.scrollTop + 32;
		});
		setSection(passed[passed.length - 1]?.id ?? 'general');
	};

	return (
		<Modal onClose={onClose} label="Settings" className="h-140 max-h-[92vh] w-220 max-w-[94vw]">
			<div className="flex min-h-0 flex-1">
				<Nav label="Settings sections" vertical className="w-56 flex-none p-2">
					{SECTIONS.map(({ id, label, Icon }) => (
						<NavItem
							key={id}
							current={section === id}
							icon={<Icon size={16} aria-hidden="true" />}
							onClick={() => jump(id)}
						>
							{label}
						</NavItem>
					))}
				</Nav>
				<div className="flex min-w-0 flex-1 flex-col">
					<PaneBar>
						<h2 className="min-w-0 flex-1 truncate px-2 text-title text-on-neutral">Settings</h2>
						<Button variant="quiet" icon onClick={onClose} aria-label="Close settings" autoFocus>
							<XIcon size={16} aria-hidden="true" />
						</Button>
					</PaneBar>
					<div ref={scroller} onScroll={spy} className="min-h-0 flex-1 overflow-auto p-4">
						<Anchored id="general">
							<General />
						</Anchored>
						<Anchored id="files">
							<FilesSettings root={project?.root ?? null} name={project?.name ?? null} />
						</Anchored>
						<Anchored id="appearance">
							<Appearance />
						</Anchored>
						<Anchored id="shortcuts">
							<Shortcuts bindings={bindings} onChange={onChange} />
						</Anchored>
						<Anchored id="about">
							<About />
						</Anchored>
					</div>
				</div>
			</div>
		</Modal>
	);
}

/** One section of the column. The last one fills it, so that its anchor can reach the top. */
function Anchored({ id, children }: { id: Section; children: ReactNode }) {
	return (
		<section data-section={id} className="pb-8 last:min-h-full">
			<h2 className={heading}>{SECTIONS.find((s) => s.id === id)?.label}</h2>
			{children}
		</section>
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
					<h3 className={subheading}>{group}</h3>
					<Card>
						{HOTKEYS.filter((h) => h.group === group).map((h) => (
							<div key={h.id} className={row}>
								<span className="flex-1">{h.label}</span>
								<Button
									small
									variant={recording === h.id ? 'primary' : 'secondary'}
									className="min-w-24"
									onClick={() => setRecording(recording === h.id ? null : h.id)}
								>
									{recording === h.id ? 'Press keys…' : prettyCombo(bindings[h.id])}
								</Button>
								<Button
									small
									variant="quiet"
									icon
									aria-label={`Reset ${h.label}`}
									title="Reset to default"
									disabled={bindings[h.id] === h.fallback}
									onClick={() => onChange({ ...bindings, [h.id]: h.fallback })}
								>
									<ArrowCounterClockwiseIcon size={15} aria-hidden="true" />
								</Button>
							</div>
						))}
					</Card>
				</section>
			))}
		</div>
	);
}

function General() {
	const [on, setOn] = useState(restoreEnabled);
	const [blame, setBlame] = useState(blameEnabled);
	return (
		<Card>
			<label htmlFor="setting-restore" className={cn(row, 'cursor-pointer')}>
				<span className="flex-1">Reopen projects on launch</span>
				<Switch
					id="setting-restore"
					checked={on}
					onChange={(e) => {
						setOn(e.target.checked);
						setRestoreEnabled(e.target.checked);
					}}
				/>
			</label>
			<label htmlFor="setting-blame" className={cn(row, 'cursor-pointer')}>
				<span className="flex-1">Show blame in files</span>
				<Switch
					id="setting-blame"
					checked={blame}
					onChange={(e) => {
						setBlame(e.target.checked);
						setBlameEnabled(e.target.checked);
					}}
				/>
			</label>
		</Card>
	);
}

function About() {
	const [version, setVersion] = useState('dev');
	useEffect(() => {
		getVersion().then(setVersion, () => undefined);
	}, []);
	return (
		<Card>
			<div className={row}>
				<span className="flex-1">Cacti version</span>
				<span className="text-on-neutral-variant">{version}</span>
			</div>
		</Card>
	);
}

const MODE_LABEL: Record<Mode, string> = { system: 'System', light: 'Light', dark: 'Dark' };
const MODE_ICON = { system: MonitorIcon, light: SunIcon, dark: MoonIcon };

function Appearance() {
	const [{ theme, mode }, set] = useTheme();
	const resolved = useResolvedMode();
	return (
		<div className="flex flex-col gap-6">
			<section>
				<h3 className={subheading}>Color scheme</h3>
				<TileGroup label="Color scheme" columns={3}>
					{MODES.map((m) => {
						const Icon = MODE_ICON[m];
						return (
							<Tile key={m} name="color-scheme" value={m} checked={mode === m} onChange={() => set({ theme, mode: m })}>
								<Icon size={16} aria-hidden="true" />
								{MODE_LABEL[m]}
							</Tile>
						);
					})}
				</TileGroup>
			</section>
			<section>
				<h3 className={subheading}>Theme</h3>
				<TileGroup label="Theme" columns={4}>
					{THEMES.map((t) => (
						<Tile
							key={t.id}
							name="theme"
							value={t.id}
							checked={theme === t.id}
							onChange={() => set({ theme: t.id, mode })}
						>
							<span className="flex w-full flex-col gap-2">
								<span className="flex items-center justify-between gap-2">
									<span className="min-w-0 truncate">{t.name}</span>
									<span className="flex size-4 flex-none items-center justify-center">
										{theme === t.id && <CheckIcon size={16} aria-hidden="true" />}
									</span>
								</span>
								<span data-theme={t.id} data-mode={resolved} className="block h-1.5 w-full rounded-full bg-outline">
									<span className="block h-full w-[55%] rounded-full bg-primary" />
								</span>
							</span>
						</Tile>
					))}
				</TileGroup>
			</section>
		</div>
	);
}
