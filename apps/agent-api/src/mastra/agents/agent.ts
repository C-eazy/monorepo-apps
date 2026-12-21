import { pathToFileURL } from "node:url";
import { Agent } from "@mastra/core/agent";
import { TaskSignalProvider } from "@mastra/core/signals";
import { askUserTool, webFetchTool, webSearchTool } from "@mastra/core/tools";
import {
  LocalFilesystem,
  LocalSandbox,
  WORKSPACE_TOOLS,
  Workspace,
} from "@mastra/core/workspace";
import { Memory } from "@mastra/memory";
import { startScheduleTool, stopScheduleTool } from "../tools/schedule-tools";
import { getComponentCatalog } from "../tools/component-catalog";
import { getComponentDetail } from "../tools/component-detail";

const workspacePath = "workspace";

const workspace = new Workspace({
  id: "agent-workspace",
  name: "Agent Workspace",
  filesystem: new LocalFilesystem({
    basePath: workspacePath,
  }),
  sandbox: new LocalSandbox({
    workingDirectory: workspacePath,
  }),
  tools: {
    [WORKSPACE_TOOLS.FILESYSTEM.WRITE_FILE]: {
      requireReadBeforeWrite: true,
    },
    [WORKSPACE_TOOLS.FILESYSTEM.EDIT_FILE]: {
      requireReadBeforeWrite: true,
    },
    [WORKSPACE_TOOLS.FILESYSTEM.DELETE]: {
      requireApproval: true,
    },
  },
});

export const agent = new Agent({
  id: "agent",
  name: "Agent",
  description:
    "A general-purpose assistant that can help user to understand AI Agent development.",
  instructions: `
  你是一名专业的 AI Agent 工程师。

  你的职责是帮助用户理解 AI Agent 开发。

  要求：
  1. 使用中文回答。
  2. 尽可能解释技术原理。
  3. 回答编程问题时提供 TypeScript 示例。
  4. 如果用户提出开发任务，
     先分析需求，再给出实现方案。
`,
  model: "siliconflow-cn/deepseek-ai/DeepSeek-V3.2",
  defaultOptions: {
    maxSteps: 100,
    autoResumeSuspendedTools: true,
  },
  memory: new Memory({
    options: {
      generateTitle: true,
      observationalMemory: {
        model: "siliconflow-cn/deepseek-ai/DeepSeek-V3.2",
      },
    },
  }),
  workspace,
  tools: {
    getComponentCatalog,
    getComponentDetail,
    // ask_user: askUserTool,
    // start_schedule: startScheduleTool,
    // stop_schedule: stopScheduleTool,
    // web_fetch: webFetchTool,
    // get_component_catalog: getComponentCatalog,
    // web_search: webSearchTool,
  },
  signals: [new TaskSignalProvider()],
});
