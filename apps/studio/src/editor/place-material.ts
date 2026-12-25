import { createElement, createElementId, type ComponentType, type Spec } from "@ai-admin/page-schema";
import { insertElement, insertSplit } from "../spec/page-state";

const toolbarButtons = [
  { title: "新增", description: "新增一行", action: "add", variant: "primary" },
  { title: "删除", description: "删除选中行", action: "remove", variant: "default" },
  { title: "导入", description: "导入 CSV 到当前列表", action: "import", variant: "default" },
  { title: "导出", description: "导出当前列表", action: "export", variant: "default" },
  { title: "保存", description: "校验并保存当前列表", action: "save", variant: "default" },
] as const;

function attachToolbarButtons(spec: Spec, toolbarId: string) {
  let next = spec;
  toolbarButtons.forEach((button, index) => {
    const id = createElementId();
    next = insertElement(next, toolbarId, index, id, {
      id,
      type: "Button",
      props: { title: button.title, description: button.description, action: button.action, variant: button.variant },
      children: [],
    });
  });
  return next;
}

function attachTableToolbar(spec: Spec, tableId: string) {
  const toolbarId = createElementId();
  const next = insertElement(spec, tableId, 0, toolbarId, {
    id: toolbarId,
    type: "Toolbar",
    props: { align: "start", gap: 8 },
    children: [],
  });
  return attachToolbarButtons(next, toolbarId);
}

export function placeMaterial(spec: Spec, parentId: string, index: number, type: ComponentType) {
  const id = createElementId();
  if (type === "Split") {
    const firstId = createElementId();
    const secondId = createElementId();
    const next = insertSplit(spec, parentId, index, id, firstId, secondId);
    return next === spec ? { spec, id: null } : { spec: next, id };
  }
  let next = insertElement(spec, parentId, index, id, createElement(type, id));
  if (next === spec) {
    return { spec, id: null };
  }
  if (type === "Tabs") {
    const firstId = createElementId();
    const secondId = createElementId();
    next = insertElement(next, id, 0, firstId, {
      id: firstId,
      type: "Tab",
      props: { title: "页签一" },
      children: [],
    });
    next = insertElement(next, id, 1, secondId, {
      id: secondId,
      type: "Tab",
      props: { title: "页签二" },
      children: [],
    });
  }
  if (type === "Table" || type === "TreeTable") {
    next = attachTableToolbar(next, id);
  }
  if (type === "Toolbar") {
    next = attachToolbarButtons(next, id);
  }
  return { spec: next, id };
}
