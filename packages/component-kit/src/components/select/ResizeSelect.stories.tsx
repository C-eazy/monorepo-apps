import type { FieldOption, RemoteSource } from "@ai-admin/page-schema";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Form } from "antd";
import { useEffect } from "react";
import { fn } from "storybook/test";
import { ResizeSelect } from "./ResizeSelect";

const options: FieldOption[] = [
  { value: "keyboard", label: "链宇键盘", description: "办公外设" },
  { value: "mouse", label: "链宇鼠标", description: "办公外设" },
  { value: "headset", label: "链宇耳机", description: "音频设备" },
];

const remoteMaterials = Array.from({ length: 25 }, (_, index) => {
  const serial = String(index + 1).padStart(2, "0");
  return {
    material: `MAT-${serial}`,
    materialDesc: index % 2 === 0 ? "铝合金外壳" : "控制主板",
  };
});

const exampleOptionsSource: RemoteSource = {
  url: "/materials/query",
  method: "POST",
  listKey: "data.list",
  valueKey: "material",
  labelKey: "material",
  descriptionKey: "materialDesc",
  searchKeys: ["material", "materialDesc"],
  params: {
    useFieldList: ["material", "materialDesc"],
  },
};

const optionsSourceExample = `{
  "url": "/materials/query",
  "method": "POST",
  "listKey": "data.list",
  "valueKey": "material",
  "labelKey": "material",
  "descriptionKey": "materialDesc",
  "searchKeys": ["material", "materialDesc"],
  "params": {
    "useFieldList": ["material", "materialDesc"]
  }
}`;

let restorePagedMaterials: (() => void) | undefined;

function mockPagedMaterials() {
  if (restorePagedMaterials) {
    return restorePagedMaterials;
  }
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.includes("/materials/query")) {
      return original(input, init);
    }
    const body = init?.body
      ? (JSON.parse(String(init.body)) as { page?: number; pageSize?: number; material?: string; materialDesc?: string })
      : {};
    const page = Math.max(1, Number(body.page ?? 1) || 1);
    const pageSize = Math.max(1, Number(body.pageSize ?? 10) || 10);
    const material = String(body.material ?? "").trim().toLowerCase();
    const materialDesc = String(body.materialDesc ?? "").trim().toLowerCase();
    const matched = remoteMaterials.filter(
      (item) =>
        (!material || item.material.toLowerCase().includes(material)) &&
        (!materialDesc || item.materialDesc.toLowerCase().includes(materialDesc)),
    );
    const start = (page - 1) * pageSize;
    return new Response(
      JSON.stringify({
        code: 0,
        data: {
          list: matched.slice(start, start + pageSize),
          total: matched.length,
          page,
          pageSize,
        },
      }),
      { headers: { "Content-Type": "application/json" } },
    );
  };
  restorePagedMaterials = () => {
    window.fetch = original;
    restorePagedMaterials = undefined;
  };
  return restorePagedMaterials;
}

type ResizeSelectArgs = {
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

function Playground(args: ResizeSelectArgs) {
  mockPagedMaterials();
  useEffect(() => mockPagedMaterials(), []);
  return (
    <Form onValuesChange={(_, values) => args.onChange(values)} style={{ maxWidth: 360 }}>
      <ResizeSelect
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
  title: "Fields/ResizeSelect",
  args: {
    name: "product",
    label: "商品",
    options,
    multiple: false,
    disabled: false,
    required: false,
    placeholder: "请选择",
    optionsSource: exampleOptionsSource,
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
      description: `远程选项。url 必填；method 为 GET 或 POST；listKey 是列表路径；valueKey、labelKey、descriptionKey 分别取选项的值、名称和描述。searchKeys 是可搜索的请求参数，名称搜索写到与 labelKey 相同的项，描述搜索写到与 descriptionKey 相同的项。params 是固定请求参数。打开下拉时才请求，并带上 page、pageSize，每页 10 条，列表滚到底继续加载下一页。标准格式：${optionsSourceExample}`,
      control: "object",
    },
    multiple: { description: "打开后可以选多项，值为字符串数组。", control: "boolean" },
    disabled: { description: "禁用后不能打开面板。", control: "boolean" },
    required: { description: "提交时校验必须选择。", control: "boolean" },
    placeholder: { description: "未选择时显示的提示文字。", control: "text" },
    width: { description: "控件宽度，单位像素。不填时占满可用宽度。", control: "number" },
    onChange: { control: false, table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        component:
          "双列选择。面板可拖动调整大小，名称和描述分两列显示。本地选项一次展示全部；远程选项按页加载，每页 10 条，滚动到底加载下一页。搜索名称和搜索描述会按配置的请求参数重新查询。",
      },
    },
  },
  render: (args) => <Playground {...args} />,
} satisfies Meta<ResizeSelectArgs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Multiple: Story = {
  args: { multiple: true, label: "商品（多选）" },
};

export const RemoteOptions: Story = {
  args: {
    name: "material",
    label: "物料",
    options: [],
    optionsSource: exampleOptionsSource,
  },
};
