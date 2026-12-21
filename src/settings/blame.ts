const BLAME = 'cacti:blame';

/** Show who last changed each line in the Files tab. On unless switched off. */
export function blameEnabled() {
	try {
		return localStorage.getItem(BLAME) !== 'off';
	} catch {
		return true;
	}
}

export function setBlameEnabled(on: boolean) {
	localStorage.setItem(BLAME, on ? 'on' : 'off');
	window.dispatchEvent(new Event('cacti:blame'));
}
