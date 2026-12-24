---
name: markdown-docs
description: 项目 Markdown 只写公共规则，方便 AI 理解约定。接口清单放到 /docs 和 GET /apis，不要把每个接口写进 README。Use when creating or editing README.md, PROJECTS.md, AGENTS.md, or any .md documentation, and when the user mentions md文件, README, 文档, 公共规则, or 接口清单.
---

# Markdown 文档规则

适用于仓库里的 `README.md`、`PROJECTS.md`、各应用和包的说明文档。给编码助手看的规则写进文档，具体接口以代码和接口文档为准。

md 文件写的应该是公共的东西，不是只要有接口就写进来。md 文件是方便 AI 理解规则。

## 写什么

- 这个服务或包负责什么、不负责什么
- 启动方式、端口、环境变量
- 命名、响应信封、登录、租户、权限这类跨模块约定
- 列表、批量写入、导出、建表、代理转发这类公共做法
- 新增模块时要遵守的步骤
- 去哪里查具体接口：`/docs`、`GET /apis`、对应源码

## 不写什么

- 不要按资源罗列「方法 / 路径 / 说明」接口表
- 不要因为新增了一个接口，就往 README 补一行路径
- 不要把某个业务表的字段、校验、示例数据写成公共规则
- 不要在 `PROJECTS.md` 里展开某个服务的全部路径

单个对外契约如果没有 `/docs`，例如页面生成的入参和出参，可以写成规则和形状，仍然不要扩成接口目录。

## 写法

服务 README 开头先说明职责，并写明：具体路径、请求体和字段以 `GET /docs` 为准。本文只写公共规则。

后面按公共主题写，例如命名、响应、登录和租户、列表查询、批量写入、导出、建表、新增模块。

`PROJECTS.md` 只写仓库怎么串起来，以及每个应用的职责。细节指向该应用自己的 README。

## 步骤

1. 先判断这次改动是公共约定，还是某一个接口
2. 公共约定写进对应 README 或 `PROJECTS.md`
3. 某一个接口的路径、字段、示例留给 `/docs`、Swagger 装饰器和源码
4. 改完后检查文档里没有新的接口清单表
