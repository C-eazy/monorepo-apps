import type { Spec } from "@ai-admin/page-schema";
import { request, type PageStatus } from "./pages";

export type TemplateCategory = "list" | "form" | "detail";

export type TemplateSlot = {
  key: string;
  nodeId: string;
  label: string;
};

export type TemplateSummary = {
  id: string;
  key: string;
  name: string;
  description: string;
  category: TemplateCategory;
  builtin: boolean;
  status: PageStatus;
  version: number;
  publishedVersion: number | null;
  createdAt: string;
  updatedAt: string;
};

export type TemplateRecord = TemplateSummary & {
  schema: Spec;
  slots: TemplateSlot[];
};

export type TemplateVersion = {
  id: string;
  templateId: string;
  version: number;
  schema: Spec;
  slots: TemplateSlot[];
  createdAt: string;
};

export function listTemplates() {
  return request<TemplateSummary[]>("/pages/templates");
}

export function getTemplate(id: string) {
  return request<TemplateRecord>(`/pages/templates/${id}`);
}

export function getPublishedTemplate(id: string) {
  return request<TemplateRecord>(`/pages/templates/${id}/published`);
}

export function createTemplate(input: {
  name: string;
  key?: string;
  description: string;
  category: TemplateCategory;
}) {
  return request<TemplateRecord>("/pages/templates", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateTemplate(id: string, schema: Spec, slots?: TemplateSlot[]) {
  return request<TemplateRecord>(`/pages/templates/${id}`, {
    method: "PUT",
    body: JSON.stringify(slots ? { schema, slots } : schema),
  });
}

export function updateTemplateMeta(
  id: string,
  input: { name: string; description: string; category: TemplateCategory },
) {
  return request<TemplateRecord>(`/pages/templates/${id}/meta`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteTemplate(id: string) {
  return request<{ id: string }>(`/pages/templates/${id}`, { method: "DELETE" });
}

export function publishTemplate(id: string) {
  return request<TemplateRecord>(`/pages/templates/${id}/publish`, { method: "POST" });
}

export function listTemplateVersions(id: string) {
  return request<TemplateVersion[]>(`/pages/templates/${id}/versions`);
}

export function restoreTemplateVersion(id: string, version: number) {
  return request<TemplateRecord>(`/pages/templates/${id}/versions/${version}/restore`, { method: "POST" });
}
