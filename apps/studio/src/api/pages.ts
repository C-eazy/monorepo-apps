import type { Spec } from "@ai-admin/page-schema";
import { redirectToLogin } from "./auth";

const PAGE_API_BASE = "/api";

export type PageStatus = "draft" | "published";

export type PageSummary = {
  id: string;
  key: string;
  name: string;
  status: PageStatus;
  version: number;
  publishedVersion: number | null;
  templateId: string | null;
  templateVersion: number | null;
  templateName: string | null;
  templateCategory: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PageRecord = PageSummary & {
  schema: Spec;
};

export type PageVersion = {
  id: string;
  pageId: string;
  version: number;
  schema: Spec;
  createdAt: string;
};

export function pageStatusText(page: Pick<PageSummary, "version" | "publishedVersion">) {
  if (page.publishedVersion == null) {
    return "草稿";
  }
  if (page.version > page.publishedVersion) {
    return "有未发布修改";
  }
  return "已发布";
}

export function formatPageTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString("zh-CN", { hour12: false });
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${PAGE_API_BASE}${path}`, {
      ...init,
      headers: {
        accept: "application/json",
        ...(init?.body ? { "content-type": "application/json" } : {}),
      },
    });
  } catch {
    throw new Error("页面服务没有连上");
  }
  if (response.status === 401) {
    redirectToLogin();
  }
  const body = (await response.json().catch(() => null)) as
    | { code: number; msg?: unknown; data: T }
    | null;
  if (!body || body.code !== 0) {
    const message = body && typeof body.msg === "string" ? body.msg : "页面服务请求失败";
    throw new Error(message);
  }
  return body.data;
}

export function listPages() {
  return request<PageSummary[]>("/pages");
}

export function getPage(id: string) {
  return request<PageRecord>(`/pages/${id}`);
}

export function createPage(
  schema: Spec,
  key?: string,
  templateId?: string,
  slots?: Record<string, Record<string, unknown>>,
) {
  return request<PageRecord>("/pages", {
    method: "POST",
    body: JSON.stringify({
      schema,
      ...(key ? { key } : {}),
      ...(templateId ? { templateId } : {}),
      ...(templateId && slots ? { slots } : {}),
    }),
  });
}

export function deletePage(id: string) {
  return request<{ id: string }>(`/pages/${id}`, { method: "DELETE" });
}

export function getPublishedPage(id: string) {
  return request<PageRecord>(`/pages/${id}/published`);
}

export function updatePage(id: string, schema: Spec) {
  return request<PageRecord>(`/pages/${id}`, {
    method: "PUT",
    body: JSON.stringify(schema),
  });
}

export type PublishDirectory = {
  id: string;
  parentId: string | null;
  name: string;
  sort: number;
};

export type PublishTenant = {
  tenantId: string;
  name: string;
  packageId: string;
  packageCode: string;
  packageName: string;
  packageStatus: "active" | "disabled";
  defaultTenant: boolean;
};

export type PublishOptions = {
  page: {
    id: string;
    key: string;
    name: string;
    version: number;
    publishedVersion: number | null;
  };
  directories: PublishDirectory[];
  tenants: PublishTenant[];
  binding: {
    menuId: string;
    parentId: string | null;
    menuName: string;
    route: string;
    tenantIds: string[];
  } | null;
  route: string;
  defaultParentId: string | null;
  defaultMenuName: string;
  defaultTenantIds: string[];
};

export type PublishPageInput = {
  parentId: string | null;
  menuName: string;
  tenantIds: string[];
};

export function getPublishOptions(id: string) {
  return request<PublishOptions>(`/pages/${id}/publishOptions`);
}

export function publishPage(id: string, input: PublishPageInput) {
  return request<PageRecord>(`/pages/${id}/publish`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listPageVersions(id: string) {
  return request<PageVersion[]>(`/pages/${id}/versions`);
}

export function restorePageVersion(id: string, version: number) {
  return request<PageRecord>(`/pages/${id}/versions/${version}/restore`, { method: "POST" });
}
