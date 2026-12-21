import type { FormField, FormProps } from "@ai-admin/page-schema";
import { Form, Typography } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { DateField } from "../date-picker/DateField";
import { InputField } from "../input/InputField";
import { NumberField } from "../input/NumberField";
import { SwitchField } from "../input/SwitchField";
import { TextAreaField } from "../input/TextAreaField";
import { ResizeSelectField } from "../select/ResizeSelect";
import { SelectField } from "../select/SelectField";

export type FormViewHandle = {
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
    return value === "" || value == null || Number.isNaN(Number(value)) ? null : Number(value);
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
      return <TextAreaField {...common} placeholder={field.placeholder} />;
    case "number":
      return <NumberField {...common} placeholder={field.placeholder} min={field.min} max={field.max} />;
    case "select":
      return (
        <SelectField
          {...common}
          placeholder={field.placeholder}
          options={field.options}
          optionsSource={field.optionsSource}
          multiple={field.multiple}
        />
      );
    case "resizeSelect":
      return (
        <ResizeSelectField
          {...common}
          placeholder={field.placeholder}
          options={field.options}
          optionsSource={field.optionsSource}
          multiple={field.multiple}
        />
      );
    case "date":
      return <DateField {...common} placeholder={field.placeholder} picker={field.picker} />;
    case "switch":
      return <SwitchField name={field.name} label={field.label} disabled={field.disabled} />;
    default:
      return <InputField {...common} placeholder={field.placeholder} />;
  }
}

export const FormView = forwardRef<
  FormViewHandle,
  {
    props: FormProps;
    initialData?: Record<string, unknown>;
    onValuesChange?: (values: Record<string, unknown>) => void;
  }
>(function FormView({ props, initialData, onValuesChange }, ref) {
  const [form] = Form.useForm();
  const base = useRef<Record<string, unknown>>({});
  const fieldsRef = useRef(props.fields);
  fieldsRef.current = props.fields;

  const read = () => {
    const raw = form.getFieldsValue(true) as Record<string, unknown>;
    return Object.fromEntries(fieldsRef.current.map((field) => [field.name, fromControl(field, raw[field.name])]));
  };

  const fill = (data?: Record<string, unknown>) => {
    const source = data && Object.keys(data).length > 0 ? data : defaults(fieldsRef.current);
    base.current = data ?? {};
    form.resetFields();
    form.setFieldsValue(
      Object.fromEntries(fieldsRef.current.map((field) => [field.name, toControl(field, source[field.name])])),
    );
  };

  useImperativeHandle(ref, () => ({
    fill,
    values: () => ({ ...base.current, ...read() }),
    validate: async () => {
      await form.validateFields();
      return { ...base.current, ...read() };
    },
  }));

  useEffect(() => {
    fill(initialData);
    // 只在数据或字段结构变化时重填，避免覆盖正在输入的值
  }, [initialData, props.fields.map((field) => `${field.name}:${field.type}`).join("|")]);

  const columns = props.columns || 1;
  const horizontal = Boolean(props.labelWidth);

  return (
    <Form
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
    </Form>
  );
});
