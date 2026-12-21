import { Form, Switch } from "antd";

export function SwitchField({
  name,
  label,
  disabled,
  checkedText,
  uncheckedText,
}: {
  name: string;
  label: string;
  disabled?: boolean;
  checkedText?: string;
  uncheckedText?: string;
}) {
  return (
    <Form.Item name={name} label={label} valuePropName="checked" style={{ marginBottom: 0 }}>
      <Switch disabled={disabled} checkedChildren={checkedText} unCheckedChildren={uncheckedText} />
    </Form.Item>
  );
}
