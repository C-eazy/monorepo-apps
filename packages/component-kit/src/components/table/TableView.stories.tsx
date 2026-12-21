import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { sampleTable, sampleTableRecords } from "../../fixtures/product-page";
import { renderProps } from "../../storybook/render-props";
import { TableView } from "./TableView";

const meta = {
  title: "Components/Table",
  args: {
    ...sampleTable.props,
    total: 24,
    records: sampleTableRecords,
    loading: false,
    onPageChange: fn(),
    onRefresh: fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 800));
    }),
  },
  render: renderProps(TableView, sampleTable),
} satisfies Meta<
  typeof sampleTable.props & {
    total: number;
    records: Record<string, unknown>[];
    loading: boolean;
    onPageChange: (page: number, pageSize: number) => void;
    onRefresh: () => void | Promise<void>;
  }
>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
