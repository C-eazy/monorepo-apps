import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { sampleSearchBar } from "../../fixtures/product-page";
import { renderProps } from "../../storybook/render-props";
import { SearchBarView } from "./SearchBarView";

const meta = {
  title: "Components/SearchBar",
  args: {
    ...sampleSearchBar.props,
    onSearch: fn(),
    onChange: fn(),
  },
  render: renderProps(SearchBarView, sampleSearchBar),
} satisfies Meta<
  typeof sampleSearchBar.props & {
    onSearch: (values: Record<string, unknown>) => void;
    onChange: (values: Record<string, unknown>) => void;
  }
>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
