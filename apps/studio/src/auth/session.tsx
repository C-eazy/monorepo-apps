import { connectExportEvents, SessionLoading } from "@ai-admin/component-kit";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getCurrentUser, type CurrentUser } from "../api/auth";

const SessionContext = createContext<CurrentUser | null>(null);

/** 先确认登录，再渲染 Studio。未登录时 request 会把页面带去 Keycloak。 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getCurrentUser()
      .then((current) => {
        setUser(current);
        void connectExportEvents("/api/exportJobs");
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "登录状态读取失败"));
  }, []);

  if (!user) {
    return <SessionLoading error={error && error !== "未登录" ? error : undefined} />;
  }
  return <SessionContext.Provider value={user}>{children}</SessionContext.Provider>;
}

export function useCurrentUser() {
  const user = useContext(SessionContext);
  if (!user) {
    throw new Error("useCurrentUser 必须在 SessionProvider 里使用");
  }
  return user;
}
