import type { Spec } from "@ai-admin/page-schema";

export interface ApiSuccess<T> {
  success: true;
  message?: string;
  data: T;
}

export interface ApiFailure {
  success: false;
  message: string;
  errors?: unknown;
}

export interface GeneratePageRequest {
  requirement: string;
  requiredComponentTypes: string[];
}

export interface GeneratedPage {
  id: string;
  name: string;
  version: number;
  schema: Spec;
}

export interface PageSummary {
  id: string;
  name: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface PageDetail extends PageSummary {
  schema: Spec;
}

export interface PageVersion {
  id: string;
  pageId: string;
  version: number;
  schema: Spec;
  createdAt: string;
}

async function request<T>(
  url: string,
  options?: RequestInit,
): Promise<ApiSuccess<T>> {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  const result = (await response.json()) as ApiSuccess<T> | ApiFailure;

  if (!response.ok || !result.success) {
    throw new Error(result.message || "请求失败");
  }

  return result;
}

export function generatePage(body: GeneratePageRequest) {
  return request<GeneratedPage>("/pages/generate", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function listPages() {
  return request<PageSummary[]>("/pages");
}

export function getPage(id: string) {
  return request<PageDetail>(`/pages/${id}`);
}

export function getPageVersions(id: string) {
  return request<PageVersion[]>(`/pages/${id}/versions`);
}
