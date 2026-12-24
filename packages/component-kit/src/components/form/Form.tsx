import { fieldOutputKey, type FormField, type FormProps } from "@ai-admin/page-schema";
import { Form as AntForm, Typography } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { Date } from "../date-picker/Date";
import { Input } from "../input/Input";
import { Number } from "../input/Number";
import { Switch } from "../input/Switch";
import { TextArea } from "../input/TextArea";
import { ResizeSelect } from "../select/ResizeSelect";
import { Select } from "../select/Select";

export type FormHandle = {
  fill: (data?: Record<string, unknown>) => void;
  validate: () => Promise<Record<string, unknown>>;
  values: () => Record<string, unknown>;
};

function splitList(value: unknown) {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return value == null ? [] : [value];
}

function toDay(value: unknown) {
  if (value == null || value === "") {
    return null;
  }
  const day = dayjs(value as string);
  return day.isValid() ? day : null;
}

function toControl(field: FormField, value: unknown) {
  if (value === undefined) {
    return undefined;
  }
  if (field.type === "date" && field.picker === "range") {
    const [start, end] = splitList(value);
    return [toDay(start), toDay(end)];
  }
  if (field.type === "date") {
    return toDay(value);
  }
  if (field.type === "switch") {
    return value === true || value === "true" || value === 1 || value === "1";
  }
  if (field.type === "number") {
    return value === "" || value == null || globalThis.Number.isNaN(globalThis.Number(value))
      ? null
      : globalThis.Number(value);
  }
  if ((field.type === "select" || field.type === "resizeSelect") && field.multiple) {
    return splitList(value).map(String);
  }
  return value == null ? value : String(value);
}

function dateFormat(field: FormField) {
  return field.picker === "month" ? "YYYY-MM" : field.picker === "datetime" ? "YYYY-MM-DD HH:mm:ss" : "YYYY-MM-DD";
}

function fromControl(field: FormField, value: unknown) {
  if (field.type !== "date" || value == null || value === "") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => (item ? (item as Dayjs).format("YYYY-MM-DD") : "")).filter(Boolean);
  }
  return (value as Dayjs).format(dateFormat(field));
}

function defaults(fields: FormField[]) {
  return Object.fromEntries(
    fields.flatMap((field) => (field.defaultValue === undefined ? [] : [[field.name, field.defaultValue]])),
  );
}

function FormFieldControl({ field }: { field: FormField }) {
  const common = {
    name: field.name,
    label: field.label,
    disabled: field.disabled,
    required: field.required,
  };
  switch (field.type) {
    case "textarea":
      return <TextArea {...common} placeholder={field.placeholder} />;
    case "number":
      return <Number {...common} placeholder={field.placeholder} min={field.min} max={field.max} />;
    case "select":
      return (
        <Select
          {...common}
          placeholder={field.placeholder}
          options={field.options}
          optionsSource={field.optionsSource}
          multiple={field.multiple}
        />
      );
    case "resizeSelect":
      return (
        <ResizeSelect
          {...common}
          placeholder={field.placeholder}
          options={field.options}
          optionsSource={field.optionsSource}
          multiple={field.multiple}
        />
      );
    case "date":
      return <Date {...common} placeholder={field.placeholder} picker={field.picker} />;
    case "switch":
      return <Switch name={field.name} label={field.label} disabled={field.disabled} />;
    default:
      return <Input {...common} placeholder={field.placeholder} />;
  }
}

export const Form = forwardRef<
  FormHandle,
  {
    props: FormProps;
    initialData?: Record<string, unknown>;
    onValuesChange?: (values: Record<string, unknown>) => void;
  }
>(function Form({ props, initialData, onValuesChange }, ref) {
  const [form] = AntForm.useForm();
  const base = useRef<Record<string, unknown>>({});
  const fieldsRef = useRef(props.fields);
  fieldsRef.current = props.fields;

  const read = () => {
    const raw = form.getFieldsValue(true) as Record<string, unknown>;
    const next = { ...base.current };
    for (const field of fieldsRef.current) {
      const outputKey = fieldOutputKey(field);
      if (outputKey !== field.name) {
        delete next[field.name];
      }
      next[outputKey] = fromControl(field, raw[field.name]);
    }
    return next;
  };

  const fill = (data?: Record<string, unknown>) => {
    const source = data && Object.keys(data).length > 0 ? data : defaults(fieldsRef.current);
    base.current = data ?? {};
    form.resetFields();
    form.setFieldsValue(
      Object.fromEntries(
        fieldsRef.current.map((field) => {
          const outputKey = fieldOutputKey(field);
          const value = source[field.name] ?? (outputKey !== field.name ? source[outputKey] : undefined);
          return [field.name, toControl(field, value)];
        }),
      ),
    );
  };

  useImperativeHandle(ref, () => ({
    fill,
    values: () => read(),
    validate: async () => {
      await form.validateFields();
      return read();
    },
  }));

  useEffect(() => {
    fill(initialData);
    // 只在数据或字段结构变化时重填，避免覆盖正在输入的值
  }, [initialData, props.fields.map((field) => `${field.name}:${field.type}`).join("|")]);

  const columns = props.columns || 1;
  const horizontal = Boolean(props.labelWidth);

  return (
    <AntForm
      form={form}
      layout={horizontal ? "horizontal" : "vertical"}
      labelCol={horizontal ? { flex: `0 0 ${props.labelWidth}px` } : undefined}
      labelWrap
      onValuesChange={() => onValuesChange?.({ ...base.current, ...read() })}
      style={{ width: "100%" }}
    >
      {props.title ? <Typography.Text strong>{props.title}</Typography.Text> : null}
      {props.description ? (
        <Typography.Paragraph type="secondary" style={{ margin: "2px 0 0" }}>
          {props.description}
        </Typography.Paragraph>
      ) : null}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gap: "16px 16px",
          marginTop: props.title || props.description ? 12 : 0,
        }}
      >
        {props.fields.map((field) => (
          <div key={field.name} style={{ gridColumn: `span ${Math.min(field.span ?? 1, columns)}`, minWidth: 0 }}>
            <FormFieldControl field={field} />
          </div>
        ))}
      </div>
    </AntForm>
  );
});
