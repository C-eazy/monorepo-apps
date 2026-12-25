import type { CardProps, FlowProps, GridProps, SplitProps, StackProps, TabsProps } from "@ai-admin/page-schema";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Heading } from "../heading/Heading";
import {
  Card as CardLayout,
  Column as ColumnLayout,
  Grid as GridLayout,
  Row as RowLayout,
  Split as SplitLayout,
  Stack as StackLayout,
  Tab,
  Tabs as TabsLayout,
} from "./Layout";

const heading = (
  <Heading props={{ title: "商品管理", description: "管理商品信息" }} />
);

const meta = {
  title: "Components/Layout",
} satisfies Meta;

export default meta;

const alignControl = {
  control: "select" as const,
  options: ["start", "center", "end"],
  description: "子项在交叉轴上的对齐方式：start、center、end。",
};

const gapControl = {
  control: { type: "number" as const, min: 0 },
  description: "子项之间的间距，单位像素。",
};

export const Stack: StoryObj<StackProps> = {
  args: { direction: "vertical", align: "start", gap: 16 },
  argTypes: {
    direction: {
      control: "select",
      options: ["vertical", "horizontal"],
      description: "排列方向。vertical 纵向，horizontal 横向。",
    },
    align: alignControl,
    gap: gapControl,
  },
  render: (props) => (
    <StackLayout props={props}>
      {heading}
      {heading}
    </StackLayout>
  ),
};

export const Row: StoryObj<FlowProps> = {
  args: { align: "start", gap: 12 },
  argTypes: { align: alignControl, gap: gapControl },
  render: (props) => (
    <RowLayout props={props}>
      {heading}
      {heading}
    </RowLayout>
  ),
};

export const Column: StoryObj<FlowProps> = {
  args: { align: "start", gap: 16 },
  argTypes: { align: alignControl, gap: gapControl },
  render: (props) => (
    <ColumnLayout props={props}>
      {heading}
      {heading}
    </ColumnLayout>
  ),
};

export const Grid: StoryObj<GridProps> = {
  args: { columns: 2, gap: 16 },
  argTypes: {
    columns: { control: { type: "number", min: 1, max: 6 }, description: "一行放几列，范围 1 到 6。" },
    gap: gapControl,
  },
  render: (props) => (
    <GridLayout props={props}>
      {heading}
      {heading}
    </GridLayout>
  ),
};

export const Card: StoryObj<CardProps> = {
  args: { title: "卡片" },
  argTypes: { title: { control: "text", description: "卡片标题。" } },
  render: (props) => <CardLayout props={props}>{heading}</CardLayout>,
};

const tabPanes = [
  {
    key: "basic",
    title: "基础属性",
    content: <Tab>{heading}</Tab>,
  },
  {
    key: "batch",
    title: "属性批量维护",
    content: (
      <Tab>
        <Heading props={{ title: "批量维护", description: "这一页单独放内容" }} />
      </Tab>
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
    type: { control: "select", options: ["line", "card"], description: "页签样式。line 为下划线，card 为卡片。" },
    size: { control: "select", options: ["small", "middle", "large"], description: "页签尺寸。" },
    placement: {
      control: "select",
      options: ["top", "bottom", "start", "end"],
      description: "页签位置。top、bottom 在上下，start、end 在左右。",
    },
    centered: { control: "boolean", description: "页签是否居中。" },
  },
  render: (props) => <TabsLayout props={props} panes={tabPanes} />,
};

function SplitPaneContent({ title, description }: { title: string; description: string }) {
  return (
    <div
      style={{
        height: "100%",
        overflow: "auto",
        padding: 12,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <Heading props={{ title, description }} />
      {Array.from({ length: 8 }, (_, index) => (
        <div
          key={index}
          style={{
            padding: 12,
            border: "1px solid #f0f0f0",
            borderRadius: 8,
            background: "#fafafa",
          }}
        >
          {title} 内容 {index + 1}
        </div>
      ))}
    </div>
  );
}

export const Split: StoryObj<SplitProps> = {
  args: { direction: "vertical", ratio: 50 },
  argTypes: {
    direction: {
      control: "select",
      options: ["vertical", "horizontal"],
      description: "分栏方向。vertical 上下分栏，horizontal 左右分栏。",
    },
    ratio: {
      control: { type: "number", min: 20, max: 80 },
      description: "第一块面板占比，范围 20 到 80。拖中间分隔条只改当前预览。",
    },
  },
  render: (props) => {
    const horizontal = props.direction === "horizontal";
    return (
      <SplitLayout props={props}>
        <SplitPaneContent
          title={horizontal ? "左面板" : "上面板"}
          description="第一块面板。内容超出时在面板内滚动。"
        />
        <SplitPaneContent
          title={horizontal ? "右面板" : "下面板"}
          description="第二块面板。拖中间分隔条改比例。"
        />
      </SplitLayout>
    );
  },
};
