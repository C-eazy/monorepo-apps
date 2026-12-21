import type { CardProps, FlowProps, GridProps, StackProps, TabsProps } from "@ai-admin/page-schema";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { HeadingView } from "../heading/HeadingView";
import { CardView, ColumnView, GridView, RowView, StackView, TabView, TabsView } from "./LayoutViews";

const heading = (
  <HeadingView props={{ title: "商品管理", description: "管理商品信息" }} />
);

const meta = {
  title: "Components/Layout",
} satisfies Meta;

export default meta;

const alignControl = {
  control: "select" as const,
  options: ["start", "center", "end"],
  name: "对齐",
};

const gapControl = {
  control: { type: "number" as const, min: 0 },
  name: "间距",
};

export const Stack: StoryObj<StackProps> = {
  args: { direction: "vertical", align: "start", gap: 16 },
  argTypes: {
    direction: { control: "select", options: ["vertical", "horizontal"], name: "方向" },
    align: alignControl,
    gap: gapControl,
  },
  render: (props) => (
    <StackView props={props}>
      {heading}
      {heading}
    </StackView>
  ),
};

export const Row: StoryObj<FlowProps> = {
  args: { align: "start", gap: 12 },
  argTypes: { align: alignControl, gap: gapControl },
  render: (props) => (
    <RowView props={props}>
      {heading}
      {heading}
    </RowView>
  ),
};

export const Column: StoryObj<FlowProps> = {
  args: { align: "start", gap: 16 },
  argTypes: { align: alignControl, gap: gapControl },
  render: (props) => (
    <ColumnView props={props}>
      {heading}
      {heading}
    </ColumnView>
  ),
};

export const Grid: StoryObj<GridProps> = {
  args: { columns: 2, gap: 16 },
  argTypes: {
    columns: { control: { type: "number", min: 1, max: 6 }, name: "列数" },
    gap: gapControl,
  },
  render: (props) => (
    <GridView props={props}>
      {heading}
      {heading}
    </GridView>
  ),
};

export const Card: StoryObj<CardProps> = {
  args: { title: "卡片" },
  argTypes: { title: { control: "text", name: "标题" } },
  render: (props) => <CardView props={props}>{heading}</CardView>,
};

const tabPanes = [
  {
    key: "basic",
    title: "基础属性",
    content: <TabView>{heading}</TabView>,
  },
  {
    key: "batch",
    title: "属性批量维护",
    content: (
      <TabView>
        <HeadingView props={{ title: "批量维护", description: "这一页单独放内容" }} />
      </TabView>
    ),
  },
];

export const Tabs: StoryObj<TabsProps> = {
  args: {
    type: "line",
    size: "middle",
    placement: "top",
    centered: false,
  },
  argTypes: {
    type: { control: "select", options: ["line", "card"], name: "样式" },
    size: { control: "select", options: ["small", "middle", "large"], name: "尺寸" },
    placement: {
      control: "select",
      options: ["top", "bottom", "start", "end"],
      name: "位置",
    },
    centered: { control: "boolean", name: "居中" },
  },
  render: (props) => <TabsView props={props} panes={tabPanes} />,
};
