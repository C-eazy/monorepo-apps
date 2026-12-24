import type { Meta, StoryObj } from "@storybook/react-vite";
import { Form } from "antd";
import { fn } from "storybook/test";
import { Input } from "./Input";

type InputArgs = {
  name: string;
  label: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  width?: number;
  maxLength?: number;
  onChange: (values: Record<string, unknown>) => void;
};

const meta = {
  title: "Fields/Input",
  args: {
    name: "name",
    label: "商品名称",
    placeholder: "请输入",
    disabled: false,
    required: false,
    onChange: fn(),
  },
  argTypes: {
    name: { description: "表单字段名，提交时作为键。", control: "text" },
    label: { description: "控件左侧或上方的标签。", control: "text" },
    placeholder: { description: "未输入时显示的提示文字。", control: "text" },
    disabled: { description: "禁用后不能输入。", control: "boolean" },
    required: { description: "提交时校验必须填写。", control: "boolean" },
    width: { description: "控件宽度，单位像素。不填时占满可用宽度。", control: "number" },
    maxLength: { description: "最多可输入的字符数。", control: "number" },
    onChange: { control: false, table: { disable: true } },
  },
  render: (args) => (
    <Form onValuesChange={(_, values) => args.onChange(values)} style={{ maxWidth: 360 }}>
      <Input
        name={args.name}
        label={args.label}
        placeholder={args.placeholder}
        disabled={args.disabled}
        required={args.required}
        width={args.width}
        maxLength={args.maxLength}
      />
    </Form>
  ),
} satisfies Meta<InputArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
