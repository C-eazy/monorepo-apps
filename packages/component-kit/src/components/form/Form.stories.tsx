import type { FormProps } from "@ai-admin/page-schema";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { Button } from "../button/Button";
import { Form, type FormHandle } from "./Form";

const productForm: FormProps = {
  title: "商品信息",
  description: "必填项会在保存时校验",
  columns: 2,
  fields: [
    { name: "name", label: "名称", type: "input", required: true },
    { name: "price", label: "价格", type: "number", min: 0, required: true },
    {
      name: "status",
      label: "状态",
      type: "select",
      required: true,
      options: [
        { value: "on", label: "上架" },
        { value: "off", label: "下架" },
      ],
    },
    { name: "launchedAt", label: "上架日期", type: "date" },
    { name: "recommended", label: "推荐", type: "switch" },
    { name: "remark", label: "备注", type: "textarea", span: 2 },
  ],
};

function Playground(props: FormProps) {
  const form = useRef<FormHandle>(null);
  const [result, setResult] = useState("");
  const action = (title: string, name: string) => ({ title, description: "", action: name });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 720 }}>
      <Form ref={form} props={props} />
      <div style={{ display: "flex", gap: 8 }}>
        <Button
          variant="default"
          props={action("填入一行", "fill")}
          onAction={() =>
            form.current?.fill({ id: 7, name: "保温杯", price: 89, status: "on", launchedAt: "2026-12-01", recommended: true })
          }
        />
        <Button variant="default" props={action("清空", "reset")} onAction={() => form.current?.fill()} />
        <Button
          props={action("校验并取值", "validate")}
          onAction={() =>
            form.current
              ?.validate()
              .then((values) => setResult(JSON.stringify(values, null, 2)))
              .catch(() => setResult("校验没通过"))
          }
        />
      </div>
      {result ? <pre style={{ margin: 0, fontSize: 12 }}>{result}</pre> : null}
    </div>
  );
}

const meta = {
  title: "Components/Form",
  args: productForm,
  argTypes: {
    title: { control: "text", description: "表单标题。" },
    description: { control: "text", description: "标题下方的说明文字。" },
    columns: { control: { type: "number", min: 1, max: 3 }, description: "一行放几列，范围 1 到 3。" },
    labelWidth: {
      control: { type: "number", min: 48, max: 240 },
      description: "标签宽度，单位像素。填写后标签和控件排在同一行。",
    },
    fields: {
      control: "object",
      description:
        "字段列表。每项包含 name、label、type。type 可以是 input、textarea、number、select、resizeSelect、date、switch。required 表示必填，span 表示占几列，placeholder、disabled、multiple、outputKey、picker、min、max、options、optionsSource 按字段类型使用。outputKey 是提交参数名，单选默认字段名，多选默认字段名加 List。回填仍按字段名取值。",
    },
  },
  render: (args) => <Playground {...args} />,
} satisfies Meta<FormProps>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Horizontal: Story = {
  args: { columns: 1, labelWidth: 96 },
};

const supplierResponse = {
  code: 0,
  data: {
    list: [
      { id: "s-01", name: "链宇电子", region: "华东 · 上海" },
      { id: "s-02", name: "北辰物流", region: "华北 · 天津" },
      { id: "s-03", name: "南湾包装", region: "华南 · 深圳" },
      { id: "s-04", name: "西岭食品", region: "西南 · 成都" },
    ],
  },
};

export const RemoteOptions: Story = {
  args: {
    title: "采购单",
    description: "供应商选项来自接口：列表在 data.list，值取 id，名称取 name，描述取 region",
    columns: 2,
    fields: [
      { name: "title", label: "标题", type: "input", required: true },
      {
        name: "supplier",
        label: "供应商",
        type: "resizeSelect",
        required: true,
        optionsSource: {
          url: `data:application/json,${encodeURIComponent(JSON.stringify(supplierResponse))}`,
          method: "GET",
          listKey: "data.list",
          valueKey: "id",
          labelKey: "name",
          descriptionKey: "region",
        },
      },
      {
        name: "backups",
        label: "备选供应商",
        type: "resizeSelect",
        multiple: true,
        outputKey: "backupsList",
        span: 2,
        optionsSource: {
          url: `data:application/json,${encodeURIComponent(JSON.stringify(supplierResponse))}`,
          method: "GET",
          listKey: "data.list",
          valueKey: "id",
          labelKey: "name",
          descriptionKey: "region",
        },
      },
    ],
  },
};
