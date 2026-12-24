import type { FieldOption, RemoteSource } from "@ai-admin/page-schema";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Form } from "antd";
import { useEffect } from "react";
import { fn } from "storybook/test";
import { Select } from "./Select";

const options: FieldOption[] = [
  { label: "上架", value: "on", description: "对用户可见" },
  { label: "下架", value: "off", description: "对用户隐藏" },
];

const optionsSourceExample = `{
  "url": "/materials/query",
  "method": "POST",
  "listKey": "data.list",
  "valueKey": "material",
  "labelKey": "material",
  "descriptionKey": "materialDesc",
  "searchKeys": ["material", "materialDesc"]
}`;

const remoteMaterials = Array.from({ length: 12 }, (_, index) => {
  const serial = String(index + 1).padStart(2, "0");
  return {
    material: `MAT-${serial}`,
    materialDesc: index % 2 === 0 ? "铝合金外壳" : "控制主板",
  };
});

let restoreMaterials: (() => void) | undefined;

function mockMaterials() {
  if (restoreMaterials) {
    return restoreMaterials;
  }
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.includes("/materials/query")) {
      return original(input, init);
    }
    const body = init?.body ? (JSON.parse(String(init.body)) as { material?: string }) : {};
    const material = String(body.material ?? "").trim().toLowerCase();
    const list = remoteMaterials.filter((item) => !material || item.material.toLowerCase().includes(material));
    return new Response(
      JSON.stringify({ code: 0, data: { list, total: list.length } }),
      { headers: { "Content-Type": "application/json" } },
    );
  };
  restoreMaterials = () => {
    window.fetch = original;
    restoreMaterials = undefined;
  };
  return restoreMaterials;
}

type SelectArgs = {
  name: string;
  label: string;
  options?: FieldOption[];
  optionsSource?: RemoteSource;
  multiple?: boolean;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  width?: number;
  onChange: (values: Record<string, unknown>) => void;
};

function Playground(args: SelectArgs) {
  mockMaterials();
  useEffect(() => mockMaterials(), []);
  return (
    <Form onValuesChange={(_, values) => args.onChange(values)} style={{ maxWidth: 360 }}>
      <Select
        name={args.name}
        label={args.label}
        options={args.options}
        optionsSource={args.optionsSource}
        multiple={args.multiple}
        disabled={args.disabled}
        required={args.required}
        placeholder={args.placeholder}
        width={args.width}
      />
    </Form>
  );
}

const meta = {
  title: "Fields/Select",
  args: {
    name: "status",
    label: "状态",
    options,
    multiple: false,
    disabled: false,
    required: false,
    placeholder: "请选择",
    onChange: fn(),
  },
  argTypes: {
    name: { description: "表单字段名，提交时作为键。", control: "text" },
    label: { description: "控件左侧或上方的标签。", control: "text" },
    options: {
      description: "手动选项。每项包含 value、label，可选 description。配置了 optionsSource 时，接口返回前先用这份数据。",
      control: "object",
    },
    optionsSource: {
      description: `远程选项。url 必填；method 为 GET 或 POST；listKey 是列表路径；valueKey、labelKey、descriptionKey 分别取选项的值、名称和描述。searchKeys 是可搜索的请求参数，输入关键字时写到与 labelKey 相同的项。打开下拉时才请求，Select 一次取出当前返回的列表。标准格式：${optionsSourceExample}`,
      control: "object",
    },
    multiple: { description: "打开后可以选多项，值为字符串数组。", control: "boolean" },
    disabled: { description: "禁用后不能打开面板。", control: "boolean" },
    required: { description: "提交时校验必须选择。", control: "boolean" },
    placeholder: { description: "未选择时显示的提示文字。", control: "text" },
    width: { description: "控件宽度，单位像素。不填时占满可用宽度。", control: "number" },
    onChange: { control: false, table: { disable: true } },
  },
  render: (args) => <Playground {...args} />,
} satisfies Meta<SelectArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Multiple: Story = {
  args: { multiple: true, label: "状态（多选）" },
};
