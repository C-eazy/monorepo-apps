export type ImportUpload = { originalname?: string; buffer?: Buffer; size?: number };

export const importBodySchema = {
  type: "object",
  required: ["file"] as string[],
  properties: {
    file: { type: "string", format: "binary" },
    columns: { type: "string", description: "表格列 JSON，例如 [{\"field\":\"supplyCenterCode\",\"title\":\"供应中心编号\"}]" },
    menuName: { type: "string" },
  },
} as const;
