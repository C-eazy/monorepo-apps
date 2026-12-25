import { Agent } from "@mastra/core/agent";
import { getComponentCatalog } from "../tools/component-catalog";
import { getComponentDetail } from "../tools/component-detail";
import { PageSchema, type PageSchemaType } from "../schemas/page-schema";

import {
  validatePageBusinessRules,
  type PageValidationIssue,
} from "../validators/page-validator";

const MAX_REPAIR_ATTEMPTS = 3;

const COMPONENT_TEMPLATES: Record<string, unknown> = {
  Button: {
    id: "1b6e0a44-9c28-4f71-a5d3-8e2c7b0d4a16",
    type: "Button",
    props: {
      title: "新增用户",
      description: "打开新增用户表单",
      action: "create",
    },
    children: [],
  },
  Table: {
    id: "2c7f1b55-0d39-4a82-b6e4-9f3d8c1e5b27",
    type: "Table",
    props: {
      title: "用户列表",
      description: "展示用户数据",
      columns: [
        { title: "用户名", dataIndex: "username", widget: "input" },
        { title: "手机号", dataIndex: "phone", widget: "input" },
        { title: "用户状态", dataIndex: "status", widget: "input" },
        { title: "创建时间", dataIndex: "createdAt", formatter: "datetime" },
      ],
      pagination: true,
      inlineEdit: true,
      rowSelection: "checkbox",
    },
    children: ["7a1c2d33-4e5f-6789-abcd-ef0123456789"],
  },
  Toolbar: {
    id: "7a1c2d33-4e5f-6789-abcd-ef0123456789",
    type: "Toolbar",
    props: { align: "start", gap: 8 },
    children: [
      "8b2d3e44-5f60-789a-bcde-f01234567890",
      "9c3e4f55-6071-89ab-cdef-012345678901",
      "0d4f5066-7182-9abc-def0-123456789012",
    ],
  },
  SearchBar: {
    id: "3d8a2c66-1e4a-4b93-c7f5-0a4e9d2f6c38",
    type: "SearchBar",
    props: {
      title: "用户搜索",
      description: "按用户名和状态筛选",
      layout: "inline",
      fields: [
        { name: "username", label: "用户名", type: "input" },
        {
          name: "status",
          label: "状态",
          type: "select",
          options: [
            { value: "on", label: "上架" },
            { value: "off", label: "下架" },
          ],
        },
      ],
    },
    children: [],
  },
};

interface GeneratePageOptions {
  requiredComponentTypes: string[];
}

function buildRepairPrompt(
  userRequirement: string,
  candidate: unknown,
  issues: PageValidationIssue[],
  requiredComponentTypes: string[],
) {
  const missingTypes = requiredComponentTypes.filter((type) =>
    issues.some((issue) => {
      if (issue.code === "MISSING_COMPONENT") {
        return issue.message.includes(`type 为 ${type}`);
      }

      return (
        issue.code === "WRONG_COMPONENT_TYPE" &&
        issue.message.includes(`应改为 ${type}`)
      );
    }),
  );
  const templates = missingTypes
    .map((type) => COMPONENT_TEMPLATES[type])
    .filter((template) => template !== undefined);

  return `
你正在修改一份已经生成的页面 JSON，不是重新设计页面。

原始用户需求：
${userRequirement}

当前页面 JSON：
${JSON.stringify(candidate, null, 2)}

校验错误：
${JSON.stringify(issues, null, 2)}

必须补进 elements 的组件模板：
${JSON.stringify(templates, null, 2)}

修改规则：
1. 以当前 Spec 为底稿，保留已经正确的节点。
2. 保留 root、elements，以及已有的 source、state。每个组件 id 使用 UUID，elements 的 key 必须等于这个 id。子节点只写 id 数组。
3. 缺少的 type 按模板追加为一个新节点，并把这个 id 放进根布局节点的 children。每个节点都要带 children，叶子节点写 []。
4. 如果某个节点的 id 或标题像按钮、表格、搜索栏，但 type 不对，只改这个节点的 type 和 props。
5. 不要使用 header、content、footer、parentId。
6. 不要调用工具，不要删掉已有的正确节点。
`;
}

export async function generateAndRepairPageSchema(
  userRequirement: string,
  options: GeneratePageOptions,
): Promise<PageSchemaType> {
  let candidate: unknown = null;
  let lastIssues: PageValidationIssue[] = [];

  // 第 0 次是初始生成，之后最多修复 3 次
  for (let attempt = 0; attempt <= MAX_REPAIR_ATTEMPTS; attempt++) {
    console.log(`\n========== 第 ${attempt + 1} 次生成/修复 ==========`);

    let prompt = userRequirement;

    // 如果不是第一次，说明上一次校验失败
    if (attempt > 0) {
      prompt = buildRepairPrompt(
        userRequirement,
        candidate,
        lastIssues,
        options.requiredComponentTypes,
      );
    }

    // 1. 调用 Agent 生成或修复。修复时不再调用工具，避免整页被重新设计。
    const result = await pageDesignerAgent.generate(prompt, {
      maxSteps: attempt === 0 ? 5 : 2,
      ...(attempt > 0 ? { toolChoice: "none" as const } : {}),
      structuredOutput: {
        schema: PageSchema,
      },
    });

    candidate = result.object;

    // 2. 结构校验
    const schemaResult = PageSchema.safeParse(candidate);

    if (!schemaResult.success) {
      lastIssues = schemaResult.error.issues.map((issue) => ({
        code: "SCHEMA_VALIDATION_ERROR",
        message: `${issue.path.join(".")}: ${issue.message}`,
      }));

      console.error("结构校验失败：", lastIssues);
    } else {
      console.log(
        "当前节点：",
        Object.entries(schemaResult.data.elements)
          .map(([id, item]) => `${id}:${item.type}`)
          .join(", ") || "空",
      );

      // 3. 业务校验
      const businessIssues = validatePageBusinessRules(
        schemaResult.data,
        options,
      );

      if (businessIssues.length === 0) {
        console.log("页面校验成功！");

        return schemaResult.data;
      }

      lastIssues = businessIssues;

      console.error("业务校验失败：", lastIssues);
    }

    // 4. 达到最大修复次数
    if (attempt === MAX_REPAIR_ATTEMPTS) {
      break;
    }

    console.log(`发现 ${lastIssues.length} 个问题，准备让 Agent 自动修复...`);
  }

  throw new Error(
    `页面生成失败，自动修复 ${MAX_REPAIR_ATTEMPTS} 次后仍未通过校验：${JSON.stringify(lastIssues)}`,
  );
}

