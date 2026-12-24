import { fieldOutputKey, type SearchBarProps, type SearchField } from "@ai-admin/page-schema";
import { Form, Typography } from "antd";
import dayjs from "dayjs";
import { useEffect, useRef, useState } from "react";
import { Button } from "../button/Button";
import { Date } from "../date-picker/Date";
import { Input } from "../input/Input";
import { ResizeSelect } from "../select/ResizeSelect";
import { Select } from "../select/Select";

function splitDefault(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseDefault(field: SearchField) {
  const raw = field.defaultValue?.trim();
  if (!raw) {
    return undefined;
  }
  if (field.type === "date" && field.picker === "range") {
    const [start, end] = splitDefault(raw);
    return [start ? dayjs(start) : null, end ? dayjs(end) : null];
  }
  if (field.type === "date") {
    return dayjs(raw);
  }
  if ((field.type === "select" || field.type === "resizeSelect") && field.multiple) {
    return splitDefault(raw);
  }
  return raw;
}

function serializeValue(field: SearchField, value: unknown) {
  if (field.type !== "date" || value == null || value === "") {
    return value;
  }
  const format = field.picker === "month" ? "YYYY-MM" : field.picker === "datetime" ? "YYYY-MM-DD HH:mm:ss" : "YYYY-MM-DD";
  if (Array.isArray(value)) {
    return value.map((item) => (item ? dayjs(item as string).format("YYYY-MM-DD") : "")).filter(Boolean);
  }
  return dayjs(value as string).format(format);
}

function controlWidth(field: SearchField) {
  if (field.width) {
    return field.width;
  }
  return field.type === "date" && field.picker === "range" ? 240 : 160;
}

function SearchFieldControl({ field, width }: { field: SearchField; width?: number }) {
  if (field.type === "input") {
    return (
      <Input
        name={field.name}
        label={field.label}
        placeholder={field.placeholder}
        disabled={field.disabled}
        width={width}
      />
    );
  }
  if (field.type === "select") {
    return (
      <Select
        name={field.name}
        label={field.label}
        options={field.options}
        optionsSource={field.optionsSource}
        multiple={field.multiple}
        disabled={field.disabled}
        placeholder={field.placeholder}
        width={width}
      />
    );
  }
  if (field.type === "resizeSelect") {
    return (
      <ResizeSelect
        name={field.name}
        label={field.label}
        options={field.options}
        optionsSource={field.optionsSource}
        multiple={field.multiple}
        disabled={field.disabled}
        placeholder={field.placeholder}
        width={width}
      />
    );
  }
  return (
    <Date
      name={field.name}
      label={field.label}
      placeholder={field.placeholder}
      picker={field.picker}
      disabled={field.disabled}
      width={width}
    />
  );
}

export function SearchBar({
  props,
  onSearch,
  onReset,
  onChange,
}: {
  props: SearchBarProps;
  onSearch?: (values: Record<string, unknown>) => void | Promise<unknown>;
  onReset?: () => void | Promise<unknown>;
  onChange?: (values: Record<string, unknown>) => void;
}) {
  const [form] = Form.useForm();
  const defaultsKey = props.fields
    .map((field) => `${field.name}:${field.type}:${field.picker ?? ""}:${field.multiple ? 1 : 0}:${field.defaultValue ?? ""}`)
    .join("|");
  useEffect(() => {
    const values: Record<string, unknown> = {};
    for (const field of props.fields) {
      const parsed = parseDefault(field);
      if (parsed !== undefined) {
        values[field.name] = parsed;
      }
    }
    if (Object.keys(values).length > 0) {
      form.setFieldsValue(values);
    }
  }, [defaultsKey, form, props.fields]);
  const publish = (values: Record<string, unknown>) => {
    const next: Record<string, unknown> = {};
    for (const field of props.fields) {
      next[fieldOutputKey(field)] = serializeValue(field, values[field.name]);
    }
    return next;
  };

  const inline = (props.layout ?? "inline") === "inline";
  const pendingKind = useRef<"" | "search" | "reset">("");
  const [pending, setPending] = useState<"" | "search" | "reset">("");
  const run = async (kind: "search" | "reset", task: () => void | Promise<unknown>) => {
    if (pendingKind.current) {
      return;
    }
    pendingKind.current = kind;
    setPending(kind);
    try {
      await task();
    } finally {
      pendingKind.current = "";
      setPending("");
    }
  };
  const reset = () =>
    run("reset", () => {
      form.resetFields();
      onChange?.({});
      return onReset ? onReset() : onSearch?.({});
    });
  const search = () => run("search", () => onSearch?.(publish(form.getFieldsValue())));

  return (
    <Form
      form={form}
      className={inline ? "ai-search-inline" : undefined}
      layout={inline ? "horizontal" : "vertical"}
      style={{ width: "100%" }}
      onFinish={() => {
        void search();
      }}
      onValuesChange={(_, values) => onChange?.(publish(values))}
    >
      {inline ? (
        <style>{`
          .ai-search-inline .ant-form-item {
            margin-bottom: 0;
            width: 100%;
          }
          .ai-search-inline .ant-form-item-row {
            flex-wrap: nowrap;
            align-items: center;
          }
          .ai-search-inline .ant-form-item-label {
            flex: 0 0 84px;
            max-width: 84px;
            overflow: hidden;
            padding: 0;
          }
          .ai-search-inline .ant-form-item-label > label {
            height: 32px;
          }
          .ai-search-inline .ant-form-item-control {
            flex: 0 0 auto;
            min-width: 0;
          }
        `}</style>
      ) : null}
      <Typography.Text strong>{props.title}</Typography.Text>
      {props.description ? (
        <Typography.Paragraph type="secondary" style={{ margin: "2px 0 12px" }}>
          {props.description}
        </Typography.Paragraph>
      ) : (
        <div style={{ height: 12 }} />
      )}
      {inline ? (
        <div style={{ display: "flex", alignItems: "flex-end", gap: 16, width: "100%" }}>
          <div
            style={{
              display: "flex",
              flex: "1 1 auto",
              flexWrap: "wrap",
              gap: "12px 16px",
              alignItems: "center",
              minWidth: 0,
            }}
          >
            {props.fields.map((field) => (
              <div key={field.name} style={{ flex: "0 0 auto", width: 84 + controlWidth(field), maxWidth: "100%" }}>
                <SearchFieldControl field={field} width={controlWidth(field)} />
              </div>
            ))}
          </div>
          <div style={{ flex: "0 0 auto", marginLeft: "auto" }}>
            <SearchActions pending={pending} onReset={reset} onSearch={search} />
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "flex-end", gap: 12 }}>
          <div style={{ flex: "1 1 auto", minWidth: 0, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
            {props.fields.map((field) => (
              <div key={field.name} style={{ width: controlWidth(field) }}>
                <SearchFieldControl field={field} />
              </div>
            ))}
          </div>
          <SearchActions pending={pending} onReset={reset} onSearch={search} />
        </div>
      )}
    </Form>
  );
}

function SearchActions({
  pending,
  onReset,
  onSearch,
}: {
  pending: "" | "search" | "reset";
  onReset: () => void | Promise<unknown>;
  onSearch: () => void | Promise<unknown>;
}) {
  return (
    <div style={{ display: "flex", flexShrink: 0, gap: 8 }}>
      <Button
        variant="default"
        disabled={pending !== ""}
        loading={pending === "reset"}
        props={{ title: "重置", description: "", action: "reset" }}
        onAction={() => onReset()}
      />
      <Button
        disabled={pending !== ""}
        loading={pending === "search"}
        props={{ title: "查询", description: "", action: "search" }}
        onAction={() => onSearch()}
      />
    </div>
  );
}
