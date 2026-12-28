import { DocsContainer, type DocsContainerProps } from '@storybook/addon-docs/blocks';
import type { Preview } from '@storybook/react-vite';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { useEffect } from 'react';
import { themes } from 'storybook/theming';
import { Checkout } from '../../frontend/selection/Selection';
import './preview.css';
import { THEMES } from '../../frontend/themes';
import { DialogHost } from '../../frontend/ui/Dialog';
import { ToastHost } from '../../frontend/ui/Toast';
import { handle, repo } from './backend';

const paint = ({ theme, mode }: Record<string, string | undefined>) =>
	Object.assign(document.documentElement.dataset, { theme, mode });

// A Docs page embeds each story in a frame that receives no globals, so the frame follows the page around it.
const page =
	window.parent !== window && window.parent.location.pathname.endsWith('/iframe.html')
		? window.parent.document.documentElement
		: null;
if (page) {
	new MutationObserver(() => paint(page.dataset)).observe(page, { attributeFilter: ['data-theme', 'data-mode'] });
}

/** A Docs page runs no story of its own, so it applies the toolbar's theme itself. */
function ThemedDocs(props: DocsContainerProps) {
	const { context } = props;
	useEffect(() => {
		// `store` is not part of the public DocsContext type.
		const { userGlobals } = (context as unknown as { store: { userGlobals: { get: () => Record<string, string> } } })
			.store;
		const update = () => paint(userGlobals.get());
		update();
		context.channel.on('globalsUpdated', update);
		return () => context.channel.off('globalsUpdated', update);
	}, [context]);
	return <DocsContainer {...props} />;
}

export default {
	tags: ['autodocs'],
	parameters: {
		layout: 'fullscreen',
		// Each story gets its own frame on a docs page, so overlays and fixed menus stay inside their preview.
		docs: { theme: themes.dark, container: ThemedDocs, story: { inline: false, height: '420px' } },
	},
	globalTypes: {
		theme: {
			toolbar: {
				title: 'Theme',
				icon: 'paintbrush',
				items: THEMES.map((t) => ({ value: t.id, title: t.name })),
				dynamicTitle: true,
			},
		},
		mode: { toolbar: { title: 'Mode', icon: 'mirror', items: ['dark', 'light'], dynamicTitle: true } },
	},
	initialGlobals: { theme: 'cacti', mode: 'dark' },
	beforeEach: () => {
		localStorage.clear();
		mockIPC(handle, { shouldMockEvents: true });
		return clearMocks;
	},
	decorators: [
		(Story, { globals }) => {
			paint(page?.dataset ?? globals);
			return (
				<Checkout.Provider value={repo}>
					<div className="flex h-screen flex-col overflow-auto p-4">
						<Story />
					</div>
					<DialogHost />
					<ToastHost />
				</Checkout.Provider>
			);
		},
	],
} satisfies Preview;
