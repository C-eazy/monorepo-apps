import type { PageSource } from "@ai-admin/page-schema";
import { createContext, createElement, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { findList, readPath } from "../select/remote-options";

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

export async function loadPageData(source: PageSource, query: Record<string, unknown> = {}) {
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
  const records = findList(payload, source.listKey).flatMap((item) =>
    item && typeof item === "object" && !Array.isArray(item) ? [item as Record<string, unknown>] : [],
  );
  return { records, total: readTotal(payload, source.totalKey) };
}

export type DataWrite = {
  records?: Record<string, unknown>[];
  total?: number;
  query?: Record<string, unknown>;
};

export type PageStateStore = {
  get: () => Record<string, unknown>;
  write: (path: string, value: unknown) => void;
};

function applyPath(state: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split("/").filter(Boolean);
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

export function usePageData(source: PageSource | undefined) {
  const [query, setQuery] = useState<Record<string, unknown>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [records, setRecords] = useState<Record<string, unknown>[]>([]);
  const [total, setTotal] = useState<number | undefined>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filled, setFilled] = useState(false);
  const url = source?.url?.trim() ?? "";
  const method = source?.method ?? "";
  const listKey = source?.listKey ?? "";
  const totalKey = source?.totalKey ?? "";
  const queryKey = JSON.stringify(query);
  const requestId = useRef(0);
  const skipRef = useRef<string | null>(null);
  const filledRef = useRef(false);
  const recordsRef = useRef(records);
  const totalRef = useRef(total);
  const queryRef = useRef(query);
  const pageSizeRef = useRef(pageSize);
  recordsRef.current = records;
  totalRef.current = total;
  queryRef.current = query;
  pageSizeRef.current = pageSize;

  const remember = (nextRecords: Record<string, unknown>[], nextTotal: number | undefined, nextQuery: Record<string, unknown>) => {
    recordsRef.current = nextRecords;
    totalRef.current = nextTotal;
    queryRef.current = nextQuery;
    filledRef.current = true;
    setFilled(true);
    setRecords(nextRecords);
    setTotal(nextTotal);
    setQuery(nextQuery);
  };

  useEffect(() => {
    if (!url || !source) {
      if (!filledRef.current) {
        setRecords([]);
        setTotal(undefined);
        setLoading(false);
        setError("");
      }
      return;
    }
    const key = JSON.stringify({ query, page, pageSize });
    if (skipRef.current === key) {
      skipRef.current = null;
      return;
    }
    const token = ++requestId.current;
    let cancelled = false;
    setLoading(true);
    setError("");
    loadPageData(source, { ...query, page, pageSize })
      .then((result) => {
        if (cancelled || requestId.current !== token) {
          return;
        }
        const nextTotal = result.total ?? result.records.length;
        recordsRef.current = result.records;
        totalRef.current = nextTotal;
        setRecords(result.records);
        setTotal(nextTotal);
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (cancelled || requestId.current !== token) {
          return;
        }
        setRecords([]);
        setTotal(0);
        setLoading(false);
        setError(reason instanceof Error ? reason.message : "请求失败");
      });
    return () => {
      cancelled = true;
    };
  }, [listKey, method, page, pageSize, queryKey, source, totalKey, url]);

  return {
    active: Boolean(url),
    filled,
    records,
    total,
    loading,
    error,
    query,
    setError,
    live: () => ({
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
        const result = await loadPageData(source, { ...next, page: 1, pageSize: size });
        const nextTotal = result.total ?? result.records.length;
        if (requestId.current !== token) {
          return { records: result.records, total: nextTotal, query: next };
        }
        skipRef.current = JSON.stringify({ query: next, page: 1, pageSize: size });
        setPage(1);
        setLoading(false);
        remember(result.records, nextTotal, next);
        return { records: result.records, total: nextTotal, query: next };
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
      const nextRecords = patch.records ?? recordsRef.current;
      const nextTotal = patch.total ?? (patch.records ? patch.records.length : totalRef.current);
      if (patch.query) {
        skipRef.current = JSON.stringify({ query: nextQuery, page: 1, pageSize: pageSizeRef.current });
        setPage(1);
      }
      setError("");
      remember(nextRecords, nextTotal, nextQuery);
    },
  };
}

type PageDataValue = ReturnType<typeof usePageData> & { source?: PageSource; sourceId: string };

const emptyPageData: PageDataValue = {
  active: false,
  filled: false,
  records: [],
  total: undefined,
  loading: false,
  error: "",
  query: {},
  source: undefined,
  sourceId: "",
  setError: () => undefined,
  live: () => ({ records: [], total: undefined, query: {} }),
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
    records: Record<string, unknown>[];
    total?: number;
    query: Record<string, unknown>;
    source?: PageSource;
  }>;
  write: (patch: DataWrite) => void;
  snapshot: () => {
    id: string;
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
  children,
}: {
  id?: string;
  source: PageSource | undefined;
  role?: "public" | "table";
  children: ReactNode;
}) {
  const parent = useContext(PageDataContext);
  const data = usePageData(source);
  const registry = useSourceRegistry();
  const dataRef = useRef(data);
  dataRef.current = data;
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
        const result = await dataRef.current.reload(query);
        return { ...dataRef.current.live(), ...result, id, source };
      },
      write: (patch) => dataRef.current.write(patch),
      snapshot: () => ({ id, source, ...dataRef.current.live() }),
      setError: (message) => dataRef.current.setError(message),
    });
  }, [id, registry, role, scopeId, source]);
  const value = { ...data, source, sourceId: id };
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
