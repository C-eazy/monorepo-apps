import { createHash, createPublicKey, randomBytes, verify, type JsonWebKeyInput, type KeyObject } from "node:crypto";
import { seal, unseal } from "./seal";

export type OidcConfig = {
  /** 例如 http://127.0.0.1:8080/realms/ai-admin */
  issuer: string;
  /** 服务端访问 Keycloak 的地址。容器里通常是 http://keycloak:8080/realms/ai-admin */
  internalIssuer: string;
  clientId: string;
  clientSecret: string;
  /** Keycloak 登录后回到的地址，要和客户端里登记的完全一致 */
  redirectUri: string;
  /** 前端地址，登录和退出后回到这里 */
  appUrl: string;
  sessionSecret: string;
  sessionCookie: string;
  sessionTtlSeconds: number;
  secureCookie: boolean;
};

export type SessionUser = {
  sub: string;
  name: string;
  email: string | null;
};

export type Session = SessionUser & {
  idToken: string;
  /** Keycloak 会话 ID。后台退出通知靠它找到要作废的会话。 */
  sid: string;
  /** 登录时间，秒。按用户作废时，早于退出时刻的会话失效。 */
  loggedInAt: number;
};

export type LogoutNotice = {
  sid: string;
  sub: string;
};

type Discovery = {
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
  end_session_endpoint: string;
};

type LoginTransaction = {
  state: string;
  nonce: string;
  verifier: string;
  returnTo: string;
};

type IdTokenClaims = {
  iss: string;
  sub: string;
  aud: string | string[];
  exp: number;
  nonce?: string;
  sid?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  preferred_username?: string;
  email?: string;
};

type LogoutTokenClaims = {
  iss: string;
  sub?: string;
  aud: string | string[];
  iat?: number;
  sid?: string;
  nonce?: string;
  events?: Record<string, unknown>;
};

const cjk = /[\u3400-\u9fff]/;

/** 中文姓名按“姓名”连写，其他按令牌里的 name。 */
function displayName(claims: IdTokenClaims) {
  const given = claims.given_name?.trim() ?? "";
  const family = claims.family_name?.trim() ?? "";
  if (cjk.test(given + family)) {
    return `${family}${given}`;
  }
  return claims.name?.trim() || claims.preferred_username || claims.sub;
}

const loginTtlSeconds = 600;

export function readOidcConfig(env: NodeJS.ProcessEnv, sessionCookie: string): OidcConfig {
  const required = (name: string) => {
    const value = env[name]?.trim();
    if (!value) {
      throw new Error(`缺少环境变量 ${name}`);
    }
    return value;
  };
  return {
    issuer: required("OIDC_ISSUER").replace(/\/$/, ""),
    internalIssuer: (env.OIDC_INTERNAL_ISSUER?.trim() || required("OIDC_ISSUER")).replace(/\/$/, ""),
    clientId: required("OIDC_CLIENT_ID"),
    clientSecret: required("OIDC_CLIENT_SECRET"),
    redirectUri: required("OIDC_REDIRECT_URI"),
    appUrl: required("APP_URL").replace(/\/$/, ""),
    sessionSecret: required("SESSION_SECRET"),
    sessionCookie: env.SESSION_COOKIE?.trim() || sessionCookie,
    sessionTtlSeconds: Number(env.SESSION_TTL_SECONDS ?? 28800),
    secureCookie: env.COOKIE_SECURE === "true",
  };
}

/** 回调对不上这次登录，常见于后退、刷新或登录记录过期。可以重新发起登录。 */
export class StaleLoginError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StaleLoginError";
  }
}

/** 只接受站内相对路径，防止登录后被带去别的网站。 */
export function safeReturnTo(value: unknown) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

function randomToken() {
  return randomBytes(32).toString("base64url");
}

function rewriteOrigin(url: string, origin: string) {
  const parsed = new URL(url);
  const target = new URL(origin);
  parsed.protocol = target.protocol;
  parsed.host = target.host;
  return parsed.toString();
}

