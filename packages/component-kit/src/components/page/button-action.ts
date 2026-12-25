import { readChildren, type Spec } from "@ai-admin/page-schema";
import type { TableApi } from "./table-state";

function parentIdOf(spec: Spec, id: string) {
  return (
    Object.entries(spec.elements).find(([, element]) => readChildren(element)?.includes(id))?.[0] ?? null
  );
}

export function tableIdOfButton(spec: Spec, buttonId: string) {
  const toolbarId = parentIdOf(spec, buttonId);
  const toolbar = toolbarId ? spec.elements[toolbarId] : undefined;
  if (!toolbar || toolbar.type !== "Toolbar") {
    return undefined;
  }
  const tableId = parentIdOf(spec, toolbar.id);
  const table = tableId ? spec.elements[tableId] : undefined;
  if (!table || (table.type !== "Table" && table.type !== "TreeTable")) {
    return undefined;
  }
  return table.id;
}

export function runButtonClick(options: {
  spec: Spec;
  buttonId: string;
  action: string;
  sourceId: string;
  runner: {
    has: (elementId: string, trigger: "click") => boolean;
    run: (elementId: string, trigger: "click", payload: unknown, currentSourceId: string) => Promise<void>;
  };
  tables: TableApi | null;
  feedback?: { success: (content: string) => void };
}) {
  const { spec, buttonId, action, sourceId, runner, tables, feedback } = options;
  if (runner.has(buttonId, "click")) {
    return runner.run(buttonId, "click", { action }, sourceId);
  }
  const tableId = tableIdOfButton(spec, buttonId);
  if (!tableId || !tables) {
    return;
  }
  if (action === "add") {
    return tables.addRow(tableId);
  }
  if (action === "remove") {
    return tables.removeRows(tableId);
  }
  if (action === "export") {
    return tables.exportRows(tableId);
  }
  if (action === "import") {
    return tables.importRows(tableId).then((result) => {
      if (result.message) {
        feedback?.success(result.message);
      } else if (result.count > 0) {
        feedback?.success(`已导入 ${result.count} 行`);
      }
      return result;
    });
  }
  if (action === "save") {
    return tables.saveRows(tableId).then((records) => {
      feedback?.success("已保存修改");
      return records;
    });
  }
}
