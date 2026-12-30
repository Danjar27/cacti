import { type EffectCallback, useEffect, useLayoutEffect, useRef } from 'react';

type Effect<T> = (key: T) => ReturnType<EffectCallback>;

/** Runs `effect` on mount and whenever `key` changes: for work triggered by a value the effect need not read. */
export function useOnChange<T>(key: T, effect: Effect<T>) {
	const latest = useRef(effect);
	latest.current = effect;
	useEffect(() => latest.current(key), [key]);
}

/** `useOnChange` before the browser paints. */
export function useOnChangeBeforePaint<T>(key: T, effect: Effect<T>) {
	const latest = useRef(effect);
	latest.current = effect;
	useLayoutEffect(() => latest.current(key), [key]);
}
