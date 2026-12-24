import type { Meta, StoryObj } from "@storybook/react-vite";
import { Heading } from "./Heading";

const meta = {
  title: "Components/Heading",
  args: {
    title: "商品管理",
    description: "管理商品信息",
  },
  argTypes: {
    title: { control: "text", description: "标题文字。" },
    description: { control: "text", description: "标题下方的说明。为空时不显示。" },
  },
  render: (props) => <Heading props={props} />,
} satisfies Meta<{ title: string; description: string }>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
