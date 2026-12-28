import type { KnipConfig } from 'knip';

export default {
	entry: ['frontend/main.tsx!'],
	project: ['frontend/**/*.{ts,tsx,css,mdx}!', '!frontend/**/*.test.ts!', '!frontend/**/*.stories.tsx!'],
	// Listed as an entry, not loaded: Knip cannot evaluate the CSS the preview imports.
	storybook: { config: ['config/storybook/main.ts'], entry: ['config/storybook/preview.tsx'] },
} satisfies KnipConfig;
