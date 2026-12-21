import { Form, InputNumber } from "antd";
import { requiredRules } from "../form/field-rules";

export function NumberField({
  name,
  label,
  placeholder = "请输入数字",
  disabled,
  required,
  min,
  max,
  width,
}: {
  name: string;
  label: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  min?: number;
  max?: number;
  width?: number;
}) {
  return (
    <Form.Item name={name} label={label} rules={requiredRules(label, required)} style={{ marginBottom: 0 }}>
      <InputNumber disabled={disabled} placeholder={placeholder} min={min} max={max} style={{ width: width ?? "100%" }} />
    </Form.Item>
  );
}
