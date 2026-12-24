import type { Meta, StoryObj } from "@storybook/react-vite";
import { Form } from "antd";
import { fn } from "storybook/test";
import { Date } from "./Date";

type DateArgs = {
  name: string;
  label: string;
  placeholder?: string;
  picker?: "date" | "range" | "month" | "datetime";
  disabled?: boolean;
  required?: boolean;
  width?: number;
  onChange: (values: Record<string, unknown>) => void;
};

const meta = {
  title: "Fields/Date",
  args: {
    name: "createdAt",
    label: "创建时间",
    placeholder: "请选择日期",
    picker: "date",
    disabled: false,
    required: false,
    onChange: fn(),
  },
  argTypes: {
    name: { description: "表单字段名，提交时作为键。", control: "text" },
    label: { description: "控件左侧或上方的标签。", control: "text" },
    placeholder: { description: "未选择时显示的提示文字。范围选择会用同一句作为开始和结束提示。", control: "text" },
    picker: {
      description: "date 选一天，range 选起止日期，month 选月份，datetime 选日期和时间。",
      control: "select",
      options: ["date", "range", "month", "datetime"],
    },
    disabled: { description: "禁用后不能打开面板。", control: "boolean" },
    required: { description: "提交时校验必须选择。", control: "boolean" },
    width: { description: "控件宽度，单位像素。不填时占满可用宽度。", control: "number" },
    onChange: { control: false, table: { disable: true } },
  },
  render: (args) => (
    <Form onValuesChange={(_, values) => args.onChange(values)} style={{ maxWidth: 360 }}>
      <Date
        name={args.name}
        label={args.label}
        placeholder={args.placeholder}
        picker={args.picker}
        disabled={args.disabled}
        required={args.required}
        width={args.width}
      />
    </Form>
  ),
} satisfies Meta<DateArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Range: Story = {
  args: { name: "createdRange", label: "创建时间", picker: "range" },
};
