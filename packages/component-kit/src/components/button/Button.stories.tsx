import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { sampleButton } from "../../fixtures/product-page";
import { renderProps } from "../../storybook/render-props";
import { Button } from "./Button";

const meta = {
  title: "Components/Button",
  args: {
    ...sampleButton.props,
    onAction: fn(),
  },
  render: renderProps(Button, sampleButton),
} satisfies Meta<
  typeof sampleButton.props & {
    onAction: (action: string) => void | Promise<unknown>;
  }
>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
