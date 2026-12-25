import { connectExportEvents, connectImportEvents, SessionLoading } from "@ai-admin/component-kit";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getCurrentMenus, getCurrentUser, type AccessMenu, type CurrentUser } from "./api/auth";

type SessionState = {
  user: CurrentUser;
  menus: AccessMenu[];
};

const SessionContext = createContext<SessionState | null>(null);

/** 先确认登录，再读取当前用户菜单，然后渲染后台。未登录时 request 会把页面带去 Keycloak。 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getCurrentUser()
      .then(async (user) => {
        const menus = await getCurrentMenus();
        setSession({ user, menus });
        void connectExportEvents("/api/exportJobs");
        void connectImportEvents("/api/importJobs");
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "登录状态读取失败"));
  }, []);

  if (!session) {
    return <SessionLoading error={error && error !== "未登录" ? error : undefined} />;
  }
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useCurrentUser() {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error("useCurrentUser 必须在 SessionProvider 里使用");
  }
  return session.user;
}

export function useCurrentMenus() {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error("useCurrentMenus 必须在 SessionProvider 里使用");
  }
  return session.menus;
}
