import type { Meta, StoryObj } from '@storybook/react-vite';
import { quiet, Row, RowList } from './Row';

const meta = {
	title: 'UI/Row',
	component: RowList,
	parameters: { docs: { story: { height: '260px' } } },
	render: () => (
		<RowList className="w-72 flex-none">
			<Row>
				Hovered row <span className={quiet}>2</span>
			</Row>
			<Row selected>
				Selected row <span className={`${quiet} ml-auto`}>3</span>
			</Row>
			<Row>Plain row</Row>
			<Row depth={1}>Nested row</Row>
			<Row tall>
				<span>Two lines</span>
				<span className={quiet}>second line</span>
			</Row>
		</RowList>
	),
} satisfies Meta<typeof RowList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
