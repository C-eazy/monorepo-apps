import { request } from "./pages";

export type BizApiKind = "list" | "detail" | "write" | "overview" | "export" | "import";

export type BizApi = {
  id: string;
  name: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  url: string;
  kind: BizApiKind;
  dataKey?: string;
  listKey?: string;
  totalKey?: string;
  valueKey?: string;
  labelKey?: string;
  useFieldList?: boolean;
  fields?: { name: string; label: string; type?: "text" | "enum" | "datetime" | "date" | "boolean" }[];
};

export type BizApiUsage = "list" | "options" | "source" | "event" | "write" | "export" | "import";

export function listBizApis() {
  return request<BizApi[]>("/apis");
}

export function apisForUsage(apis: BizApi[], usage: BizApiUsage) {
  if (usage === "event") {
    return apis;
  }
  if (usage === "source") {
    return apis.filter((item) => item.kind === "list" || item.kind === "overview");
  }
  if (usage === "write") {
    return apis.filter((item) => item.kind === "write");
  }
  if (usage === "export") {
    return apis.filter((item) => item.kind === "export");
  }
  if (usage === "import") {
    return apis.filter((item) => item.kind === "import");
  }
  return apis.filter((item) => item.kind === "list");
}

export function matchBizApi(apis: BizApi[], url: string, method?: string) {
  const current = url.trim();
  if (!current) {
    return undefined;
  }
  return apis.find((item) => item.url === current && (!method || item.method === method)) ?? apis.find((item) => item.url === current);
}
