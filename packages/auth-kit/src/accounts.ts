export type DirectoryUser = {
  sub: string;
  username: string;
  displayName: string;
  email: string | null;
  enabled: boolean;
};

type User = {
  id: string;
  username: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  enabled: boolean;
  serviceAccountClientId?: string;
};

type Register = (account: DirectoryUser) => Promise<unknown>;

function profile(user: User): DirectoryUser {
  const first = user.firstName?.trim() || "";
  const last = user.lastName?.trim() || "";
  const name = /[\u3400-\u9fff]/.test(first + last) ? last + first : `${first} ${last}`.trim();
  return {
    sub: user.id, username: user.username, displayName: name || user.username,
    email: user.email || null, enabled: user.enabled,
  };
}

function human(user: User) {
  return user.id && user.username && !user.serviceAccountClientId && !user.username.startsWith("service-account-");
}

/** 两个应用共用身份目录，业务角色仍由各自的权限服务维护。 */
export class AccountDirectory {
  private readonly admins: Set<string>;
  private readonly issuer: string;
  private readonly usersUrl: string;
  private cached?: { token: string; until: number };

  constructor(
    private readonly error: (message: string, status: number) => Error,
    private readonly env = process.env,
  ) {
    this.admins = new Set(env.ACCOUNT_ADMIN_SUBS?.split(",").map((id) => id.trim()).filter(Boolean));
    this.issuer = (env.OIDC_INTERNAL_ISSUER?.trim() || env.OIDC_ISSUER || "").replace(/\/$/, "");
    this.usersUrl = this.issuer.replace(/\/realms\/([^/]+)$/, "/admin/realms/$1/users");
  }

