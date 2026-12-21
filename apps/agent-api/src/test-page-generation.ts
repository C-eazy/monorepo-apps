import { generateAndRepairPageSchema } from "./mastra/agents/page-designer-agent";

async function main() {
  const result = await generateAndRepairPageSchema(
    `
    创建一个用户管理页面。

    页面要求：
    1. 顶部有用户名和状态搜索条件。
    2. 有搜索和重置按钮。
    3. 有新增用户按钮。
    4. 用户列表包含用户名、手机号、
       用户状态和创建时间。
    5. 支持分页。
    `,
    {
      requiredComponentTypes: ["SearchBar", "Table", "Button"],
    },
  );

  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error("页面生成失败：", error);
  process.exitCode = 1;
});
