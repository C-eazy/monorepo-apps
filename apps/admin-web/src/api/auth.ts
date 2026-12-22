import { request } from "./request";

export type CurrentUser = {
  sub: string;
  name: string;
  email: string | null;
  tenantId: string;
  codes: string[];
};

export function getCurrentUser() {
  return request<CurrentUser>("/api/auth/me");
}

export async function logout() {
  const { logoutUrl } = await request<{ logoutUrl: string }>("/api/auth/logout", { method: "POST" });
  window.location.assign(logoutUrl);
}
