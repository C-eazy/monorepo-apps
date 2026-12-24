import { createElement, SpecSchema, type EventFlow, type FlowNode, type FlowPort, type Spec } from "@ai-admin/page-schema";
import type { TemplateSlot } from "../../database/schema";

function port(id: string, name: string, value?: string): FlowPort {
  return value === undefined ? { id, name, kind: "any" } : { id, name, kind: "string", value };
}

function triggerNode(id: string, label: string): FlowNode {
  return {
    id,
    kind: "trigger",
    position: { x: 80, y: 180 },
    inputs: [],
    outputs: [port(`${id}-out`, label), port(`${id}-row`, "row")],
  };
}

function actionNode(
  id: string,
  action: "reload" | "request" | "openDialog" | "closeDialog" | "fillForm" | "validateForm",
  x: number,
  inputs: { name: string; value?: string; fn?: string }[],
): FlowNode {
  const outputs =
    action === "reload" || action === "request"
      ? ["成功", "失败", "无数据"]
      : action === "validateForm"
        ? ["成功", "失败"]
        : ["result"];
  return {
    id,
    kind: "action",
    action,
    position: { x, y: 180 },
    inputs: inputs.map((input, index) => ({
      ...port(`${id}-in-${index}`, input.name, input.value),
      ...(input.fn ? { fn: input.fn } : {}),
    })),
    outputs: outputs.map((name, index) => port(`${id}-out-${index}`, name)),
  };
}

function reloadFlow(id: string, trigger: "search" | "reset", tableId: string): EventFlow {
  const label = trigger === "search" ? "查询" : "重置";
  const start = triggerNode(`${id}-trigger`, label);
  const reload = actionNode(`${id}-reload`, "reload", 360, [{ name: "条件" }, { name: "数据源", value: tableId }]);
  return {
    id,
    name: label,
    trigger,
    nodes: [start, reload],
    edges: [
      {
        id: `${id}-edge`,
        source: start.id,
        target: reload.id,
        sourceHandle: start.outputs[0].id,
        targetHandle: reload.inputs[0].id,
      },
    ],
  };
}

function createFlow(id: string, dialogId: string, formId: string): EventFlow {
  const start = triggerNode(`${id}-trigger`, "点击");
  const fill = actionNode(`${id}-fill`, "fillForm", 340, [{ name: "表单", value: formId }, { name: "数据" }]);
  const open = actionNode(`${id}-open`, "openDialog", 600, [{ name: "弹窗", value: dialogId }]);
  return {
    id,
    name: "清空表单并打开弹窗",
    trigger: "click",
    nodes: [start, fill, open],
    edges: [
      { id: `${id}-edge-fill`, source: start.id, target: fill.id, sourceHandle: start.outputs[0].id },
      { id: `${id}-edge-open`, source: fill.id, target: open.id, sourceHandle: fill.outputs[0].id },
    ],
  };
}

function editCellFlow(id: string, dialogId: string, formId: string): EventFlow {
  const start = triggerNode(`${id}-trigger`, "单击单元格");
  const check: FlowNode = {
    id: `${id}-check`,
    kind: "condition",
    position: { x: 340, y: 180 },
    inputs: [port(`${id}-check-in`, "value")],
    outputs: [port(`${id}-check-yes`, "成立"), port(`${id}-check-no`, "不成立")],
    when: { path: "value", op: "eq", value: "编辑" },
  };
  const fill = actionNode(`${id}-fill`, "fillForm", 600, [
    { name: "表单", value: formId },
    { name: "数据", fn: "(value) => value.record" },
  ]);
  const open = actionNode(`${id}-open`, "openDialog", 860, [{ name: "弹窗", value: dialogId }]);
  return {
    id,
    name: "点编辑填表单并打开弹窗",
    trigger: "cellClick",
    nodes: [start, check, fill, open],
    edges: [
      {
        id: `${id}-edge-check`,
        source: start.id,
        target: check.id,
        sourceHandle: start.outputs[0].id,
        targetHandle: check.inputs[0].id,
      },
      {
        id: `${id}-edge-fill`,
        source: check.id,
        target: fill.id,
        sourceHandle: check.outputs[0].id,
        targetHandle: fill.inputs[1].id,
      },
      { id: `${id}-edge-open`, source: fill.id, target: open.id, sourceHandle: fill.outputs[0].id },
    ],
  };
}

