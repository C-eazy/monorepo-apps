import { z } from "zod";

export const bindingTriggers = ["click", "cellClick", "cellDblClick", "select", "search", "reset", "change", "load"] as const;
export const eventTriggers = bindingTriggers;
export const conditionOps = ["present", "blank", "eq", "neq"] as const;

export const triggerLabels: Record<(typeof eventTriggers)[number], string> = {
  click: "点击",
  cellClick: "单击单元格",
  cellDblClick: "双击单元格",
  select: "勾选行",
  search: "查询",
  reset: "重置",
  change: "单元格改完",
  load: "页面加载",
};

export const conditionOpLabels: Record<(typeof conditionOps)[number], string> = {
  present: "有值",
  blank: "为空",
  eq: "等于",
  neq: "不等于",
};

export type ActionField = {
  name: string;
  label: string;
  kind: "string" | "enum";
  options?: readonly string[];
  optional?: boolean;
};

const branchOutputs = ["成功", "失败", "无数据"] as const;

export const actionCatalog = [
  {
    name: "reload",
    label: "重新加载",
    description: "按条件重新请求数据源并写回。成功、失败、无数据从不同出参往下走。空跑时不发请求",
    fields: [
      { name: "query", label: "条件", kind: "string", optional: true },
      { name: "source", label: "数据源", kind: "string", optional: true },
    ],
    outputs: branchOutputs,
  },
  {
    name: "request",
    label: "请求",
    description: "按地址、方法和请求头调用接口。填了数据源就把返回的列表写回去。成功、失败、无数据分开走",
    fields: [
      { name: "url", label: "地址", kind: "string" },
      { name: "method", label: "方法", kind: "enum", options: ["GET", "POST", "PUT", "PATCH", "DELETE"] },
      { name: "headers", label: "请求头", kind: "string", optional: true },
      { name: "body", label: "数据", kind: "string", optional: true },
      { name: "source", label: "数据源", kind: "string", optional: true },
    ],
    outputs: branchOutputs,
  },
  {
    name: "subflow",
    label: "子流程",
    description: "调用事件库里的一条流程。参数交给那条流程的触发出参，不填则沿用当前这次交互的数据",
    fields: [
      { name: "event", label: "事件", kind: "string" },
      { name: "payload", label: "参数", kind: "string", optional: true },
    ],
    outputs: ["成功", "失败"] as const,
  },
  {
    name: "setState",
    label: "写入状态",
    description: "把值写进页面状态。名称填 overview，写对象里的字段用 overview.total",
    fields: [
      { name: "path", label: "名称", kind: "string" },
      { name: "value", label: "值", kind: "string" },
    ],
    outputs: ["result"] as const,
  },
  {
    name: "confirm",
    label: "确认",
    description: "弹出确认。用户取消后，后面的节点不再执行",
    fields: [
      { name: "title", label: "标题", kind: "string" },
      { name: "content", label: "说明", kind: "string", optional: true },
    ],
    outputs: ["result"] as const,
  },
  {
    name: "open",
    label: "打开",
    description: "打开一个地址或页面",
    fields: [{ name: "url", label: "地址", kind: "string" }],
    outputs: ["result"] as const,
  },
  {
    name: "openDialog",
    label: "打开弹窗",
    description: "打开页面上配置好的弹窗。弹窗里的表格会在打开后按自己的数据源请求。",
    fields: [{ name: "dialog", label: "弹窗", kind: "string" }],
    outputs: ["result"] as const,
  },
  {
    name: "closeDialog",
    label: "关闭弹窗",
    description: "关闭指定弹窗。",
    fields: [{ name: "dialog", label: "弹窗", kind: "string" }],
    outputs: ["result"] as const,
  },
  {
    name: "fillForm",
    label: "填充表单",
    description: "把一条数据写进表单，编辑时连上行数据。数据留空就清空表单，新增前用。表单在弹窗里也可以先填再打开",
    fields: [
      { name: "form", label: "表单", kind: "string" },
      { name: "data", label: "数据", kind: "string", optional: true },
    ],
    outputs: ["result"] as const,
  },
  {
    name: "validateForm",
    label: "校验表单",
    description: "按必填等规则校验表单。通过时出参是填充时的数据加上表单里的值，连到「请求」的数据入参；没通过走失败",
    fields: [{ name: "form", label: "表单", kind: "string" }],
    outputs: ["成功", "失败"] as const,
  },
  {
    name: "validateTable",
    label: "校验表格",
    description: "按列上的必填规则校验表格当前行。通过时出参是当前列表，连到「请求」的数据入参；没通过走失败",
    fields: [{ name: "table", label: "表格", kind: "string" }],
    outputs: ["成功", "失败"] as const,
  },
  {
    name: "writeRow",
    label: "写入当前行",
    description: "把字段写回表格当前行。数据是对象，键是列字段。主键留空就用这次事件的当前行。程序写回不会再触发单元格改完",
    fields: [
      { name: "table", label: "表格", kind: "string" },
      { name: "data", label: "数据", kind: "string" },
      { name: "key", label: "主键", kind: "string", optional: true },
    ],
    outputs: ["result"] as const,
  },
  {
    name: "addRow",
    label: "新增行",
    description: "往表格新增一行。行内编辑打开时直接插入并标成新增行；关掉行内编辑时打开弹窗填写。数据是对象，键是列字段。树表可在数据里带上级字段，新行会挂到对应节点下",
    fields: [
      { name: "table", label: "表格", kind: "string" },
      { name: "data", label: "数据", kind: "string", optional: true },
    ],
    outputs: ["result"] as const,
  },
  {
    name: "deleteRow",
    label: "删除行",
    description: "删除表格当前勾选的行。没有勾选时失败。树表会连同下级一起删掉。表格配了删除接口时，已落库的行会提交到该接口，成功后刷新列表",
    fields: [{ name: "table", label: "表格", kind: "string" }],
    outputs: ["result"] as const,
  },
  {
    name: "exportTable",
    label: "导出表格",
    description: "打开导出弹窗。可选择字段，并导出勾选行、当前页或当前筛选下的全部数据。全部数据走异步导出，完成后自动下载",
    fields: [{ name: "table", label: "表格", kind: "string" }],
    outputs: ["result"] as const,
  },
  {
    name: "importTable",
    label: "导入表格",
    description: "选择 Excel 或 CSV 文件。表格配了导入接口时上传文件并等导入完成，然后刷新表格；没配时按表头匹配列标题或字段名后插入表格",
    fields: [{ name: "table", label: "表格", kind: "string" }],
    outputs: ["成功", "失败"] as const,
  },
  {
    name: "saveTable",
    label: "保存表格",
    description: "保存勾选行里已修改的部分。没勾选行或勾选行没改动时提示，不发请求；表格不开选择列时保存全部已修改的行。按列上的必填规则校验后，新增行走表格的新增接口，修改行走修改接口；没配时按列表地址去掉 /query 后分别 POST、PUT。成功后刷新表格并清除修改标记",
    fields: [{ name: "table", label: "表格", kind: "string" }],
    outputs: ["成功", "失败"] as const,
  },
] as const satisfies readonly {
  name: string;
  label: string;
  description: string;
  fields: readonly ActionField[];
  outputs: readonly string[];
}[];

