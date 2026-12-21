import { componentCatalog } from "@ai-admin/page-schema";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";

export const getComponentCatalog = createTool({
  id: "get-component-catalog",
  description:
    "查询 AI Admin Agent Studio 当前支持的前端组件类型。当用户询问组件列表、组件能力或可用组件时调用。",
  inputSchema: z.object({
    keyword: z.string().optional().describe("组件类型关键词，例如 Table、Button"),
  }),
  execute: async ({ keyword }) => {
    const result = keyword
      ? componentCatalog.filter((item) =>
          item.type.toLowerCase().includes(keyword.toLowerCase()),
        )
      : componentCatalog;
    return {
      total: result.length,
      components: result,
    };
  },
});
