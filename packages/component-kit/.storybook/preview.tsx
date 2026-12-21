import type { Preview } from "@storybook/react-vite";
import { ComponentKitProvider } from "../src";

const preview: Preview = {
  decorators: [
    (Story) => (
      <ComponentKitProvider>
        <Story />
      </ComponentKitProvider>
    ),
  ],
  parameters: {
    layout: "padded",
    controls: { expanded: true },
  },
};

export default preview;
