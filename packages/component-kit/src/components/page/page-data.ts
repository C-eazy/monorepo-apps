import { mergeParentQuery, stripParentQuery, type PageSource } from "@ai-admin/page-schema";
import { createContext, createElement, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { findList, readPath } from "../select/remote-options";
import { useParentLink } from "./parent-link-context";

function cleanQuery(query: Record<string, unknown>) {
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value == null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      const items = value.filter((item) => item != null && item !== "");
      if (items.length > 0) {
        next[key] = items;
      }
      continue;
    }
    next[key] = value;
  }
  return next;
}

function readTotal(body: unknown, totalKey?: string) {
  if (totalKey?.trim()) {
    const found = readPath(body, totalKey.trim());
    const number = typeof found === "number" ? found : Number(found);
    return Number.isFinite(number) ? number : undefined;
  }
  if (!body || typeof body !== "object") {
    return undefined;
  }
  const record = body as Record<string, unknown>;
  for (const key of ["total", "totalCount", "count"]) {
    if (typeof record[key] === "number") {
      return record[key];
    }
  }
  if (record.data && typeof record.data === "object") {
    const data = record.data as Record<string, unknown>;
    for (const key of ["total", "totalCount", "count"]) {
      if (typeof data[key] === "number") {
        return data[key];
      }
    }
  }
  return undefined;
}

export type PageDataShape = "list" | "object";

function asRecords(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) =>
    item && typeof item === "object" && !Array.isArray(item) ? [item as Record<string, unknown>] : [],
  );
}

function readObject(body: unknown, dataKey?: string) {
  const key = dataKey?.trim() || "data";
  const found = readPath(body, key);
  if (found !== undefined) {
    return found;
  }
  if (key === "data") {
    return body;
  }
  throw new Error(`结果字段「${key}」不存在`);
}

function recordsFromObject(data: unknown) {
  if (Array.isArray(data)) {
    return asRecords(data);
  }
  if (data && typeof data === "object" && Array.isArray((data as { list?: unknown }).list)) {
    return asRecords((data as { list: unknown }).list);
  }
  return [];
}

