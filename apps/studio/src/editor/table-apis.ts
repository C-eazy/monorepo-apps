import type { TableApis, WriteSource } from "@ai-admin/page-schema";
import type { BizApi } from "../api/biz-apis";

export function resourceBaseOf(url: string) {
  const trimmed = url.trim();
  if (!trimmed) {
    return "";
  }
  const [path, search = ""] = trimmed.split("?");
  const base = path.replace(/\/$/, "").replace(/\/query$/i, "");
  return search ? `${base}?${search}` : base;
}

function pathOf(url: string) {
  return url.trim().split("?")[0]?.replace(/\/$/, "") ?? "";
}

function matchApi(apis: BizApi[], method: BizApi["method"], url: string) {
  const path = pathOf(url);
  return (
    apis.find((item) => item.method === method && item.url === url) ??
    apis.find((item) => item.method === method && pathOf(item.url) === path)
  );
}

function writeOf(api: BizApi | undefined, url: string, method: NonNullable<WriteSource["method"]>): WriteSource {
  if (api) {
    return { url: api.url, method: api.method };
  }
  return { url, method };
}

export function defaultTableApis(apis: BizApi[], listUrl: string): TableApis {
  const base = resourceBaseOf(listUrl);
  const path = pathOf(base);
  const search = base.includes("?") ? base.slice(base.indexOf("?")) : "";
  const withSearch = (value: string) => (search ? `${value}${search}` : value);
  const resource = withSearch(path);
  const exportUrl = withSearch(`${path}/export`);
  const exportApi =
    apis.find((item) => item.kind === "export" && item.url === exportUrl) ??
    apis.find((item) => item.kind === "export" && pathOf(item.url) === pathOf(exportUrl));
  const importUrl = withSearch(`${path}/import`);
  const importApi =
    apis.find((item) => item.kind === "import" && item.url === importUrl) ??
    apis.find((item) => item.kind === "import" && pathOf(item.url) === pathOf(importUrl));
  return {
    create: writeOf(matchApi(apis, "POST", resource), resource, "POST"),
    update: writeOf(matchApi(apis, "PUT", resource), resource, "PUT"),
    remove: writeOf(matchApi(apis, "DELETE", resource), resource, "DELETE"),
    export: writeOf(exportApi, exportUrl, "POST"),
    ...(importApi ? { import: writeOf(importApi, importUrl, "POST") } : {}),
  };
}

export function compactWriteSource(source: WriteSource | undefined): WriteSource | undefined {
  const url = source?.url?.trim() ?? "";
  if (!url) {
    return undefined;
  }
  return source?.method ? { url, method: source.method } : { url };
}

export function compactTableApis(apis: TableApis | undefined): TableApis | undefined {
  if (!apis) {
    return undefined;
  }
  const next: TableApis = {
    create: compactWriteSource(apis.create),
    update: compactWriteSource(apis.update),
    remove: compactWriteSource(apis.remove),
    export: compactWriteSource(apis.export),
    import: compactWriteSource(apis.import),
  };
  if (!next.create && !next.update && !next.remove && !next.export && !next.import) {
    return undefined;
  }
  return next;
}
