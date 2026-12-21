import type { Meta, StoryObj } from "@storybook/react-vite";
import { Form } from "antd";
import { fn } from "storybook/test";
import { NumberField } from "./NumberField";
import { SwitchField } from "./SwitchField";
import { TextAreaField } from "./TextAreaField";

type Args = {
  label: string;
  required: boolean;
  disabled: boolean;
  onChange: (values: Record<string, unknown>) => void;
};

const meta = {
  title: "Fields/More",
  args: {
    label: "备注",
    required: false,
    disabled: false,
    onChange: fn(),
  },
  argTypes: {
    label: { control: "text", name: "名称" },
    required: { control: "boolean", name: "必填" },
    disabled: { control: "boolean", name: "禁用" },
  },
} satisfies Meta<Args>;

export default meta;

type Story = StoryObj<Args>;

export const TextAreaInput: Story = {
  render: (args) => (
    <Form layout="vertical" onValuesChange={(_, values) => args.onChange(values)} style={{ maxWidth: 360 }}>
      <TextAreaField name="remark" label={args.label} required={args.required} disabled={args.disabled} maxLength={200} />
    </Form>
  ),
};

export const NumberInput: Story = {
  args: { label: "价格" },
  render: (args) => (
    <Form layout="vertical" onValuesChange={(_, values) => args.onChange(values)} style={{ maxWidth: 360 }}>
      <NumberField name="price" label={args.label} required={args.required} disabled={args.disabled} min={0} />
    </Form>
  ),
};

export const SwitchInput: Story = {
  args: { label: "推荐" },
  render: (args) => (
    <Form layout="vertical" onValuesChange={(_, values) => args.onChange(values)}>
      <SwitchField name="recommended" label={args.label} disabled={args.disabled} checkedText="是" uncheckedText="否" />
    </Form>
  ),
};