export async function loadPageData(
  source: PageSource,
  query: Record<string, unknown> = {},
  shape: PageDataShape = "list",
) {
  const url = source.url.trim();
  if (!url) {
    throw new Error("请填写接口地址");
  }
  const method = source.method ?? "GET";
  const params = cleanQuery(query);
  let requestUrl = url;
  let body: string | undefined;
  if (method === "GET") {
    const target = new URL(url, window.location.origin);
    for (const [key, value] of Object.entries(params)) {
      target.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
    requestUrl = target.toString();
  } else {
    body = JSON.stringify(params);
  }
  let response: Response;
  try {
    response = await fetch(requestUrl, {
      method,
      headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
      body,
    });
  } catch {
    throw new Error("请求失败，请检查地址或跨域设置");
  }
  if (!response.ok) {
    throw new Error(`请求失败：${response.status}`);
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("响应不是 JSON");
  }
  if (shape === "object") {
    const data = readObject(payload, source.dataKey);
    return { data, records: recordsFromObject(data), total: undefined };
  }
  const records = findList(payload, source.listKey).flatMap((item) =>
    item && typeof item === "object" && !Array.isArray(item) ? [item as Record<string, unknown>] : [],
  );
  return { records, total: readTotal(payload, source.totalKey), data: undefined };
}

const ALL_PAGE_SIZE = 100;
const ALL_PAGE_LIMIT = 50;

async function loadAllRecords(source: PageSource, query: Record<string, unknown>) {
  const records: Record<string, unknown>[] = [];
  let total: number | undefined;
  for (let page = 1; page <= ALL_PAGE_LIMIT; page += 1) {
    const result = await loadPageData(source, { ...query, page, pageSize: ALL_PAGE_SIZE }, "list");
    records.push(...result.records);
    total = result.total ?? records.length;
    if (result.records.length < ALL_PAGE_SIZE || records.length >= total) {
      break;
    }
  }
  return { records, total: total ?? records.length, data: undefined };
}

export type ListMode = "page" | "all";

export type DataWrite = {
  data?: unknown;
  records?: Record<string, unknown>[];
  total?: number;
  query?: Record<string, unknown>;
};

export type PageStateStore = {
  get: () => Record<string, unknown>;
  write: (path: string, value: unknown) => void;
};

function statePathParts(path: string) {
  const trimmed = path.trim();
  if (!trimmed) {
    return [];
  }
  if (trimmed.includes("/")) {
    return trimmed.split("/").filter(Boolean);
  }
  return trimmed.split(".").filter(Boolean);
}

function applyPath(state: Record<string, unknown>, path: string, value: unknown) {
  const parts = statePathParts(path);
  if (parts.length === 0) {
    return value && typeof value === "object" && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : state;
  }
  const next = { ...state };
  let cursor: Record<string, unknown> = next;
  for (let index = 0; index < parts.length - 1; index += 1) {
    const child = cursor[parts[index]];
    const nested = child && typeof child === "object" && !Array.isArray(child) ? { ...(child as Record<string, unknown>) } : {};
    cursor[parts[index]] = nested;
    cursor = nested;
  }
  cursor[parts[parts.length - 1]] = value;
  return next;
}

export function usePageData(
  source: PageSource | undefined,
  shape: PageDataShape = "list",
  listMode: ListMode = "page",
  options?: { manual?: boolean },
) {
  const manual = options?.manual === true;
  const [query, setQuery] = useState<Record<string, unknown>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [data, setData] = useState<unknown>();
  const [records, setRecords] = useState<Record<string, unknown>[]>([]);
  const [total, setTotal] = useState<number | undefined>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filled, setFilled] = useState(false);
  const url = source?.url?.trim() ?? "";
  const method = source?.method ?? "";
  const dataKey = source?.dataKey ?? "";
  const listKey = source?.listKey ?? "";
  const totalKey = source?.totalKey ?? "";
  const queryKey = JSON.stringify(query);
  const requestId = useRef(0);
  const skipRef = useRef<string | null>(null);
  const filledRef = useRef(false);
  const dataRef = useRef(data);
  const recordsRef = useRef(records);
  const totalRef = useRef(total);
  const queryRef = useRef(query);
  const pageRef = useRef(page);
  const pageSizeRef = useRef(pageSize);
  dataRef.current = data;
  recordsRef.current = records;
  totalRef.current = total;
  queryRef.current = query;
  pageRef.current = page;
  pageSizeRef.current = pageSize;

  const remember = (
    nextRecords: Record<string, unknown>[],
    nextTotal: number | undefined,
    nextQuery: Record<string, unknown>,
    nextData?: unknown,
  ) => {
    dataRef.current = nextData;
    recordsRef.current = nextRecords;
    totalRef.current = nextTotal;
    queryRef.current = nextQuery;
    filledRef.current = true;
    setFilled(true);
    setData(nextData);
    setRecords(nextRecords);
    setTotal(nextTotal);
    setQuery(nextQuery);
  };

  useEffect(() => {
    if (manual) {
      if (!filledRef.current) {
        filledRef.current = true;
        setFilled(true);
        setData(undefined);
        setRecords([]);
        setTotal(0);
        setLoading(false);
        setError("");
      }
      return;
    }
    if (!url || !source) {
      if (!filledRef.current) {
        setData(undefined);
        setRecords([]);
        setTotal(undefined);
        setLoading(false);
        setError("");
      }
      return;
    }
    const key = JSON.stringify(shape === "object" || listMode === "all" ? { query } : { query, page, pageSize });
    if (skipRef.current === key) {
      skipRef.current = null;
      return;
    }
    const token = ++requestId.current;
    let cancelled = false;
    setLoading(true);
    setError("");
    const request = shape === "object"
      ? loadPageData(source, query, shape)
      : listMode === "all"
        ? loadAllRecords(source, query)
        : loadPageData(source, { ...query, page, pageSize }, shape);
    request
      .then((result) => {
        if (cancelled || requestId.current !== token) {
          return;
        }
        const nextTotal = result.total ?? result.records.length;
        dataRef.current = result.data;
        recordsRef.current = result.records;
        totalRef.current = nextTotal;
        filledRef.current = true;
        setFilled(true);
        setData(result.data);
        setRecords(result.records);
        setTotal(nextTotal);
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (cancelled || requestId.current !== token) {
          return;
        }
        setData(undefined);
        setRecords([]);
        setTotal(0);
        setLoading(false);
        setError(reason instanceof Error ? reason.message : "请求失败");
      });
    return () => {
      cancelled = true;
    };
  }, [dataKey, listKey, listMode, manual, method, page, pageSize, queryKey, shape, source, totalKey, url]);

  return {
    active: Boolean(url),
    filled,
    data,
    records,
    total,
    loading,
    error,
    query,
    setError,
    live: () => ({
      data: dataRef.current,
      records: recordsRef.current,
      total: totalRef.current,
      query: queryRef.current,
    }),
    search: (values: Record<string, unknown>) => {
      setPage(1);
      setQuery(values);
    },
    changePage: (nextPage: number, nextPageSize: number) => {
      setPage(nextPage);
      setPageSize(nextPageSize);
      pageRef.current = nextPage;
      pageSizeRef.current = nextPageSize;
      if (!manual || !source?.url?.trim()) {
        return;
      }
      const next = queryRef.current;
      const token = ++requestId.current;
      setLoading(true);
      setError("");
      const request = listMode === "all"
        ? loadAllRecords(source, next)
        : loadPageData(source, { ...next, page: nextPage, pageSize: nextPageSize }, shape);
      void request
        .then((result) => {
          if (requestId.current !== token) {
            return;
          }
          skipRef.current = JSON.stringify(
            listMode === "all" ? { query: next } : { query: next, page: nextPage, pageSize: nextPageSize },
          );
          setLoading(false);
          remember(result.records, result.total ?? result.records.length, next, result.data);
        })
        .catch((reason: unknown) => {
          if (requestId.current !== token) {
            return;
          }
          setLoading(false);
          setError(reason instanceof Error ? reason.message : "请求失败");
        });
    },
    reload: async (nextQuery?: Record<string, unknown>) => {
      if (!source?.url?.trim()) {
        throw new Error("这个数据源没有接口地址");
      }
      const next = nextQuery ?? queryRef.current;
      const size = pageSizeRef.current;
      const token = ++requestId.current;
      setLoading(true);
      setError("");
      try {
        const result = shape === "object"
          ? await loadPageData(source, next, shape)
          : listMode === "all"
            ? await loadAllRecords(source, next)
            : await loadPageData(source, { ...next, page: 1, pageSize: size }, shape);
        const nextTotal = result.total ?? result.records.length;
        if (requestId.current !== token) {
          return { data: result.data, records: result.records, total: nextTotal, query: next };
        }
        skipRef.current = JSON.stringify(
          shape === "object" || listMode === "all" ? { query: next } : { query: next, page: 1, pageSize: size },
        );
        setPage(1);
        setLoading(false);
        remember(result.records, nextTotal, next, result.data);
        return { data: result.data, records: result.records, total: nextTotal, query: next };
      } catch (reason) {
        if (requestId.current === token) {
          setLoading(false);
          setError(reason instanceof Error ? reason.message : "请求失败");
        }
        throw reason;
      }
    },
    write: (patch: DataWrite) => {
      const nextQuery = patch.query ?? queryRef.current;
      const nextData = patch.data !== undefined ? patch.data : dataRef.current;
      const nextRecords = patch.records ?? (patch.data !== undefined ? recordsFromObject(patch.data) : recordsRef.current);
      const nextTotal = patch.total ?? (patch.records ? patch.records.length : totalRef.current);
      if (patch.query) {
        skipRef.current = JSON.stringify(
          shape === "object" || listMode === "all"
            ? { query: nextQuery }
            : { query: nextQuery, page: 1, pageSize: pageSizeRef.current },
        );
        setPage(1);
      }
      setError("");
      remember(nextRecords, nextTotal, nextQuery, nextData);
    },
  };
}

