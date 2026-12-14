import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react';
import { useState } from 'react';
import { type Bindings, comboOf, HOTKEYS, type HotkeyAction, prettyCombo } from '../hotkeys';
import { cn } from '../ui/cn';
import { button, dialog, dialogButtons, dialogTitle, overlay, sectionHeader } from '../ui/styles';
import { toast } from '../ui/Toast';

type Props = { bindings: Bindings; onChange: (b: Bindings) => void; onClose: () => void };

/** Settings modal: keyboard shortcuts. Click a shortcut, then press the new keys. */
export default function SettingsDialog({ bindings, onChange, onClose }: Props) {
	const [recording, setRecording] = useState<HotkeyAction | null>(null);

	const assign = (id: HotkeyAction, combo: string) => {
		const clash = HOTKEYS.find((h) => h.id !== id && bindings[h.id] === combo);
		if (clash) {
			toast(`${prettyCombo(combo)} is already used by "${clash.label}"`, 'error');
			return;
		}
		onChange({ ...bindings, [id]: combo });
	};

	return (
		<div className={overlay} data-overlay>
			<form
				className={dialog}
				aria-label="Settings"
				onSubmit={(e) => e.preventDefault()}
				onKeyDown={(e) => e.key === 'Escape' && !recording && onClose()}
			>
				<div className={dialogTitle}>Settings</div>
				<div className={cn(sectionHeader, 'px-0 pt-1')}>Keyboard shortcuts</div>
				<div className="flex flex-col gap-1">
					{HOTKEYS.map((h) => (
						<div key={h.id} className="flex items-center gap-2">
							<span className="flex-1">{h.label}</span>
							<button
								type="button"
								data-capture
								className={cn(button.small, 'min-w-20', { 'border-accent text-accent': recording === h.id })}
								onClick={() => setRecording(h.id)}
								onBlur={() => setRecording(null)}
								onKeyDown={(e) => {
									if (recording !== h.id) {
										return;
									}
									e.preventDefault();
									e.stopPropagation();
									const combo = comboOf(e.nativeEvent);
									if (e.key === 'Escape') {
										setRecording(null);
									} else if (combo && (e.metaKey || e.ctrlKey || e.altKey)) {
										assign(h.id, combo);
										setRecording(null);
									}
								}}
							>
								{recording === h.id ? 'Press keys…' : prettyCombo(bindings[h.id])}
							</button>
							<button
								type="button"
								className={button.icon}
								aria-label={`Reset ${h.label}`}
								title="Reset to default"
								disabled={bindings[h.id] === h.fallback}
								onClick={() => assign(h.id, h.fallback)}
							>
								<ArrowCounterClockwiseIcon size={15} aria-hidden="true" />
							</button>
						</div>
					))}
				</div>
				<div className={dialogButtons}>
					<button type="button" className={button.primary} onClick={onClose} autoFocus>
						Done
					</button>
				</div>
			</form>
		</div>
	);
}
