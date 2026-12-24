import type { Meta, StoryObj } from "@storybook/react-vite";
import { sampleProductPage } from "../../fixtures/product-page";
import { SchemaPage } from "./SchemaPage";

const meta = {
  title: "Components/Page",
  component: SchemaPage,
  argTypes: {
    spec: {
      control: "object",
      description: "页面规格。root 是根节点 id，elements 是组件字典，每个组件包含 id、type、props、children。",
    },
  },
} satisfies Meta<typeof SchemaPage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const ProductPage: Story = {
  args: {
    spec: sampleProductPage,
  },
};