/** 浏览器跳转走对外地址，换令和取公钥走服务端能访问的地址。 */
function rewriteDiscovery(metadata: Discovery, config: OidcConfig): Discovery {
  const publicOrigin = new URL(config.issuer).origin;
  const internalOrigin = new URL(config.internalIssuer).origin;
  return {
    authorization_endpoint: rewriteOrigin(metadata.authorization_endpoint, publicOrigin),
    end_session_endpoint: rewriteOrigin(metadata.end_session_endpoint, publicOrigin),
    token_endpoint: rewriteOrigin(metadata.token_endpoint, internalOrigin),
    jwks_uri: rewriteOrigin(metadata.jwks_uri, internalOrigin),
  };
}

function decodePart<T>(part: string): T {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as T;
}

export class OidcClient {
  private discovery?: Promise<Discovery>;
  private keys = new Map<string, KeyObject>();

  constructor(readonly config: OidcConfig) {}

  get loginCookie() {
    return `${this.config.sessionCookie}_login`;
  }

  private metadata() {
    this.discovery ??= fetch(`${this.config.internalIssuer}/.well-known/openid-configuration`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`读取 OIDC 配置失败：${response.status}`);
        }
        return response.json() as Promise<Discovery>;
      })
      .then((metadata) => rewriteDiscovery(metadata, this.config))
      .catch((error: unknown) => {
        this.discovery = undefined;
        throw error;
      });
    return this.discovery;
  }

  /** 返回 Keycloak 登录地址，以及要写进短期 Cookie 的登录事务。 */
  async startLogin(returnTo: unknown) {
    const metadata = await this.metadata();
    const transaction: LoginTransaction = {
      state: randomToken(),
      nonce: randomToken(),
      verifier: randomToken(),
      returnTo: safeReturnTo(returnTo),
    };
    const url = new URL(metadata.authorization_endpoint);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      scope: "openid profile email",
      state: transaction.state,
      nonce: transaction.nonce,
      code_challenge: createHash("sha256").update(transaction.verifier).digest("base64url"),
      code_challenge_method: "S256",
    }).toString();
    return {
      url: url.toString(),
      transaction: seal(transaction, this.config.sessionSecret, loginTtlSeconds),
      transactionTtlSeconds: loginTtlSeconds,
    };
  }

  /** 校验回调里的 state，用授权码换令牌，返回登录的人和登录前想去的页面。 */
  async finishLogin(query: { code?: unknown; state?: unknown; error?: unknown }, transactionCookie: string | undefined) {
    if (typeof query.error === "string") {
      throw new Error(`登录没有完成：${query.error}`);
    }
    const transaction = unseal<LoginTransaction>(transactionCookie, this.config.sessionSecret);
    if (!transaction || typeof query.state !== "string" || query.state !== transaction.state) {
      throw new StaleLoginError("登录已过期，请重新登录");
    }
    if (typeof query.code !== "string" || !query.code) {
      throw new StaleLoginError("回调里没有授权码");
    }

    const metadata = await this.metadata();
    const response = await fetch(metadata.token_endpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: query.code,
        redirect_uri: this.config.redirectUri,
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        code_verifier: transaction.verifier,
      }),
    });
    const tokens = (await response.json().catch(() => null)) as { id_token?: string; error_description?: string } | null;
    if (!response.ok || !tokens?.id_token) {
      throw new StaleLoginError(`换取令牌失败：${tokens?.error_description ?? response.status}`);
    }

    const claims = await this.verifyIdToken(tokens.id_token, transaction.nonce);
    const session: Session = {
      sub: claims.sub,
      name: displayName(claims),
      email: claims.email ?? null,
      idToken: tokens.id_token,
      sid: claims.sid ?? "",
      loggedInAt: Math.floor(Date.now() / 1000),
    };
    return { session, returnTo: transaction.returnTo };
  }

  sealSession(session: Session) {
    return seal(session, this.config.sessionSecret, this.config.sessionTtlSeconds);
  }

  readSession(cookie: string | undefined) {
    const session = unseal<Session>(cookie, this.config.sessionSecret);
    // 旧会话没有登录时间，无法响应后台退出，要求重新登录。
    if (!session || typeof session.loggedInAt !== "number") {
      return null;
    }
    return session;
  }

  /**
   * 校验 Keycloak 后台退出通知里的 logout token。
   * 通过后返回要作废的 sid 和 sub。
   */
  async verifyLogoutToken(token: string): Promise<LogoutNotice> {
    const claims = await this.verifySignedToken(token);
    const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (claims.iss !== this.config.issuer) {
      throw new Error("退出通知的签发方不对");
    }
    if (!audience.includes(this.config.clientId)) {
      throw new Error("退出通知不是发给这个应用的");
    }
    if (typeof claims.iat !== "number" || claims.iat * 1000 < Date.now() - 5 * 60_000) {
      throw new Error("退出通知已过期");
    }
    if (claims.nonce) {
      throw new Error("退出通知不能带 nonce");
    }
    const events = claims.events;
    if (!events || typeof events !== "object" || !("http://schemas.openid.net/event/backchannel-logout" in events)) {
      throw new Error("退出通知缺少事件声明");
    }
    const sid = typeof claims.sid === "string" ? claims.sid : "";
    const sub = typeof claims.sub === "string" ? claims.sub : "";
    if (!sid && !sub) {
      throw new Error("退出通知没有会话");
    }
    return { sid, sub };
  }

  /** Keycloak 退出地址。退出后回到前端首页。 */
  async logoutUrl(idToken: string | undefined) {
    const metadata = await this.metadata();
    const url = new URL(metadata.end_session_endpoint);
    url.search = new URLSearchParams({
      client_id: this.config.clientId,
      post_logout_redirect_uri: `${this.config.appUrl}/`,
      ...(idToken ? { id_token_hint: idToken } : {}),
    }).toString();
    return url.toString();
  }

  private async signingKey(kid: string) {
    const cached = this.keys.get(kid);
    if (cached) {
      return cached;
    }
    const metadata = await this.metadata();
    const response = await fetch(metadata.jwks_uri);
    const jwks = (await response.json()) as { keys: (JsonWebKeyInput["key"] & { kid?: string; kty?: string; use?: string })[] };
    this.keys.clear();
    for (const jwk of jwks.keys) {
      if (jwk.kid && jwk.kty === "RSA" && jwk.use !== "enc") {
        this.keys.set(jwk.kid, createPublicKey({ key: jwk, format: "jwk" }));
      }
    }
    const key = this.keys.get(kid);
    if (!key) {
      throw new Error("找不到令牌的签名公钥");
    }
    return key;
  }

  private async verifySignedToken(token: string) {
    const [headerPart, payloadPart, signaturePart] = token.split(".");
    if (!headerPart || !payloadPart || !signaturePart) {
      throw new Error("令牌格式不对");
    }
    const header = decodePart<{ alg?: string; kid?: string }>(headerPart);
    if (header.alg !== "RS256" || !header.kid) {
      throw new Error("不支持的令牌签名算法");
    }
    const key = await this.signingKey(header.kid);
    const valid = verify(
      "RSA-SHA256",
      Buffer.from(`${headerPart}.${payloadPart}`),
      key,
      Buffer.from(signaturePart, "base64url"),
    );
    if (!valid) {
      throw new Error("令牌签名不对");
    }
    return decodePart<IdTokenClaims & LogoutTokenClaims>(payloadPart);
  }

  private async verifyIdToken(idToken: string, nonce: string) {
    const claims = await this.verifySignedToken(idToken);
    const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (claims.iss !== this.config.issuer) {
      throw new Error("令牌签发方不对");
    }
    if (!audience.includes(this.config.clientId)) {
      throw new Error("令牌不是发给这个应用的");
    }
    if (claims.exp * 1000 < Date.now() - 30_000) {
      throw new Error("令牌已过期");
    }
    if (claims.nonce !== nonce) {
      throw new Error("令牌 nonce 不匹配");
    }
    return claims as IdTokenClaims;
  }
}
