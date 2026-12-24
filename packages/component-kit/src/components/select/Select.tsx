import type { FieldOption, RemoteSource } from "@ai-admin/page-schema";
import { Form, Select as AntSelect, Typography } from "antd";
import { useEffect, useState } from "react";
import { requiredRules } from "../form/field-rules";
import { useRemoteOptions } from "./remote-options";

function useDebouncedKeyword(value: string, delay = 300) {
  const [keyword, setKeyword] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setKeyword((current) => (current === value ? current : value));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [delay, value]);
  return keyword;
}

export function Select({
  name,
  label,
  options = [],
  optionsSource,
  multiple,
  disabled,
  required,
  placeholder = "请选择",
  width,
  value,
  onChange,
}: {
  name: string;
  label: string;
  options?: FieldOption[];
  optionsSource?: RemoteSource;
  multiple?: boolean;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  width?: number;
  value?: string;
  onChange?: (value: string) => void;
}) {
  const [keyword, setKeyword] = useState("");
  const [open, setOpen] = useState(false);
  const remoteEnabled = Boolean(optionsSource?.url?.trim());
  const search = useDebouncedKeyword(remoteEnabled ? keyword : "");
  const remote = useRemoteOptions(
    optionsSource,
    options,
    remoteEnabled ? { keyword: search } : undefined,
    remoteEnabled && open,
  );
  const controlled = value !== undefined || onChange !== undefined;
  const select = (
    <AntSelect
      allowClear
      showSearch
      disabled={disabled}
      mode={multiple ? "multiple" : undefined}
      maxTagCount="responsive"
      loading={remote.loading}
      optionFilterProp="label"
      filterOption={remoteEnabled ? false : undefined}
      placeholder={placeholder}
      style={{ width: width ?? "100%" }}
      options={remote.options}
      onSearch={remoteEnabled ? setKeyword : undefined}
      onOpenChange={remoteEnabled ? setOpen : undefined}
      optionRender={(option) => {
        const description = option.data.description;
        return (
          <span style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
            <span>{option.label}</span>
            {description ? (
              <Typography.Text type="secondary">{description}</Typography.Text>
            ) : null}
          </span>
        );
      }}
      {...(controlled
        ? {
            value: value || undefined,
            onChange: (next: string | undefined) => onChange?.(next ?? ""),
          }
        : {})}
    />
  );
  if (controlled) {
    return (
      <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <Typography.Text>{label}</Typography.Text>
        {select}
      </label>
    );
  }
  return (
    <Form.Item
      name={name}
      label={label}
      rules={requiredRules(label, required, "请选择")}
      style={{ marginBottom: 0 }}
      help={remote.error || undefined}
    >
      {select}
    </Form.Item>
  );
}
