import type { Meta, StoryObj } from "@storybook/react-vite";
import { sampleProductPage } from "../../fixtures/product-page";
import { SchemaPage } from "./SchemaPage";

const meta = {
  title: "Components/Page",
  component: SchemaPage,
} satisfies Meta<typeof SchemaPage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const ProductPage: Story = {
  args: {
    spec: sampleProductPage,
  },
};
