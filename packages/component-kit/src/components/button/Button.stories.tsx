import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { sampleButton } from "../../fixtures/product-page";
import { renderProps } from "../../storybook/render-props";
import { Button } from "./Button";

const meta = {
  title: "Components/Button",
  args: {
    ...sampleButton.props,
    disabled: false,
    loading: false,
    variant: "primary" as const,
    size: "middle" as const,
    onAction: fn(),
  },
  argTypes: {
    title: { control: "text", description: "按钮上显示的文字。" },
    description: { control: "text", description: "悬停时显示的说明。" },
    action: { control: "text", description: "点击后交给事件流的动作名。" },
    disabled: { control: "boolean", description: "禁用后不能点击。" },
    loading: { control: "boolean", description: "打开后显示加载状态，不能再次点击。" },
    variant: {
      control: "select",
      options: ["primary", "default", "link"],
      description: "按钮样式。primary 为主按钮，default 为次按钮，link 为链接按钮。",
    },
    size: {
      control: "select",
      options: ["small", "middle", "large"],
      description: "按钮尺寸。",
    },
    onAction: { control: false, table: { disable: true } },
  },
  render: renderProps(Button, sampleButton),
} satisfies Meta<
  typeof sampleButton.props & {
    disabled: boolean;
    loading: boolean;
    variant: "primary" | "default" | "link";
    size: "small" | "middle" | "large";
    onAction: (action: string) => void | Promise<unknown>;
  }
>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
