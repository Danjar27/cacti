import type { Meta, StoryObj } from '@storybook/react-vite';
import Caret from './Caret';

const meta = { title: 'UI/Caret', component: Caret, args: { open: false } } satisfies Meta<typeof Caret>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};
export const Open: Story = { args: { open: true } };