function saveFlow(id: string, dialogId: string, formId: string, tableId: string): EventFlow {
  const start = triggerNode(`${id}-trigger`, "点击");
  const validate = actionNode(`${id}-validate`, "validateForm", 340, [{ name: "表单", value: formId }]);
  const request = actionNode(`${id}-request`, "request", 600, [
    { name: "地址", value: "" },
    { name: "方法", value: "POST" },
    { name: "请求头" },
    { name: "数据" },
    { name: "数据源" },
  ]);
  const close = actionNode(`${id}-close`, "closeDialog", 860, [{ name: "弹窗", value: dialogId }]);
  const reload = actionNode(`${id}-reload`, "reload", 1120, [{ name: "条件" }, { name: "数据源", value: tableId }]);
  return {
    id,
    name: "校验表单后保存",
    trigger: "click",
    nodes: [start, validate, request, close, reload],
    edges: [
      { id: `${id}-edge-validate`, source: start.id, target: validate.id, sourceHandle: start.outputs[0].id },
      {
        id: `${id}-edge-request`,
        source: validate.id,
        target: request.id,
        sourceHandle: validate.outputs[0].id,
        targetHandle: request.inputs[3].id,
      },
      { id: `${id}-edge-close`, source: request.id, target: close.id, sourceHandle: request.outputs[0].id },
      { id: `${id}-edge-reload`, source: close.id, target: reload.id, sourceHandle: close.outputs[0].id },
    ],
  };
}

function closeDialogFlow(id: string, dialogId: string): EventFlow {
  const start = triggerNode(`${id}-trigger`, "点击");
  const close = actionNode(`${id}-close`, "closeDialog", 360, [{ name: "弹窗", value: dialogId }]);
  return {
    id,
    name: "关闭弹窗",
    trigger: "click",
    nodes: [start, close],
    edges: [{ id: `${id}-edge`, source: start.id, target: close.id, sourceHandle: start.outputs[0].id }],
  };
}

function element<T extends Parameters<typeof createElement>[0]>(type: T, id: string) {
  const created = createElement(type, id);
  if (created.type !== type) {
    throw new Error(`模板组件 ${type} 创建失败`);
  }
  return created as Extract<ReturnType<typeof createElement>, { type: T }>;
}

function toolbarButton(id: string, title: string, action: string, description: string) {
  return {
    ...element("Button", id),
    props: { title, description, action, variant: action === "add" ? "primary" : "default" },
  };
}

function listSearchSchema(): Spec {
  const ids = {
    root: "tpl-list-root",
    heading: "tpl-list-heading",
    search: "tpl-list-search",
    table: "tpl-list-table",
    toolbar: "tpl-list-toolbar",
    add: "tpl-list-add",
    remove: "tpl-list-remove",
    import: "tpl-list-import",
    export: "tpl-list-export",
    save: "tpl-list-save",
  };
  const table = element("Table", ids.table);
  return SpecSchema.parse({
    root: ids.root,
    elements: {
      [ids.root]: { ...element("Stack", ids.root), children: [ids.heading, ids.search, ids.table] },
      [ids.heading]: { ...element("Heading", ids.heading), props: { title: "列表", description: "" } },
      [ids.search]: element("SearchBar", ids.search),
      [ids.table]: {
        ...table,
        props: {
          ...table.props,
          inlineEdit: true,
          columns: [{ title: "名称", dataIndex: "name", sortable: true, widget: "input" }],
          source: { url: "", method: "GET" },
        },
        children: [ids.toolbar],
      },
      [ids.toolbar]: { ...element("Toolbar", ids.toolbar), children: [ids.add, ids.remove, ids.import, ids.export, ids.save] },
      [ids.add]: toolbarButton(ids.add, "新增", "add", "新增一行"),
      [ids.remove]: toolbarButton(ids.remove, "删除", "remove", "删除选中行"),
      [ids.import]: toolbarButton(ids.import, "导入", "import", "导入 CSV 到当前列表"),
      [ids.export]: toolbarButton(ids.export, "导出", "export", "导出当前列表"),
      [ids.save]: toolbarButton(ids.save, "保存", "save", "校验并保存当前列表"),
    },
    bindings: [
      { id: "tpl-list-search-binding", elementId: ids.search, trigger: "search", flow: reloadFlow("tpl-list-search-flow", "search", ids.table) },
      { id: "tpl-list-reset-binding", elementId: ids.search, trigger: "reset", flow: reloadFlow("tpl-list-reset-flow", "reset", ids.table) },
    ],
  });
}