type PageDataValue = ReturnType<typeof usePageData> & { source?: PageSource; sourceId: string };

const emptyPageData: PageDataValue = {
  active: false,
  filled: false,
  data: undefined,
  records: [],
  total: undefined,
  loading: false,
  error: "",
  query: {},
  source: undefined,
  sourceId: "",
  setError: () => undefined,
  live: () => ({ data: undefined, records: [], total: undefined, query: {} }),
  search: () => undefined,
  changePage: () => undefined,
  reload: async () => {
    throw new Error("没有数据源");
  },
  write: () => undefined,
};

const PageDataContext = createContext(emptyPageData);
const PageStateContext = createContext<Record<string, unknown>>({});
const PageStateStoreContext = createContext<PageStateStore>({
  get: () => ({}),
  write: () => undefined,
});

type RegisteredSource = {
  id: string;
  role: "public" | "table";
  scopeId: string;
  reload: (query?: Record<string, unknown>) => Promise<{
    id: string;
    data?: unknown;
    records: Record<string, unknown>[];
    total?: number;
    query: Record<string, unknown>;
    source?: PageSource;
  }>;
  write: (patch: DataWrite) => void;
  snapshot: () => {
    id: string;
    data?: unknown;
    records: Record<string, unknown>[];
    total?: number;
    query: Record<string, unknown>;
    source?: PageSource;
  };
  setError: (message: string) => void;
};

