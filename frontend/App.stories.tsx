import type { Meta, StoryObj } from '@storybook/react-vite';
import App from './App';

const meta = {
	title: 'Screens/App',
	component: App,
	render: () => (
		<div className="-m-4 h-screen">
			<App />
		</div>
	),
} satisfies Meta<typeof App>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
