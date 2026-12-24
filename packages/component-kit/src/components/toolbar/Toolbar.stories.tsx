import type { ToolbarProps } from "@ai-admin/page-schema";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Button } from "../button/Button";
import { Toolbar } from "./Toolbar";

type ToolbarButton = {
  title: string;
  description: string;
  action: string;
  variant?: "primary" | "default" | "link";
  size?: "small" | "middle" | "large";
  disabled?: boolean;
};

type ToolbarStoryArgs = ToolbarProps & {
  buttons: ToolbarButton[];
  onAction: (action: string) => void;
};

const defaultButtons: ToolbarButton[] = [
  { title: "新增", description: "插入一行", action: "add", variant: "primary", size: "small" },
  { title: "删除", description: "删除选中行", action: "remove", variant: "default", size: "small" },
  { title: "导入", description: "导入 CSV 到当前列表", action: "import", variant: "default", size: "small" },
  { title: "导出", description: "导出当前列表", action: "export", variant: "default", size: "small" },
  { title: "保存", description: "校验并保存当前列表", action: "save", variant: "default", size: "small" },
];

const meta: Meta<ToolbarStoryArgs> = {
  title: "Components/Toolbar",
  args: {
    align: "start",
    gap: 8,
    buttons: defaultButtons,
    onAction: fn(),
  },
  argTypes: {
    align: {
      control: "select",
      options: ["start", "center", "end"],
      description: "按钮对齐：start、center、end。",
    },
    gap: { control: { type: "number", min: 0 }, description: "按钮间距，单位像素。" },
    buttons: {
      control: "object",
      description:
        "工具栏按钮。每项包含 title、description、action，可选 variant（primary、default、link）、size（small、middle、large）、disabled。",
    },
    onAction: { control: false, table: { disable: true } },
  },
  render: ({ align, gap, buttons, onAction }) => (
    <Toolbar props={{ align, gap }}>
      {buttons.map((button) => (
        <Button
          key={button.action}
          size={button.size ?? "small"}
          variant={button.variant ?? "default"}
          disabled={button.disabled}
          props={{ title: button.title, description: button.description, action: button.action }}
          onAction={onAction}
        />
      ))}
    </Toolbar>
  ),
};

export default meta;

type Story = StoryObj<ToolbarStoryArgs>;

export const Default: Story = {};

export const AlignEnd: Story = {
  args: {
    align: "end",
  },
};
