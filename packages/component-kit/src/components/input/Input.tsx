import { Form, Input as AntInput, Typography } from "antd";
import { requiredRules } from "../form/field-rules";

export function Input({
  name,
  label,
  placeholder = "请输入",
  disabled,
  required,
  width,
  value,
  onChange,
  maxLength,
}: {
  name: string;
  label: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  width?: number;
  value?: string;
  onChange?: (value: string) => void;
  maxLength?: number;
}) {
  const controlled = value !== undefined || onChange !== undefined;
  const input = (
    <AntInput
      allowClear
      disabled={disabled}
      placeholder={placeholder}
      maxLength={maxLength}
      style={width ? { width } : undefined}
      {...(controlled
        ? { value: value ?? "", onChange: (event: { target: { value: string } }) => onChange?.(event.target.value) }
        : {})}
    />
  );
  if (controlled) {
    return (
      <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <Typography.Text>{label}</Typography.Text>
        {input}
      </label>
    );
  }
  return (
    <Form.Item name={name} label={label} rules={requiredRules(label, required)} style={{ marginBottom: 0 }}>
      {input}
    </Form.Item>
  );
}
