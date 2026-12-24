---
name: nestjs-api-paths
description: NestJS HTTP 接口路径名使用驼峰。Use when creating or changing controllers, routes, API catalogs, proxy paths, or when the user mentions 接口路径, 路径名, 驼峰, camelCase, or kebab-case.
---

# NestJS 接口路径驼峰

适用于 `admin-api`、`page-api`、`permission-api`、`client-permission-api`，以及调用这些接口的 `studio`、`admin-web`。

接口路径名采取驼峰方式。

## 规则

- 路径每一段用驼峰：`supplyCenters`、`userRoles`、`byKey`、`publishOptions`
- 单段单词保持原样：`materials`、`query`、`users`
- 路径参数保持原样：`:id`、`:key`
- 不要用短横线：`supply-centers`、`user-roles`、`by-key`、`publish-options`
- 请求和返回字段本来就是驼峰，路径也按同一套命名
- 目录名、文件名继续用短横线，例如 `src/modules/supply-centers/`
- 表名、字段名继续用下划线，例如 `md_supply_center`
- Keycloak 回调 `backchannel-logout` 保持协议原路径，不要改

## 写法

```ts
@Controller("supplyCenters")
export class SupplyCentersController {
  @Post("query")
  query() {}

  @Get(":id")
  get() {}
}
```

管理端和 Studio 里写 `/api/supplyCenters/query`。

## 步骤

1. 新增或修改 `@Controller`、`@Get`、`@Post`、`@Put`、`@Patch`、`@Delete` 时，路径段用驼峰
2. 同步改调用方和代理匹配。接口清单以 `/docs` 和 `GET /apis` 为准，README 只保留公共规则，写法见 `markdown-docs`
3. 运行检查：

```bash
node .cursor/skills/nestjs-api-paths/scripts/check-api-paths.mjs
```

4. 检查通过后再联调
