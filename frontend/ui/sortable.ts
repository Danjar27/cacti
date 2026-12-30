import { flushSync } from 'react-dom';

const DURATION = 160;
/** Pointer travel before a press becomes a drag, so clicks still land. */
const THRESHOLD = 4;

type Box = { top: number; bottom: number };

/** @internal Where item `from` lands after moving by `dy`: it passes a neighbour once its leading edge crosses that one's middle. */
export function landing(boxes: Box[], from: number, dy: number) {
	const { top, bottom } = boxes[from];
	const middle = (b: Box) => (b.top + b.bottom) / 2;
	const down = boxes.slice(from + 1).filter((b) => bottom + dy > middle(b)).length;
	const up = boxes.slice(0, from).filter((b) => top + dy < middle(b)).length;
	return from + down - up;
}

const shift = (item: HTMLElement, y: number) => {
	item.style.transform = y ? `translateY(${y}px)` : '';
};

/** Puts every style back as it was, with no transition, so nothing animates. */
function reset(list: HTMLElement, items: HTMLElement[]) {
	for (const item of items) {
		item.style.transition = '';
		item.style.zIndex = '';
		shift(item, 0);
	}
	list.style.pointerEvents = '';
	document.body.style.userSelect = '';
}

/** The release must not also count as a click on whatever was dragged. */
function swallowClick() {
	const swallow = (e: Event) => e.stopPropagation();
	window.addEventListener('click', swallow, true);
	setTimeout(() => window.removeEventListener('click', swallow, true));
}

const siblings = (el: HTMLElement) => [
	...(el.parentElement?.querySelectorAll<HTMLElement>(':scope > [data-sort]') ?? []),
];

/** The innermost `[data-sort]` under the press that has a sibling to trade places with. */
function grabbed(target: Element) {
	let el = target.closest<HTMLElement>('[data-sort]');
	while (el && siblings(el).length < 2) {
		el = el.parentElement?.closest<HTMLElement>('[data-sort]') ?? null;
	}
	return el;
}

let settling = false;

/**
 * Vertical drag-to-reorder among sibling `[data-sort]` elements: the pressed one follows the pointer and the rest slide
 * aside. `onMove` gets the two `data-sort` ids on release. Styles are set directly, so no render runs per frame.
 */
export function startSort(press: React.PointerEvent<HTMLElement>, onMove: (from: string, to: string) => void) {
	const list = press.currentTarget;
	const el = press.button === 0 && !settling ? grabbed(press.target as Element) : null;
	if (!el) {
		return;
	}
	const items = siblings(el);
	const from = items.indexOf(el);
	const slide = matchMedia('(prefers-reduced-motion: reduce)').matches ? '' : `transform ${DURATION}ms ease-out`;
	let boxes: DOMRect[] | null = null;
	let to = from;

	const move = (e: PointerEvent) => {
		let dy = e.clientY - press.clientY;
		if (!boxes) {
			if (Math.abs(dy) < THRESHOLD) {
				return;
			}
			boxes = items.map((item) => item.getBoundingClientRect());
			for (const item of items) {
				item.style.transition = item === el ? '' : slide;
			}
			el.style.zIndex = '1';
			// No hovers or tooltips under the dragged item.
			list.style.pointerEvents = 'none';
			document.body.style.userSelect = 'none';
		}
		const own = boxes[from];
		dy = Math.max(boxes[0].top - own.top, Math.min(boxes[boxes.length - 1].bottom - own.bottom, dy));
		to = landing(boxes, from, dy);
		const step = own.height + boxes[1].top - boxes[0].bottom;
		items.forEach((item, i) => {
			if (i > from) {
				shift(item, i <= to ? -step : 0);
			} else if (i < from) {
				shift(item, i >= to ? step : 0);
			}
		});
		shift(el, dy);
	};

	const end = (commit: boolean) => {
		window.removeEventListener('pointermove', move);
		window.removeEventListener('pointerup', drop);
		window.removeEventListener('pointercancel', cancel);
		window.removeEventListener('keydown', onKey, true);
		if (!boxes) {
			return;
		}
		swallowClick();

		const landed = commit ? to : from;
		const edge = landed > from ? 'bottom' : 'top';
		el.style.transition = slide;
		shift(el, boxes[landed][edge] - boxes[from][edge]);
		// Cancelled: the others slide back.
		for (const item of commit ? [] : items.filter((item) => item !== el)) {
			shift(item, 0);
		}
		settling = true;
		setTimeout(
			() => {
				// Reorder and drop the offsets in one frame, so nothing jumps.
				if (landed !== from) {
					flushSync(() => onMove(el.dataset.sort ?? '', items[landed].dataset.sort ?? ''));
				}
				reset(list, items);
				settling = false;
			},
			slide ? DURATION : 0,
		);
	};
	const drop = () => end(true);
	const cancel = () => end(false);
	const onKey = (e: KeyboardEvent) => {
		if (e.key === 'Escape') {
			e.stopPropagation();
			cancel();
		}
	};
	window.addEventListener('pointermove', move);
	window.addEventListener('pointerup', drop);
	window.addEventListener('pointercancel', cancel);
	window.addEventListener('keydown', onKey, true);
}
