import type { Meta, StoryObj } from "@storybook/react-vite";
import { Heading } from "./Heading";

const meta = {
  title: "Components/Heading",
  args: {
    title: "商品管理",
    description: "管理商品信息",
  },
  render: (props) => <Heading props={props} />,
} satisfies Meta<{ title: string; description: string }>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
