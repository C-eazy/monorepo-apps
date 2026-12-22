# @ai-admin/auth-kit

登录共用逻辑。封装 Keycloak（OIDC）登录流程、会话密封和 Cookie。

`page-api` 和 `admin-api` 用它，两边各自配置自己的客户端、回调地址和会话 Cookie。

包入口是 `src/index.ts`，直接以 TypeScript 源码被工作区引用。本包没有运行时依赖，类型检查用 `pnpm --dir packages/auth-kit typecheck`。

## 导出

| 导出 | 作用 |
| --- | --- |
| `readOidcConfig` | 从环境变量读出发行方、客户端、回调、会话密钥 |
| `OidcClient` | 发现端点、换令牌、校验退出通知 |
| `AuthFlow` | 登录跳转、回调、当前会话、退出、后台退出 |
| `seal` / `unseal` | 把会话写成签名 Cookie，并在读取时校验 |
| `cookieHeader` / `readCookie` / `clearCookieHeader` | Cookie 读写 |
| `SessionRevocation` | 把已退出的会话记到文件，进程重启后仍然有效 |
| `safeReturnTo` | 限制登录后的回跳地址 |

`AuthFlow` 的第三个参数是登录成功后的钩子。`admin-api` 用它把当前租户写进会话；钩子抛错则拒绝登录。

## 环境变量

调用方需要提供：

| 变量 | 说明 |
| --- | --- |
| `OIDC_ISSUER` | 例如 `http://127.0.0.1:8080/realms/ai-admin` |
| `OIDC_INTERNAL_ISSUER` | 服务端访问 Keycloak 的地址。容器里用 `http://keycloak:8080/realms/ai-admin`。不填则和 `OIDC_ISSUER` 相同 |
| `OIDC_CLIENT_ID` / `OIDC_CLIENT_SECRET` | Keycloak 客户端 |
| `OIDC_REDIRECT_URI` | 必须和客户端里登记的回调完全一致 |
| `APP_URL` | 登录和退出后回到的前端地址 |
| `SESSION_SECRET` | 签名会话 Cookie |
| `SESSION_COOKIE` | Cookie 名 |
| `SESSION_TTL_SECONDS` | 会话有效期 |
| `COOKIE_SECURE` | HTTPS 时设为 `true` |

本地 Keycloak 在 `http://127.0.0.1:8080`，管理账号 `admin` / `admin`。Studio 用客户端 `studio`，管理端用客户端 `admin-web`。

整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