function listEditSchema(): Spec {
  const ids = {
    root: "tpl-edit-root",
    heading: "tpl-edit-heading",
    toolbar: "tpl-edit-toolbar",
    create: "tpl-edit-create",
    remove: "tpl-edit-remove",
    import: "tpl-edit-import",
    export: "tpl-edit-export",
    saveTable: "tpl-edit-save-table",
    search: "tpl-edit-search",
    table: "tpl-edit-table",
    dialog: "tpl-edit-dialog",
    form: "tpl-edit-form",
    footer: "tpl-edit-footer",
    cancel: "tpl-edit-cancel",
    save: "tpl-edit-save",
  };
  const table = element("Table", ids.table);
  return SpecSchema.parse({
    root: ids.root,
    elements: {
      [ids.root]: {
        ...element("Stack", ids.root),
        children: [ids.heading, ids.search, ids.table, ids.dialog],
      },
      [ids.heading]: { ...element("Heading", ids.heading), props: { title: "列表", description: "" } },
      [ids.toolbar]: { ...element("Toolbar", ids.toolbar), children: [ids.create, ids.remove, ids.import, ids.export, ids.saveTable] },
      [ids.create]: {
        ...element("Button", ids.create),
        props: { title: "新增", description: "", action: "create" },
      },
      [ids.remove]: toolbarButton(ids.remove, "删除", "remove", "删除选中行"),
      [ids.import]: toolbarButton(ids.import, "导入", "import", "导入 CSV 到当前列表"),
      [ids.export]: toolbarButton(ids.export, "导出", "export", "导出当前列表"),
      [ids.saveTable]: toolbarButton(ids.saveTable, "保存", "save", "保存勾选行里已修改的部分"),
      [ids.search]: element("SearchBar", ids.search),
      [ids.table]: {
        ...table,
        props: {
          ...table.props,
          inlineEdit: true,
          columns: [
            { title: "名称", dataIndex: "name", widget: "input" },
            { title: "状态", dataIndex: "status", widget: "input" },
            {
              title: "操作",
              dataIndex: "actions",
              widget: "button",
              placeholder: "编辑",
              width: 120,
              align: "left",
              filterable: false,
            },
          ],
          source: { url: "", method: "GET" },
        },
        children: [ids.toolbar],
      },
      [ids.dialog]: {
        ...element("Dialog", ids.dialog),
        props: { title: "编辑", width: 640 },
        children: [ids.form, ids.footer],
      },
      [ids.form]: {
        ...element("Form", ids.form),
        props: {
          title: "",
          description: "保存按钮的请求地址在它的事件里填写，提交的数据就是这张表单的值。",
          columns: 1,
          fields: [
            { name: "name", label: "名称", type: "input", required: true },
            { name: "status", label: "状态", type: "input" },
          ],
        },
      },
      [ids.footer]: { ...element("Row", ids.footer), props: { align: "end", gap: 8 }, children: [ids.cancel, ids.save] },
      [ids.cancel]: {
        ...element("Button", ids.cancel),
        props: { title: "取消", description: "", action: "cancel" },
      },
      [ids.save]: {
        ...element("Button", ids.save),
        props: { title: "保存", description: "", action: "save" },
      },
    },
    bindings: [
      { id: "tpl-edit-search-binding", elementId: ids.search, trigger: "search", flow: reloadFlow("tpl-edit-search-flow", "search", ids.table) },
      { id: "tpl-edit-reset-binding", elementId: ids.search, trigger: "reset", flow: reloadFlow("tpl-edit-reset-flow", "reset", ids.table) },
      { id: "tpl-edit-create-binding", elementId: ids.create, trigger: "click", flow: createFlow("tpl-edit-create-flow", ids.dialog, ids.form) },
      { id: "tpl-edit-cell-binding", elementId: ids.table, trigger: "cellClick", flow: editCellFlow("tpl-edit-cell-flow", ids.dialog, ids.form) },
      { id: "tpl-edit-cancel-binding", elementId: ids.cancel, trigger: "click", flow: closeDialogFlow("tpl-edit-cancel-flow", ids.dialog) },
      { id: "tpl-edit-save-binding", elementId: ids.save, trigger: "click", flow: saveFlow("tpl-edit-save-flow", ids.dialog, ids.form, ids.table) },
    ],
  });
}

