import type { GanttProps } from "@ai-admin/page-schema";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { sampleGantt, sampleGanttLinks, sampleGanttRecords } from "../../fixtures/product-page";
import { Gantt } from "./Gantt";

const ganttProps = {
  ...sampleGantt.props,
  tableWidth: 360,
} satisfies GanttProps;

const meta = {
  title: "Components/Gantt",
  args: {
    ...ganttProps,
    records: sampleGanttRecords,
    links: sampleGanttLinks,
  },
  argTypes: {
    title: { control: "text", description: "甘特图标题。" },
    description: { control: "text", description: "标题下方的说明。" },
    columns: { control: "object", description: "左侧表格列，字段与表格列相同。" },
    startField: { control: "text", description: "行数据里开始日期的字段名。" },
    endField: { control: "text", description: "行数据里结束日期的字段名。" },
    progressField: { control: "text", description: "行数据里进度的字段名，值为 0 到 100。" },
    scale: {
      control: "select",
      options: ["day", "week", "month"],
      description: "时间刻度。day 按天，week 按周，month 按月。",
    },
    tableWidth: { control: { type: "number", min: 160, max: 800 }, description: "左侧任务表宽度，单位像素。不填时按内容自适应。" },
    height: { control: { type: "number", min: 240, max: 800 }, description: "甘特图高度，单位像素。" },
    showProgress: { control: "boolean", description: "是否在任务条上显示进度。" },
    showToday: { control: "boolean", description: "是否标出今天。" },
    records: { control: "object", description: "任务数据。子任务放在 children 里。" },
    links: { control: "object", description: "任务依赖。每项包含 from 和 to，对应任务 id。" },
  },
  render: ({ records, links, ...props }) => <Gantt props={props} records={records} links={links} />,
} satisfies Meta<
  GanttProps & {
    records: Record<string, unknown>[];
    links: typeof sampleGanttLinks;
  }
>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
