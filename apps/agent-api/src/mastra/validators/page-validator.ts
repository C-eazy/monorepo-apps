import type { PageSchemaType } from "../schemas/page-schema";

export interface PageValidationIssue {
  code: string;
  message: string;
  componentId?: string;
}

export interface PageValidationOptions {
  requiredComponentTypes: string[];
}

const COMPONENT_ROLE_HINTS: Array<{ type: string; pattern: RegExp }> = [
  { type: "Button", pattern: /button|按钮|新增|编辑|删除/i },
  { type: "Table", pattern: /table|表格|列表/i },
  { type: "Gantt", pattern: /gantt|甘特/i },
  { type: "SearchBar", pattern: /search|搜索/i },
  { type: "Tabs", pattern: /tabs?|页签|标签页/i },
  { type: "Service", pattern: /service|服务/i },
];

export function validatePageBusinessRules(
  page: PageSchemaType,
  options: PageValidationOptions,
): PageValidationIssue[] {
  const issues: PageValidationIssue[] = [];
  const entries = Object.entries(page.elements);
  const componentTypes = entries.map(([, element]) => element.type);
  const presentTypes = componentTypes.join("、") || "空";
  const hasType = (type: string) => componentTypes.some((item) => item === type);

  for (const type of options.requiredComponentTypes) {
    if (hasType(type)) {
      continue;
    }
    issues.push({
      code: "MISSING_COMPONENT",
      message: `elements 中没有 type 为 ${type} 的组件。当前类型：${presentTypes}`,
    });
  }

  for (const [id, element] of entries) {
    const title = "title" in element.props ? element.props.title : "";
    const text = `${id} ${title}`;

    for (const hint of COMPONENT_ROLE_HINTS) {
      if (!options.requiredComponentTypes.includes(hint.type)) {
        continue;
      }
      if (hasType(hint.type)) {
        continue;
      }
      if (element.type === hint.type || !hint.pattern.test(text)) {
        continue;
      }
      issues.push({
        code: "WRONG_COMPONENT_TYPE",
        message: `节点 ${id} 的 type 是 ${element.type}，应改为 ${hint.type}，props 也要改成 ${hint.type} 的字段`,
        componentId: id,
      });
    }
  }

  return issues;
}