function detailSchema(): Spec {
  const ids = {
    root: "tpl-detail-root",
    heading: "tpl-detail-heading",
    tabs: "tpl-detail-tabs",
    infoTab: "tpl-detail-info-tab",
    info: "tpl-detail-info",
    logTab: "tpl-detail-log-tab",
    logs: "tpl-detail-logs",
  };
  const info = element("Table", ids.info);
  const logs = element("Table", ids.logs);
  return SpecSchema.parse({
    root: ids.root,
    elements: {
      [ids.root]: { ...element("Stack", ids.root), children: [ids.heading, ids.tabs] },
      [ids.heading]: { ...element("Heading", ids.heading), props: { title: "详情", description: "" } },
      [ids.tabs]: { ...element("Tabs", ids.tabs), children: [ids.infoTab, ids.logTab] },
      [ids.infoTab]: { ...element("Tab", ids.infoTab), props: { title: "基本信息" }, children: [ids.info] },
      [ids.info]: {
        ...info,
        props: {
          ...info.props,
          title: "基本信息",
          pagination: false,
          columns: [
            { title: "字段", dataIndex: "label", width: 160 },
            { title: "值", dataIndex: "value" },
          ],
          source: { url: "", method: "GET" },
        },
      },
      [ids.logTab]: { ...element("Tab", ids.logTab), props: { title: "操作记录" }, children: [ids.logs] },
      [ids.logs]: {
        ...logs,
        props: {
          ...logs.props,
          title: "操作记录",
          columns: [
            { title: "时间", dataIndex: "time", width: 180 },
            { title: "操作人", dataIndex: "operator", width: 120 },
            { title: "内容", dataIndex: "content" },
          ],
          source: { url: "", method: "GET" },
        },
      },
    },
  });
}

export const builtinTemplates: {
  key: string;
  name: string;
  description: string;
  category: "list" | "form" | "detail";
  schema: Spec;
  slots: TemplateSlot[];
}[] = [
  {
    key: "list-search",
    name: "查询列表",
    description: "标题、搜索栏和带工具栏的表格。查询和重置都会重新加载表格。工具栏可新增、删除和导出。",
    category: "list",
    schema: listSearchSchema(),
    slots: [
      { key: "search", nodeId: "tpl-list-search", label: "查询条件" },
      { key: "list", nodeId: "tpl-list-table", label: "列表" },
    ],
  },
  {
    key: "list-edit",
    name: "查询列表 + 编辑弹窗",
    description: "在查询列表上加表格工具栏、操作列和带表单的编辑弹窗。新增打开空表单，编辑把这一行填进表单，保存先校验再提交，成功后关闭弹窗并刷新表格。",
    category: "list",
    schema: listEditSchema(),
    slots: [
      { key: "search", nodeId: "tpl-edit-search", label: "查询条件" },
      { key: "list", nodeId: "tpl-edit-table", label: "列表" },
      { key: "form", nodeId: "tpl-edit-form", label: "编辑表单" },
    ],
  },
  {
    key: "detail",
    name: "详情",
    description: "标题加两个页签：基本信息按字段和值展示，操作记录按时间列出。",
    category: "detail",
    schema: detailSchema(),
    slots: [
      { key: "info", nodeId: "tpl-detail-info", label: "基本信息" },
      { key: "logs", nodeId: "tpl-detail-logs", label: "操作记录" },
    ],
  },
];
