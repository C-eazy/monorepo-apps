# agent-api

页面生成服务。基于 [Mastra](https://mastra.ai)，`mastra dev` 默认端口 `4111`。

`pageDesignerAgent` 根据自然语言需求和组件目录生成页面 Spec。结构或业务校验不通过时最多自动修 3 次。生成结果必须能被 `@ai-admin/page-schema` 的 `SpecSchema` 解析。

仓库里还留着 Mastra 模板自带的通用 Agent（本地工作区、记忆、定时任务）。运行时数据存在 PostgreSQL 数据库 `ai_admin_agent` 的 `mastra_runtime` schema。

本包的 `AGENTS.md` 是给编码助手用的 Mastra 说明，和页面生成无关。具体生成入口以代码里的路由为准。本文只写公共规则。

## 启动

```bash
docker compose up -d
pnpm dev:agent
```

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | `mastra dev`，默认 `4111` |
| `pnpm build` | 打包 |
| `pnpm start` | 运行打包结果 |

需要 Node `>= 22.13.0`。不要升级本包里的 Mastra 版本，除非单独安排。

## 环境变量

`.env.example` 里有模型密钥。本地 `.env` 还需要数据库地址：

| 变量 | 说明 |
| --- | --- |
| `SILICONFLOW_CN_API_KEY` | 硅基流动国内节点。页面设计 Agent 使用 `siliconflow-cn/deepseek-ai/DeepSeek-V3.2` |
| `OPENAI_API_KEY` | 模板通用 Agent 使用 |
| `DATABASE_URL` | `postgresql://ai_admin:local_dev_password@localhost:5432/ai_admin_agent` |
| `MASTRA_AUTO_DETECT_URL` | 设为 `true`。Studio 用浏览器当前地址访问 API，`127.0.0.1:4111` 和 `localhost:4111` 都能打开 |

## 生成规则

- `requirement` 为 5 到 5000 个字符
- `requiredComponentTypes` 可选，生成结果里必须出现这些组件类型
- 成功时返回 `{ success, message, data.schema }`，`schema` 含 `root` 和 `elements`
- 生成时调用 `get-component-catalog` 和 `get-component-detail`
- 组件目录来自 `@ai-admin/page-schema`，不要在 Agent 里另写一份组件清单
- 不要升级本包里的 Mastra 版本，除非单独安排
- Agent、工具、工作流和评分器都注册到 `src/mastra/index.ts`

## 目录

| 路径 | 内容 |
| --- | --- |
| `src/api/page-routes.ts` | `/pages/generate` |
| `src/mastra/agents/page-designer-agent.ts` | 页面设计 Agent 和自动修复 |
| `src/mastra/validators/page-validator.ts` | 业务校验 |
| `src/mastra/tools/` | 组件目录和详情工具 |
| `src/mastra/index.ts` | 注册 Agent、存储和路由 |

整体仓库说明见根目录 [`PROJECTS.md`](../../PROJECTS.md)。