const actionNames = new Set<string>(actionCatalog.map((action) => action.name));

export function actionByName(name: string) {
  return actionCatalog.find((action) => action.name === name);
}

export const ConditionSchema = z.object({
  path: z.string(),
  op: z.enum(conditionOps),
  value: z.string().optional(),
});

export const portKinds = ["any", "string", "number", "boolean"] as const;

export const portKindLabels: Record<(typeof portKinds)[number], string> = {
  any: "任意",
  string: "文本",
  number: "数字",
  boolean: "是否",
};

export const FlowPortSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  kind: z.enum(portKinds).default("any"),
  value: z.string().optional(),
  fn: z.string().optional(),
});

export const FlowNodeSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["trigger", "action", "condition"]),
  action: z.string().optional(),
  position: z.object({ x: z.number(), y: z.number() }),
  inputs: z.array(FlowPortSchema).default([]),
  outputs: z.array(FlowPortSchema).default([]),
  when: ConditionSchema.optional(),
  dry: z.boolean().optional(),
});

export const FlowEdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  sourceHandle: z.string().optional(),
  targetHandle: z.string().optional(),
});

export const EventFlowSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  trigger: z.enum(eventTriggers),
  nodes: z.array(FlowNodeSchema).default([]),
  edges: z.array(FlowEdgeSchema).default([]),
});

export const EventBindingSchema = z.object({
  id: z.string().min(1),
  elementId: z.string().min(1),
  trigger: z.enum(bindingTriggers),
  eventId: z.string().min(1).optional(),
  flow: EventFlowSchema.optional(),
});

export type Condition = z.infer<typeof ConditionSchema>;
export type FlowPort = z.infer<typeof FlowPortSchema>;
export type FlowNode = z.infer<typeof FlowNodeSchema>;
export type FlowEdge = z.infer<typeof FlowEdgeSchema>;
export type EventFlow = z.infer<typeof EventFlowSchema>;
export type EventBinding = z.infer<typeof EventBindingSchema>;
export type EventTrigger = (typeof eventTriggers)[number];
export type BindingTrigger = (typeof bindingTriggers)[number];

