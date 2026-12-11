import { useEffect, useState } from 'react';
import { cn } from './cn';

type T = { id: number; text: string; kind: 'ok' | 'error' };
const KIND: Record<T['kind'], string> = { ok: 'text-fg-strong', error: 'bg-danger-tint text-danger' };
let push: ((t: T) => void) | null = null;
let seq = 0;

export const toast = (text: string, kind: T['kind'] = 'ok') => push?.({ id: ++seq, text, kind });

export function ToastHost() {
	const [items, setItems] = useState<T[]>([]);
	useEffect(() => {
		push = (t) => {
			setItems((xs) => [...xs.slice(-3), t]);
			setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== t.id)), t.kind === 'error' ? 9000 : 3000);
		};
		return () => {
			push = null;
		};
	}, []);
	return (
		<div className="fixed right-3 bottom-14 z-60 flex max-w-115 flex-col gap-2">
			{items.map((t) => (
				<div
					key={t.id}
					className={cn(
						'select-text whitespace-pre-wrap rounded-xl border border-border-strong bg-control px-4 py-2.5 shadow-popover',
						KIND[t.kind],
					)}
					onClick={() => setItems((xs) => xs.filter((x) => x.id !== t.id))}
				>
					{t.text}
				</div>
			))}
		</div>
	);
}
