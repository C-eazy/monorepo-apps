import type { InfoCardTag } from "@ai-admin/component-kit";

export const templateCategories = [
  { value: "list", label: "列表" },
  { value: "form", label: "表单" },
  { value: "detail", label: "详情" },
] as const;

export function templateCategoryText(value: string) {
  return templateCategories.find((item) => item.value === value)?.label ?? value;
}

export function statusColor(document: { version: number; publishedVersion: number | null }): InfoCardTag["color"] {
  if (document.publishedVersion == null) {
    return "default";
  }
  return document.publishedVersion === document.version ? "success" : "warning";
}
