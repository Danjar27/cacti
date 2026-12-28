import type { Meta, StoryObj } from '@storybook/react-vite';
import FileIcon from './FileIcon';

const meta = {
	title: 'UI/FileIcon',
	parameters: { docs: { story: { height: '160px' } } },
	component: FileIcon,
	args: { path: 'main.ts' },
	render: () => (
		<div className="flex gap-3">
			{['main.ts', 'App.tsx', 'lib.rs', 'theme.css', 'package.json', 'README.md', 'logo.svg', '.gitignore'].map(
				(path) => (
					<span key={path} className="flex items-center gap-1.5">
						<FileIcon path={path} /> {path}
					</span>
				),
			)}
		</div>
	),
} satisfies Meta<typeof FileIcon>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
