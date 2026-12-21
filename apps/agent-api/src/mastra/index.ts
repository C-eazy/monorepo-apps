import { Mastra } from "@mastra/core/mastra";
import { LibSQLStore } from "@mastra/libsql";
import { DuckDBStore } from "@mastra/duckdb";
import { PostgresStore } from "@mastra/pg";
import { MastraCompositeStore } from "@mastra/core/storage";
import {
  MastraStorageExporter,
  MastraPlatformExporter,
  Observability,
  SensitiveDataFilter,
} from "@mastra/observability";
import { agent } from "./agents/agent";
import { startScheduleTool, stopScheduleTool } from "./tools/schedule-tools";
import { pageDesignerAgent } from "./agents/page-designer-agent";
import { pageRoutes } from "../api/page-routes";

export const mastra = new Mastra({
  bundler: {
    externals: ["@duckdb/node-bindings"],
  },
  agents: { agent, pageDesignerAgent },
  tools: { startScheduleTool, stopScheduleTool },
  storage: new PostgresStore({
    id: "ai-admin-agent-storage",
    connectionString: process.env.DATABASE_URL || "",
    schemaName: "mastra_runtime",
  }),
  server: {
    apiRoutes: pageRoutes,
  },
  observability: new Observability({
    configs: {
      default: {
        serviceName: "mastra",
        exporters: [new MastraStorageExporter(), new MastraPlatformExporter()],
        spanOutputProcessors: [new SensitiveDataFilter()],
      },
    },
  }),
});
