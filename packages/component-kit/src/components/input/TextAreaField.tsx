import { Form, Input } from "antd";
import { requiredRules } from "../form/field-rules";

export function TextAreaField({
  name,
  label,
  placeholder = "请输入",
  disabled,
  required,
  rows = 3,
  maxLength,
}: {
  name: string;
  label: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  rows?: number;
  maxLength?: number;
}) {
  return (
    <Form.Item name={name} label={label} rules={requiredRules(label, required)} style={{ marginBottom: 0 }}>
      <Input.TextArea
        disabled={disabled}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        showCount={Boolean(maxLength)}
      />
    </Form.Item>
  );
}
