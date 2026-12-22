import type { CardProps, FlowProps, GridProps, StackProps, TabsProps } from "@ai-admin/page-schema";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Heading } from "../heading/Heading";
import {
  Card as CardLayout,
  Column as ColumnLayout,
  Grid as GridLayout,
  Row as RowLayout,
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
    columns: { control: { type: "number", min: 1, max: 6 }, name: "列数" },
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
  argTypes: { title: { control: "text", name: "标题" } },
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
    type: { control: "select", options: ["line", "card"], name: "样式" },
    size: { control: "select", options: ["small", "middle", "large"], name: "尺寸" },
    placement: {
      control: "select",
      options: ["top", "bottom", "start", "end"],
      name: "位置",
    },
    centered: { control: "boolean", name: "居中" },
  },
  render: (props) => <TabsLayout props={props} panes={tabPanes} />,
};