export function interactionSlots(type: string): { trigger: BindingTrigger; label: string }[] {
  if (type === "Button") {
    return [{ trigger: "click", label: "点击" }];
  }
  if (type === "SearchBar") {
    return [
      { trigger: "search", label: "查询" },
      { trigger: "reset", label: "重置" },
    ];
  }
  if (type === "Table" || type === "TreeTable") {
    return [
      { trigger: "cellClick", label: "单击单元格" },
      { trigger: "cellDblClick", label: "双击单元格" },
      { trigger: "change", label: "单元格改完" },
      { trigger: "select", label: "勾选行" },
    ];
  }
  if (type === "Page") {
    return [{ trigger: "load", label: "页面加载" }];
  }
  return [];
}

export function conditionText(when: Condition) {
  if (!when.path.trim()) {
    return "未设置条件";
  }
  if (when.op === "present" || when.op === "blank") {
    return `${when.path} ${conditionOpLabels[when.op]}`;
  }
  return `${when.path} ${conditionOpLabels[when.op]} ${when.value ?? ""}`.trim();
}

type IssueReporter = {
  addIssue: (issue: { path: (string | number)[]; message: string }) => void;
};

function checkAction(action: string, path: (string | number)[], reporter: IssueReporter) {
  if (!actionNames.has(action)) {
    reporter.addIssue({ path, message: `动作 ${action} 不在目录里` });
  }
}

function checkFlow(flow: EventFlow, path: (string | number)[], reporter: IssueReporter) {
  const nodes = flow.nodes ?? [];
  const edges = flow.edges ?? [];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  if (nodes.filter((node) => node.kind === "trigger").length > 1) {
    reporter.addIssue({ path: [...path, "nodes"], message: "一条事件流只能有一个触发" });
  }
  nodes.forEach((node, index) => {
    if (node.kind === "action") {
      checkAction(node.action ?? "", [...path, "nodes", index, "action"], reporter);
    }
  });
  edges.forEach((edge, index) => {
    const source = byId.get(edge.source);
    const target = byId.get(edge.target);
    if (!source || !target) {
      reporter.addIssue({ path: [...path, "edges", index], message: "连线两端必须是画布上的节点" });
      return;
    }
    if (edge.sourceHandle && !source.outputs.some((port) => port.id === edge.sourceHandle)) {
      reporter.addIssue({ path: [...path, "edges", index, "sourceHandle"], message: "连线的出参不存在" });
    }
    if (edge.targetHandle && !target.inputs.some((port) => port.id === edge.targetHandle)) {
      reporter.addIssue({ path: [...path, "edges", index, "targetHandle"], message: "连线的入参不存在" });
    }
  });
}

export function validateEventSpec(
  spec: {
    elements: Record<string, unknown>;
    events?: Record<string, EventFlow>;
    bindings?: EventBinding[];
  },
  reporter: IssueReporter,
) {
  const seen = new Set<string>();
  for (const [id, flow] of Object.entries(spec.events ?? {})) {
    if (flow.id !== id) {
      reporter.addIssue({ path: ["events", id, "id"], message: "事件 id 必须和 events 的 key 相同" });
    }
    checkFlow(flow, ["events", id], reporter);
  }
  for (const [index, binding] of (spec.bindings ?? []).entries()) {
    const slot = `${binding.elementId}:${binding.trigger}`;
    if (seen.has(slot)) {
      reporter.addIssue({ path: ["bindings", index], message: "同一个交互只能绑定一条事件" });
    }
    seen.add(slot);
    if (!spec.elements[binding.elementId]) {
      reporter.addIssue({ path: ["bindings", index, "elementId"], message: "事件绑定的组件不存在" });
    }
    if (binding.eventId && binding.flow) {
      reporter.addIssue({ path: ["bindings", index], message: "引用和单独编排只能留一个" });
    }
    if (!binding.eventId && !binding.flow) {
      reporter.addIssue({ path: ["bindings", index], message: "事件绑定要引用一条事件，或带上单独编排的流" });
    }
    if (binding.eventId && !spec.events?.[binding.eventId]) {
      reporter.addIssue({ path: ["bindings", index, "eventId"], message: "引用的事件不存在" });
    }
    if (binding.flow) {
      checkFlow(binding.flow, ["bindings", index, "flow"], reporter);
    }
  }
}
