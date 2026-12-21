import { componentCatalog, componentTypes } from "@ai-admin/page-schema";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";

const catalogByType = Object.fromEntries(
  componentCatalog.map((item) => [item.type, item]),
);

export const getComponentDetail = createTool({
  id: "get-component-detail",
  description:
    "查询指定前端组件的详细能力、支持的功能和必填属性。用户需要了解组件详情时调用。",
  inputSchema: z.object({
    componentTypes: z
      .array(z.enum(componentTypes))
      .min(1)
      .describe("需要查询详情的组件类型"),
  }),
  execute: async ({ componentTypes: requestedTypes }) => {
    return {
      components: requestedTypes.map((type) => catalogByType[type]),
    };
  },
});
