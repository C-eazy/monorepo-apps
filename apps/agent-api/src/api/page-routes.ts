import { registerApiRoute } from "@mastra/core/server";
import { z } from "zod";
import { generateAndRepairPageSchema } from "../mastra/agents/page-designer-agent";

const GeneratePageRequestSchema = z.object({
  requirement: z.string().min(5).max(5000),
  requiredComponentTypes: z.array(z.string()).default([]),
});

export const pageRoutes = [
  registerApiRoute("/pages/generate", {
    method: "POST",
    handler: async (c) => {
      try {
        const body = await c.req.json();
        const parsed = GeneratePageRequestSchema.safeParse(body);
        if (!parsed.success) {
          return c.json(
            {
              success: false,
              message: "请求参数不合法",
              errors: parsed.error.issues,
            },
            400,
          );
        }
        const { requirement, requiredComponentTypes } = parsed.data;
        const page = await generateAndRepairPageSchema(requirement, {
          requiredComponentTypes,
        });
        return c.json({
          success: true,
          message: "页面生成成功",
          data: {
            schema: page,
          },
        });
      } catch (error) {
        console.error("页面生成失败：", error);
        return c.json(
          {
            success: false,
            message: "页面生成失败",
          },
          500,
        );
      }
    },
  }),
];
