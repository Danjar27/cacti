import type { StorybookConfig } from '@storybook/react-vite';

export default {
	stories: ['../../frontend/**/*.stories.tsx'],
	// Vite is only auto-discovered beside this folder; without the root config Tailwind never runs.
	framework: { name: '@storybook/react-vite', options: { builder: { viteConfigPath: 'vite.config.ts' } } },
	storySorts: [{ order: ['Documentation'] }],
	addons: ['@storybook/addon-docs'],
	staticDirs: ['../../frontend/public'],
	core: { disableTelemetry: true },
} satisfies StorybookConfig;
