import type { Meta, StoryObj } from '@storybook/react-vite';
import OpenIn from './OpenIn';

const meta = { title: 'Repository/OpenIn', component: OpenIn } satisfies Meta<typeof OpenIn>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
