import { clearCookieHeader, cookieHeader, readCookie } from "./cookies";
import { StaleLoginError, type OidcClient, type Session } from "./oidc";
import type { SessionRevocation } from "./revocation";

export type AuthRequest = {
  headers: { cookie?: string };
  query: Record<string, unknown>;
};

export type AuthResponse = {
  setHeader(name: string, value: string | string[]): unknown;
  redirect(url: string): void;
  status(code: number): { send(body: string): unknown };
};

/** 登录成功后的钩子。返回的字段会一起写进会话，例如当前租户。抛错则拒绝登录。 */
export type AfterLogin = (session: Session) => Promise<Record<string, unknown> | void>;

function escapeHtml(value: string) {
  return value.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char] ?? char);
}

/** 回调失败时的提示页，样式和 Keycloak 登录页保持一致。 */
function loginErrorPage(message: string, homeUrl: string) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>登录没有完成</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      background: #f3f4f6;
      color: #14181f;
      font-family: "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    main {
      width: min(420px, 100%);
      padding: 36px 36px 32px;
      background: #fff;
      border: 1px solid #e6e8eb;
      border-radius: 16px;
      box-shadow: 0 16px 40px rgba(16, 20, 24, 0.06);
    }
    .mark {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      background: #1677ff;
      color: #fff;
      font-weight: 700;
      display: grid;
      place-items: center;
    }
    h1 { margin: 20px 0 0; font-size: 24px; font-weight: 650; }
    p { margin: 12px 0 0; color: #5c6570; font-size: 15px; line-height: 1.7; }
    a {
      display: grid;
      place-items: center;
      height: 42px;
      margin-top: 28px;
      border-radius: 8px;
      background: #1677ff;
      color: #fff;
      font-weight: 600;
      text-decoration: none;
    }
    a:hover { background: #0958d9; }
  </style>
</head>
<body>
  <main>
    <div class="mark" aria-hidden="true">AI</div>
    <h1>登录没有完成</h1>
    <p>${escapeHtml(message)}</p>
    <a href="${escapeHtml(homeUrl)}">重新登录</a>
  </main>
</body>
</html>`;
}

export class AuthFlow {
  constructor(
    readonly client: OidcClient,
    private readonly afterLogin?: AfterLogin,
    private readonly revocation?: SessionRevocation,
  ) {}

  private get config() {
    return this.client.config;
  }

  private get retryCookie() {
    return `${this.config.sessionCookie}_login_retry`;
  }

  async login(req: AuthRequest, res: AuthResponse, retry = false) {
    const { url, transaction, transactionTtlSeconds } = await this.client.startLogin(req.query.returnTo);
    const cookies = [
      cookieHeader(this.client.loginCookie, transaction, {
        maxAgeSeconds: transactionTtlSeconds,
        secure: this.config.secureCookie,
      }),
    ];
    if (retry) {
      cookies.push(
        cookieHeader(this.retryCookie, "1", {
          maxAgeSeconds: transactionTtlSeconds,
          secure: this.config.secureCookie,
        }),
      );
    }
    res.setHeader("Set-Cookie", cookies);
    res.redirect(url);
  }

  async callback(req: AuthRequest, res: AuthResponse) {
    const clearLogin = clearCookieHeader(this.client.loginCookie, this.config.secureCookie);
    const clearRetry = clearCookieHeader(this.retryCookie, this.config.secureCookie);
    try {
      const { session, returnTo } = await this.client.finishLogin(
        req.query,
        readCookie(req.headers.cookie, this.client.loginCookie),
      );
      const extra = (await this.afterLogin?.(session)) ?? {};
      res.setHeader("Set-Cookie", [
        clearLogin,
        clearRetry,
        cookieHeader(this.config.sessionCookie, this.client.sealSession({ ...session, ...extra } as Session), {
          maxAgeSeconds: this.config.sessionTtlSeconds,
          secure: this.config.secureCookie,
        }),
      ]);
      res.redirect(`${this.config.appUrl}${returnTo}`);
    } catch (error) {
      // 后退或刷新会再次打开已经用过的回调。已经登录就直接回去，否则重新走一次登录。
      if (this.session(req)) {
        res.setHeader("Set-Cookie", [clearLogin, clearRetry]);
        res.redirect(`${this.config.appUrl}/`);
        return;
      }
      if (error instanceof StaleLoginError && readCookie(req.headers.cookie, this.retryCookie) !== "1") {
        await this.login({ headers: req.headers, query: { returnTo: "/" } }, res, true);
        return;
      }
      const message = error instanceof Error ? error.message : "登录失败";
      res.setHeader("Set-Cookie", [clearLogin, clearRetry]);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.status(403).send(loginErrorPage(message, `${this.config.appUrl}/`));
    }
  }

  session<T extends object = object>(req: AuthRequest) {
    const session = this.client.readSession(readCookie(req.headers.cookie, this.config.sessionCookie));
    if (!session || this.revocation?.isRevoked(session)) {
      return null;
    }
    return session as Session & T;
  }

  /** 清掉本应用的会话，返回 Keycloak 退出地址，由前端跳过去结束 SSO 会话。 */
  async logout(req: AuthRequest, res: AuthResponse) {
    const session = this.client.readSession(readCookie(req.headers.cookie, this.config.sessionCookie));
    if (session?.sid) {
      this.revocation?.revokeSid(session.sid);
    }
    res.setHeader("Set-Cookie", clearCookieHeader(this.config.sessionCookie, this.config.secureCookie));
    return { logoutUrl: await this.client.logoutUrl(session?.idToken) };
  }

  /** Keycloak 在任一应用退出后，通知其他应用作废同一登录下的会话。 */
  async backchannelLogout(logoutToken: unknown) {
    if (typeof logoutToken !== "string" || !logoutToken) {
      throw new Error("退出通知里没有 logout_token");
    }
    const notice = await this.client.verifyLogoutToken(logoutToken);
    if (notice.sid) {
      this.revocation?.revokeSid(notice.sid);
      return;
    }
    this.revocation?.revokeSubject(notice.sub);
  }
}
