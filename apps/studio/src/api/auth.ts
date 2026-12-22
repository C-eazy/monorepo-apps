import { request } from "./pages";

export type CurrentUser = {
  sub: string;
  name: string;
  email: string | null;
  canManageAccess: boolean;
};

let redirecting = false;

/** 会话失效时回到 Keycloak 登录，登录后回到当前页面。 */
export function redirectToLogin() {
  if (redirecting) {
    return;
  }
  redirecting = true;
  const returnTo = `${window.location.pathname}${window.location.search}`;
  window.location.assign(`/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`);
}

export function getCurrentUser() {
  return request<CurrentUser>("/users/profile");
}

export async function logout() {
  const { logoutUrl } = await request<{ logoutUrl: string }>("/auth/logout", { method: "POST" });
  window.location.assign(logoutUrl);
}
