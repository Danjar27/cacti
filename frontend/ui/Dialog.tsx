import { useEffect, useId, useRef, useState } from 'react';
import Button from './Button';
import Checkbox from './Checkbox';
import { cn } from './cn';
import { Field, TextArea } from './Field';
import Modal from './Modal';
import { dialogButtons, dialogTitle, small } from './styles';

export type DialogSpec = {
	title: string;
	message?: string;
	input?: { label?: string; value?: string; placeholder?: string; optional?: boolean; multiline?: boolean };
	checkbox?: { label: string; value: boolean };
	ok?: string;
	danger?: boolean;
};
export type DialogResult = { value: string; checked: boolean } | null;

type Pending = DialogSpec & { resolve: (r: DialogResult) => void };
let show: ((p: Pending) => void) | null = null;

/** Opens a modal; resolves to null on cancel. Inputs must be non-empty unless `optional`. */
export function ask(spec: DialogSpec): Promise<DialogResult> {
	return new Promise((resolve) => (show ? show({ ...spec, resolve }) : resolve(null)));
}

export const confirmDanger = (title: string, message: string, ok = 'Delete') =>
	ask({ title, message, ok, danger: true }).then((r) => r !== null);

/** Draws the modal that `ask()` and `confirmDanger()` open. Mounted once, at the root of the app. */
export function DialogHost() {
	const [p, setP] = useState<Pending | null>(null);
	const [value, setValue] = useState('');
	const [checked, setChecked] = useState(false);
	const input = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
	const inputId = useId();
	useEffect(() => {
		show = (next) => {
			setP(next);
			setValue(next.input?.value ?? '');
			setChecked(next.checkbox?.value ?? false);
		};
		return () => {
			show = null;
		};
	}, []);
	useEffect(() => {
		if (p?.input) {
			setTimeout(() => input.current?.select(), 0);
		}
	}, [p]);
	if (!p) {
		return null;
	}
	const close = (r: DialogResult) => {
		setP(null);
		p.resolve(r);
	};
	const canOk = !p.input || p.input.optional || value.trim().length > 0;
	const submit = () => canOk && close({ value: value.trim(), checked });
	return (
		<Modal label={p.title} onClose={() => close(null)} className="w-110">
			<form
				className="flex flex-col gap-4 p-2"
				onSubmit={(e) => {
					e.preventDefault();
					submit();
				}}
			>
				<div className={dialogTitle}>{p.title}</div>
				{p.message && <p className="text-on-neutral-variant">{p.message}</p>}
				{p.input && (
					<div className="flex flex-col gap-1">
						{p.input.label && (
							<label htmlFor={inputId} className={cn(small, 'text-on-neutral-variant')}>
								{p.input.label}
							</label>
						)}
						{p.input.multiline ? (
							<TextArea
								id={inputId}
								ref={input}
								className="min-w-100 resize-y"
								rows={6}
								value={value}
								placeholder={p.input.placeholder}
								onChange={(e) => setValue(e.target.value)}
								onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && (e.preventDefault(), submit())}
								autoFocus
							/>
						) : (
							<Field
								id={inputId}
								ref={input}
								value={value}
								placeholder={p.input.placeholder}
								onChange={(e) => setValue(e.target.value)}
								autoFocus
							/>
						)}
					</div>
				)}
				{p.checkbox && (
					<label className="flex items-center gap-2">
						<Checkbox checked={checked} onChange={(e) => setChecked(e.target.checked)} />
						{p.checkbox.label}
					</label>
				)}
				<div className={dialogButtons}>
					<Button onClick={() => close(null)}>Cancel</Button>
					<Button type="submit" variant={p.danger ? 'danger' : 'primary'} disabled={!canOk} autoFocus={!p.input}>
						{p.ok ?? 'OK'}
					</Button>
				</div>
			</form>
		</Modal>
	);
}
