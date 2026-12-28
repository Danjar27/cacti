import type { Preview } from '@storybook/react-vite';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { themes } from 'storybook/theming';
import { Checkout } from '../../frontend/selection/Selection';
import './preview.css';
import { THEMES } from '../../frontend/themes';
import { DialogHost } from '../../frontend/ui/Dialog';
import { ToastHost } from '../../frontend/ui/Toast';
import { handle, repo } from './backend';

export default {
	tags: ['autodocs'],
	parameters: {
		layout: 'fullscreen',
		options: { storySort: { order: ['Documentation'] } },
		// Each story gets its own frame on a docs page, so overlays and fixed menus stay inside their preview.
		docs: { theme: themes.dark, story: { inline: false, height: '420px' } },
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
			document.documentElement.dataset.theme = globals.theme;
			document.documentElement.dataset.mode = globals.mode;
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
