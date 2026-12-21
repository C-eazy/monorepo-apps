import type { Meta, StoryObj } from "@storybook/react-vite";
import { Form } from "antd";
import { fn } from "storybook/test";
import { ResizeSelectField } from "./ResizeSelect";

const options = [
  { value: "keyboard", label: "链宇键盘", description: "办公外设" },
  { value: "mouse", label: "链宇鼠标", description: "办公外设" },
  { value: "headset", label: "链宇耳机", description: "音频设备" },
];

const meta = {
  title: "Fields/ResizeSelect",
  args: {
    name: "product",
    label: "商品",
    options,
    onChange: fn(),
  },
  render: (args) => (
    <Form onValuesChange={(_, values) => args.onChange(values)}>
      <ResizeSelectField name={args.name} label={args.label} options={args.options} />
    </Form>
  ),
} satisfies Meta<{
  name: string;
  label: string;
  options: { value: string; label: string; description: string }[];
  onChange: (values: Record<string, unknown>) => void;
}>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
