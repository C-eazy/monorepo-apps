import type { Meta, StoryObj } from "@storybook/react-vite";
import { Form } from "antd";
import { fn } from "storybook/test";
import { InputField } from "./InputField";

const meta = {
  title: "Fields/Input",
  args: {
    name: "name",
    label: "商品名称",
    onChange: fn(),
  },
  render: (args) => (
    <Form onValuesChange={(_, values) => args.onChange(values)}>
      <InputField name={args.name} label={args.label} />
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
