import type { KnipConfig } from 'knip';

export default {
	entry: ['frontend/main.tsx!'],
	project: ['frontend/**/*.{ts,tsx,css}!', '!frontend/**/*.test.ts!'],
} satisfies KnipConfig;