export const pageDesignerAgent = new Agent({
  id: "page-designer-agent",

  name: "Page Designer Agent",

  instructions: `
你是一个专业的后台管理系统页面设计 Agent。

你的任务是根据用户需求生成页面 Spec。

Spec 的形状是 { root, elements, source?, state? }。
state 是页面共享变量，按名称存成对象，例如 { "overview": {}, "mode": "edit" }。读取用 page.state.overview。没有共享数据时不要输出 state。
每个组件自身有唯一 id，使用 UUID，例如 "6f1c2a40-7b51-4d1e-9a33-1c0a8e5d4b21"。elements 用这个 id 做 key，节点对象里也写同一个 id。
每个节点都有 id、type、props、children。children 只放子组件的 id，不要嵌套整棵树。叶子节点的 children 写空数组 []。
不要输出 header、content、footer、parentId。

必须遵守以下规则：

1. 用户要求创建管理列表页面时，
   必须先查询组件目录。

2. 必须根据用户需求选择组件，
   并查询对应组件详情。

3. 根节点是 Stack。需要横排用 Row，竖排用 Column，多列用 Grid，分组用 Card，上下或左右两块面板用 Split。一块区域单独接接口时用 Service。标题用 Heading，搜索用 SearchBar，列表用 Table，操作用 Button。Toolbar 只能放在 Table 或 TreeTable 里，显示在标题行左侧，子节点只能是 Button。Split 必须正好两个子节点，通常是两个 Column，不能放进工具栏或表格。

4. 如果用户要求搜索功能，必须生成 SearchBar。

5. 如果用户要求数据列表，必须生成 Table。表格默认 inlineEdit 为 true。需要行内编辑的列用 input、select、date 或 switch。rowSelection 默认 checkbox，改动的行和新增的行会自动勾上，保存只提交勾选行里已修改的部分。改过的单元格左上角显示红色角标。表格 source 是列表接口。apis.create、apis.update、apis.remove、apis.export、apis.import 分别是新增、修改、删除、导出、导入接口。知道资源地址时一并写上，例如列表 "/api/supplyCenters/query" 对应新增 POST "/api/supplyCenters"、修改 PUT "/api/supplyCenters"、删除 DELETE "/api/supplyCenters"、导出 POST "/api/supplyCenters/export"、导入 POST "/api/supplyCenters/import"。

6. 如果用户要求新增、删除、导入、导出、保存，把对应 Button 放进表格的 Toolbar。action 分别用 add、remove、import、export、save。新增用 variant primary，其余用 default。未绑点击事件时，这些 action 会走表格默认行为，接口配在表格 apis 上，不配在按钮上。特殊逻辑再给按钮绑点击事件，绑定后只跑自定义流程。其他操作按钮仍要生成，并按需要绑事件。

7. 如果用户要求上下主从表、父子表，或一张表按另一张表当前行过滤，父表和每张子表都要生成。上下主从表用 Split，direction 为 vertical，上面板放父表搜索和父表，下面板放子表。子表写 parentLink.table 为父表 id，parentLink.filters 写子表参数 param 和父表字段 field。一张父表可以带多张子表；多张子表分开放进下面板 Tabs 的不同页签，每个页签里的搜索栏和子表放进同一个 Service。不要用页面加载事件去读父表行再查子表。

8. 不允许遗漏用户明确要求的组件。

9. 最终只输出符合 Spec 的对象。
`,
  model: "siliconflow-cn/deepseek-ai/DeepSeek-V3.2",
  tools: {
    getComponentCatalog,
    getComponentDetail,
  },
});

export async function generatePageSchema(
  userRequirement: string,
  options: GeneratePageOptions,
): Promise<PageSchemaType> {
  const result = await pageDesignerAgent.generate(userRequirement, {
    maxSteps: 5,

    structuredOutput: {
      schema: PageSchema,
    },
  });
  console.log("Agent 原始结果：");
  console.dir(result.object, { depth: null });
  const validatedSchema = PageSchema.parse(result.object);
  const issues = validatePageBusinessRules(validatedSchema, options);

  if (issues.length > 0) {
    throw new Error(issues.map((issue) => issue.message).join("\n"));
  }

  return validatedSchema;
}
