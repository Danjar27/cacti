import { useEffect, useState } from 'react';
import { cn } from './cn';

type T = { id: number; text: string; kind: 'ok' | 'error' };
const KIND: Record<T['kind'], string> = { ok: 'border-l-added', error: 'border-l-danger text-danger' };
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
		<div className="fixed right-3.5 bottom-8.5 z-[60] flex max-w-115 flex-col gap-1.5">
			{items.map((t) => (
				<div
					key={t.id}
					className={cn(
						'select-text whitespace-pre-wrap rounded-md border border-l-3 border-control bg-panel px-3 py-2 shadow-[0_6px_24px_#0009]',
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
