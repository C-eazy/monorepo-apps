import type { Meta, StoryObj } from "@storybook/react-vite";
import { Form } from "antd";
import { fn } from "storybook/test";
import { Number } from "./Number";
import { Switch } from "./Switch";
import { TextArea } from "./TextArea";

type Args = {
  name: string;
  label: string;
  placeholder?: string;
  required: boolean;
  disabled: boolean;
  rows?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  width?: number;
  checkedText?: string;
  uncheckedText?: string;
  onChange: (values: Record<string, unknown>) => void;
};

const hidden = { control: false, table: { disable: true } } as const;

const meta = {
  title: "Fields/More",
  args: {
    name: "remark",
    label: "备注",
    placeholder: "请输入",
    required: false,
    disabled: false,
    rows: 3,
    maxLength: 200,
    min: 0,
    max: 9999,
    checkedText: "是",
    uncheckedText: "否",
    onChange: fn(),
  },
  argTypes: {
    name: { description: "表单字段名，提交时作为键。", control: "text" },
    label: { description: "控件左侧或上方的标签。", control: "text" },
    placeholder: { description: "未输入时显示的提示文字。", control: "text" },
    required: { description: "提交时校验必须填写。", control: "boolean" },
    disabled: { description: "禁用后不能操作。", control: "boolean" },
    rows: { description: "文本域默认显示的行数。", control: "number" },
    maxLength: { description: "最多可输入的字符数。填写后会显示字数统计。", control: "number" },
    min: { description: "允许输入的最小值。", control: "number" },
    max: { description: "允许输入的最大值。", control: "number" },
    width: { description: "控件宽度，单位像素。不填时占满可用宽度。", control: "number" },
    checkedText: { description: "开关打开时显示的文字。", control: "text" },
    uncheckedText: { description: "开关关闭时显示的文字。", control: "text" },
    onChange: hidden,
  },
} satisfies Meta<Args>;

export default meta;

type Story = StoryObj<Args>;

export const TextAreaInput: Story = {
  argTypes: {
    min: hidden,
    max: hidden,
    width: hidden,
    checkedText: hidden,
    uncheckedText: hidden,
  },
  render: (args) => (
    <Form layout="vertical" onValuesChange={(_, values) => args.onChange(values)} style={{ maxWidth: 360 }}>
      <TextArea
        name={args.name}
        label={args.label}
        placeholder={args.placeholder}
        required={args.required}
        disabled={args.disabled}
        rows={args.rows}
        maxLength={args.maxLength}
      />
    </Form>
  ),
};

export const NumberInput: Story = {
  args: { name: "price", label: "价格", placeholder: "请输入数字" },
  argTypes: {
    rows: hidden,
    maxLength: hidden,
    checkedText: hidden,
    uncheckedText: hidden,
  },
  render: (args) => (
    <Form layout="vertical" onValuesChange={(_, values) => args.onChange(values)} style={{ maxWidth: 360 }}>
      <Number
        name={args.name}
        label={args.label}
        placeholder={args.placeholder}
        required={args.required}
        disabled={args.disabled}
        min={args.min}
        max={args.max}
        width={args.width}
      />
    </Form>
  ),
};

export const SwitchInput: Story = {
  args: { name: "recommended", label: "推荐" },
  argTypes: {
    placeholder: hidden,
    required: hidden,
    rows: hidden,
    maxLength: hidden,
    min: hidden,
    max: hidden,
    width: hidden,
  },
  render: (args) => (
    <Form layout="vertical" onValuesChange={(_, values) => args.onChange(values)}>
      <Switch
        name={args.name}
        label={args.label}
        disabled={args.disabled}
        checkedText={args.checkedText}
        uncheckedText={args.uncheckedText}
      />
    </Form>
  ),
};
