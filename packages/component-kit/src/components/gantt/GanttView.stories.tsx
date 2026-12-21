import type { Meta, StoryObj } from "@storybook/react-vite";
import { sampleGantt, sampleGanttLinks, sampleGanttRecords } from "../../fixtures/product-page";
import { renderProps } from "../../storybook/render-props";
import { GanttView } from "./GanttView";

const meta = {
  title: "Components/Gantt",
  args: {
    ...sampleGantt.props,
    records: sampleGanttRecords,
    links: sampleGanttLinks,
  },
  render: renderProps(GanttView, sampleGantt),
} satisfies Meta<
  typeof sampleGantt.props & {
    records: Record<string, unknown>[];
    links: typeof sampleGanttLinks;
  }
>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