  private async token() {
    if (this.cached && this.cached.until > Date.now()) return this.cached.token;
    const env = this.env;
    if (this.usersUrl === this.issuer) throw this.error("请检查 Keycloak 地址", 503);
    const body = new URLSearchParams();
    let issuer = this.issuer;
    if (env.DIRECTORY_CLIENT_ID && env.DIRECTORY_CLIENT_SECRET) {
      body.set("grant_type", "client_credentials");
      body.set("client_id", env.DIRECTORY_CLIENT_ID);
      body.set("client_secret", env.DIRECTORY_CLIENT_SECRET);
    } else if (env.NODE_ENV !== "production" && env.KEYCLOAK_ADMIN_USERNAME && env.KEYCLOAK_ADMIN_PASSWORD &&
      ["127.0.0.1", "localhost", "keycloak"].includes(new URL(issuer).hostname)) {
      // 兼容已有本地开发环境；生产只接受专用服务账号。
      issuer = issuer.replace(/\/realms\/[^/]+$/, "/realms/master");
      body.set("grant_type", "password");
      body.set("client_id", "admin-cli");
      body.set("username", env.KEYCLOAK_ADMIN_USERNAME);
      body.set("password", env.KEYCLOAK_ADMIN_PASSWORD);
    } else {
      throw this.error("请配置 Keycloak 用户目录服务账号", 503);
    }
    const response = await fetch(`${issuer}/protocol/openid-connect/token`, {
      method: "POST", body, redirect: "error", signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    const data = response?.ok ? await response.json().catch(() => null) : null;
    if (!data?.access_token) throw this.error("用户目录认证失败，请检查服务账号配置", 503);
    this.cached = { token: data.access_token, until: Date.now() + (data.expires_in - 5) * 1000 };
    return this.cached.token;
  }

  private async request(path: string, method = "GET", payload?: unknown) {
    const token = await this.token();
    const response = await fetch(this.usersUrl + path, {
      method, redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: payload === undefined ? undefined : JSON.stringify(payload),
    }).catch(() => null);
    if (response?.status === 401) this.cached = undefined;
    if (response?.status === 409) throw this.error("登录名或邮箱已存在，请使用「登记成员」或更换账号信息", 409);
    if (response?.status === 400) throw this.error("请检查登录名、邮箱和初始密码是否符合账号策略", 400);
    if (response?.status === 404) throw this.error("账号不存在，请刷新后重试", 404);
    if (!response?.ok) throw this.error("用户目录请求失败，请检查 Keycloak 连接与服务账号权限", 503);
    return response;
  }

  private assertManager(actor: string) {
    if (!this.admins.has(actor)) throw this.error("仅平台账号管理员可操作", 403);
  }

  async list(selfSub: string, writable: boolean) {
    const canManage = writable && this.admins.has(selfSub);
    const users: DirectoryUser[] = [];
    if (canManage) {
      for (let first = 0; ; first += 100) {
        const batch: User[] = await (await this.request(`?first=${first}&max=100&briefRepresentation=true`)).json();
        users.push(...batch.filter(human).map(profile));
        if (batch.length < 100) break;
      }
    }
    return { canManage, selfSub, users };
  }

  async register(input: { username?: unknown }, save: Register) {
    const username = typeof input?.username === "string" ? input.username.trim() : "";
    if (!username || username.length > 255) throw this.error("请输入登录名", 400);
    const query = new URLSearchParams({ username, exact: "true" });
    const users: User[] = await (await this.request(`?${query}`)).json();
    const user = users.find((item) => human(item) && item.enabled && item.username.toLowerCase() === username.toLowerCase());
    if (!user) throw this.error("未找到该登录名对应的可用账号", 404);
    return save(profile(user));
  }

  async create(actor: string, input: Record<string, unknown>, save: Register) {
    this.assertManager(actor);
    const field = (key: string) => typeof input?.[key] === "string" ? input[key].trim() : "";
    const username = field("username");
    const name = field("displayName") || username;
    const email = field("email");
    const password = input?.password;
    if (!/^[^\s/\\]{3,255}$/.test(username) || /^service-account-/i.test(username)) throw this.error("请输入有效的登录名（3–255 位）", 400);
    if (name.length > 255 || email.length > 255 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      throw this.error("请检查姓名和邮箱", 400);
    }
    if (typeof password !== "string" || password.trim().length < 8 || password.length > 256) {
      throw this.error("初始密码需为 8–256 位", 400);
    }
    const chinese = /^[\u3400-\u9fff]{2,}$/.test(name);
    const split = chinese ? 1 : name.lastIndexOf(" ");
    const response = await this.request("", "POST", {
      username, email: email || undefined, enabled: true,
      firstName: chinese ? name.slice(1) : split > 0 ? name.slice(0, split) : name,
      lastName: chinese ? name[0] : split > 0 ? name.slice(split + 1) : undefined,
      credentials: [{ type: "password", value: password, temporary: true }],
    });
    const sub = response.headers.get("location")?.split("/").pop();
    try {
      if (!sub) throw new Error();
      return await save({ sub, username, displayName: name, email: email || null, enabled: true });
    } catch {
      throw this.error("账号已创建，成员登记失败。请使用「登记成员」重试，无需重新创建", 503);
    }
  }

  async setEnabled(actor: string, id: string, enabled: unknown) {
    this.assertManager(actor);
    if (typeof enabled !== "boolean" || !/^[0-9a-f-]{36}$/i.test(id)) throw this.error("账号或状态无效", 400);
    const path = `/${id}`;
    const target: User = await (await this.request(path)).json();
    if (!human(target) || this.admins.has(target.id) || target.id === actor) {
      throw this.error("不能在此修改本人、平台账号管理员或服务账号的状态", 403);
    }
    await this.request(path, "PUT", { enabled });
    if (!enabled) {
      try {
        await this.request(`${path}/logout`, "POST");
      } catch {
        throw this.error("账号已停用，但会话注销失败，请在 Keycloak 检查在线会话", 503);
      }
    }
    return { sub: target.id, enabled };
  }
}
