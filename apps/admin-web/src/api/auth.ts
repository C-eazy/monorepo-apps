import { request } from "./request";

export type AccessMenu = {
  id: string;
  parentId: string | null;
  type: "directory" | "page" | "button";
  name: string;
  icon: string;
  sort: number;
  route: string | null;
  pageId: string | null;
};

export type CurrentUser = {
  sub: string;
  name: string;
  email: string | null;
  tenantId: string;
  codes: string[];
};

export function getCurrentUser() {
  return request<CurrentUser>("/api/users/profile");
}

export function getCurrentMenus() {
  return request<AccessMenu[]>("/api/menus");
}

export async function logout() {
  const { logoutUrl } = await request<{ logoutUrl: string }>("/api/auth/logout", { method: "POST" });
  window.location.assign(logoutUrl);
}
