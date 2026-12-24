import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { sampleSearchBar } from "../../fixtures/product-page";
import { renderProps } from "../../storybook/render-props";
import { SearchBar } from "./SearchBar";

const meta = {
  title: "Components/SearchBar",
  args: {
    ...sampleSearchBar.props,
    onSearch: fn(),
    onChange: fn(),
  },
  argTypes: {
    title: { control: "text", description: "搜索栏标题。" },
    description: { control: "text", description: "标题下方的说明。" },
    layout: {
      control: "select",
      options: ["inline", "vertical"],
      description: "inline 时标签和控件在同一行，vertical 时标签在控件上方。",
    },
    fields: {
      control: "object",
      description:
        "搜索字段。每项包含 name、label、type。type 可以是 input、select、resizeSelect、date。可选 placeholder、defaultValue、width、disabled、multiple、outputKey、picker、options、optionsSource。outputKey 是查询时提交的参数名，单选默认字段名，多选默认字段名加 List。",
    },
    onSearch: { control: false, table: { disable: true } },
    onChange: { control: false, table: { disable: true } },
  },
  render: renderProps(SearchBar, sampleSearchBar),
} satisfies Meta<
  typeof sampleSearchBar.props & {
    onSearch: (values: Record<string, unknown>) => void;
    onChange: (values: Record<string, unknown>) => void;
  }
>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
