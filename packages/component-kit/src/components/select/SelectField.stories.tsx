import type { Meta, StoryObj } from "@storybook/react-vite";
import { Form } from "antd";
import { fn } from "storybook/test";
import { SelectField } from "./SelectField";

const meta = {
  title: "Fields/Select",
  args: {
    name: "status",
    label: "状态",
    options: [
      { label: "上架", value: "on", description: "对用户可见" },
      { label: "下架", value: "off", description: "对用户隐藏" },
    ],
    onChange: fn(),
  },
  render: (args) => (
    <Form onValuesChange={(_, values) => args.onChange(values)}>
      <SelectField name={args.name} label={args.label} options={args.options} />
    </Form>
  ),
} satisfies Meta<{
  name: string;
  label: string;
  options: { label: string; value: string; description?: string }[];
  onChange: (values: Record<string, unknown>) => void;
}>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