export type SourceRegistryApi = {
  register: (handle: RegisteredSource) => () => void;
  list: () => RegisteredSource[];
  get: (id: string) => RegisteredSource | undefined;
};

const SourceRegistryContext = createContext<SourceRegistryApi | null>(null);

export function SourceRegistry({ children }: { children: ReactNode }) {
  const handles = useRef(new Map<string, RegisteredSource>());
  const api = useState<SourceRegistryApi>(() => ({
    register(handle) {
      handles.current.set(handle.id, handle);
      return () => {
        if (handles.current.get(handle.id) === handle) {
          handles.current.delete(handle.id);
        }
      };
    },
    list: () => [...handles.current.values()],
    get: (id: string) => handles.current.get(id),
  }))[0];
  return createElement(SourceRegistryContext.Provider, { value: api }, children);
}

export function useSourceRegistry() {
  return useContext(SourceRegistryContext);
}

export function reloadScopedTables(
  registry: SourceRegistryApi | null,
  scopeId: string,
  query: Record<string, unknown>,
) {
  const tables = (registry?.list() ?? []).filter(
    (item) => item.role === "table" && item.scopeId === scopeId && item.snapshot().source?.url?.trim(),
  );
  return Promise.all(tables.map((item) => item.reload(query).catch(() => undefined)));
}

export function PageDataProvider({
  id = "page",
  source,
  role = "public",
  listMode = "page",
  children,
}: {
  id?: string;
  source: PageSource | undefined;
  role?: "public" | "table";
  listMode?: ListMode;
  children: ReactNode;
}) {
  const parent = useContext(PageDataContext);
  const parentLink = useParentLink();
  const manual = role === "table" && Boolean(parentLink?.isChild(id));
  const data = usePageData(source, role === "table" ? "list" : "object", role === "table" ? listMode : "page", { manual });
  const registry = useSourceRegistry();
  const dataRef = useRef(data);
  dataRef.current = data;
  const parentLinkRef = useRef(parentLink);
  parentLinkRef.current = parentLink;
  const scopeId = role === "table" ? parent.sourceId : id;
  useEffect(() => {
    if (!registry) {
      return;
    }
    return registry.register({
      id,
      role,
      scopeId,
      reload: async (query) => {
        const result = await reloadLinked(query);
        return { ...dataRef.current.live(), ...result, id, source };
      },
      write: (patch) => dataRef.current.write(patch),
      snapshot: () => ({ id, source, ...dataRef.current.live() }),
      setError: (message) => dataRef.current.setError(message),
    });
  }, [id, manual, registry, role, scopeId, source]);
  const reloadLinked = async (query?: Record<string, unknown>) => {
    const link = parentLinkRef.current;
    if (link?.isChild(id)) {
      const parentQuery = link.parentQuery(id);
      if (!parentQuery) {
        dataRef.current.write({ records: [], total: 0, query: {} });
        return { data: dataRef.current.live().data, records: [], total: 0, query: {} };
      }
      const own = query ?? stripParentQuery(dataRef.current.live().query, parentQuery);
      return dataRef.current.reload(mergeParentQuery(own, parentQuery));
    }
    return dataRef.current.reload(query);
  };
  const value = { ...data, source, sourceId: id, reload: reloadLinked };
  return createElement(PageDataContext.Provider, { value }, children);
}

export function PageStateProvider({
  state,
  children,
}: {
  state?: Record<string, unknown>;
  children: ReactNode;
}) {
  const [current, setCurrent] = useState<Record<string, unknown>>(state ?? {});
  const mirror = useRef(current);
  const key = JSON.stringify(state ?? {});
  useEffect(() => {
    const next = JSON.parse(key) as Record<string, unknown>;
    mirror.current = next;
    setCurrent(next);
  }, [key]);
  const store = useState<PageStateStore>(() => ({
    get: () => mirror.current,
    write: (path: string, value: unknown) => {
      mirror.current = applyPath(mirror.current, path, value);
      setCurrent(mirror.current);
    },
  }))[0];
  return createElement(
    PageStateContext.Provider,
    { value: current },
    createElement(PageStateStoreContext.Provider, { value: store }, children),
  );
}

export function usePageStateStore() {
  return useContext(PageStateStoreContext);
}

export function usePageState() {
  return useContext(PageStateContext);
}

export function usePageDataContext() {
  return useContext(PageDataContext);
}
