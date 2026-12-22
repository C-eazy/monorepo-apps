import type { Meta, StoryObj } from "@storybook/react-vite";
import { Form } from "antd";
import { fn } from "storybook/test";
import { Date } from "./Date";

const meta = {
  title: "Fields/Date",
  args: {
    name: "createdAt",
    label: "创建时间",
    onChange: fn(),
  },
  render: (args) => (
    <Form onValuesChange={(_, values) => args.onChange(values)}>
      <Date name={args.name} label={args.label} />
    </Form>
  ),
} satisfies Meta<{
  name: string;
  label: string;
  onChange: (values: Record<string, unknown>) => void;
}>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
