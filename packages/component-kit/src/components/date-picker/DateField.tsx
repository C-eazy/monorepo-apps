import { DatePicker, Form } from "antd";
import { requiredRules } from "../form/field-rules";

const { RangePicker } = DatePicker;

export function DateField({
  name,
  label,
  placeholder = "请选择日期",
  picker = "date",
  disabled,
  required,
  width,
}: {
  name: string;
  label: string;
  placeholder?: string;
  picker?: "date" | "range" | "month" | "datetime";
  disabled?: boolean;
  required?: boolean;
  width?: number;
}) {
  const controlWidth = width ?? "100%";
  const control =
    picker === "range" ? (
      <RangePicker
        disabled={disabled}
        style={{ width: controlWidth }}
        placeholder={[placeholder, placeholder]}
      />
    ) : (
      <DatePicker
        disabled={disabled}
        picker={picker === "month" ? "month" : "date"}
        showTime={picker === "datetime"}
        placeholder={placeholder}
        style={{ width: controlWidth }}
      />
    );
  return (
    <Form.Item name={name} label={label} rules={requiredRules(label, required, "请选择")} style={{ marginBottom: 0 }}>
      {control}
    </Form.Item>
  );
}
