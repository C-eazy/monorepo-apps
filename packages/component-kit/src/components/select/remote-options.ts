import type { FieldOption, RemoteSource } from "@ai-admin/page-schema";
import { useEffect, useRef, useState } from "react";

export const remoteOptionPageSize = 10;

export type RemoteOptionSearch = {
  keyword?: string;
  label?: string;
  description?: string;
};

export function readPath(value: unknown, path: string) {
  return path.split(".").reduce<unknown>((current, key) => {
    if (!key || current == null || typeof current !== "object") {
      return undefined;
    }
    return (current as Record<string, unknown>)[key];
  }, value);
}

export function findList(body: unknown, listKey?: string) {
  if (Array.isArray(body)) {
    return body;
  }
  if (listKey?.trim()) {
    const found = readPath(body, listKey.trim());
    if (!Array.isArray(found)) {
      throw new Error(`列表字段「${listKey.trim()}」不是数组`);
    }
    return found;
  }
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["data", "result", "records", "list", "rows", "items"]) {
      const found = record[key];
      if (Array.isArray(found)) {
        return found;
      }
      if (found && typeof found === "object") {
        const nested = found as Record<string, unknown>;
        for (const inner of ["records", "list", "rows", "items"]) {
          if (Array.isArray(nested[inner])) {
            return nested[inner];
          }
        }
      }
    }
  }
  throw new Error("响应里没有列表");
}

function toOption(item: unknown, source: RemoteSource): FieldOption | null {
  if (item == null) {
    return null;
  }
  if (typeof item !== "object") {
    const text = String(item);
    return { value: text, label: text };
  }
  const valueKey = source.valueKey?.trim() || "value";
  const labelKey = source.labelKey?.trim() || "label";
  const descriptionKey = source.descriptionKey?.trim();
  const value = readPath(item, valueKey);
  const label = readPath(item, labelKey);
  const description = descriptionKey ? readPath(item, descriptionKey) : undefined;
  const option: FieldOption = {
    value: value == null ? "" : String(value),
    label: label == null || label === "" ? (value == null ? "" : String(value)) : String(label),
  };
  if (description != null && description !== "") {
    option.description = String(description);
  }
  return option.value || option.label ? option : null;
}

function readTotal(body: unknown) {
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

function cleanQuery(query: Record<string, unknown>) {
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value == null || value === "") {
      continue;
    }
    next[key] = value;
  }
  return next;
}

function sourceParams(source: RemoteSource) {
  return source.params && typeof source.params === "object" && !Array.isArray(source.params) ? source.params : {};
}

function readSearchKeys(value: string) {
  const parsed = JSON.parse(value) as string[] | null;
  return parsed ?? undefined;
}

function readPageSize(value: unknown, fallback: number) {
  const size = Math.floor(Number(value));
  return Number.isFinite(size) && size > 0 ? Math.min(100, size) : fallback;
}

function uniqueKeys(values: Array<string | undefined>) {
  return [...new Set(values.map((item) => item?.trim() ?? "").filter(Boolean))];
}

export function resolveSearchKeys(source: RemoteSource) {
  if (Array.isArray(source.searchKeys)) {
    return uniqueKeys(source.searchKeys);
  }
  return uniqueKeys([source.labelKey, source.descriptionKey]);
}

function matchSearchKey(keys: string[], preferred: string | undefined, fallbackIndex: number) {
  const name = preferred?.trim() ?? "";
  if (name && (keys.length === 0 || keys.includes(name))) {
    return name;
  }
  return fallbackIndex >= 0 ? (keys[fallbackIndex] ?? "") : "";
}

export function remoteOptionSearchQuery(source: RemoteSource, search?: RemoteOptionSearch) {
  const query: Record<string, unknown> = {};
  const keys = resolveSearchKeys(source);
  if (Array.isArray(source.searchKeys) && keys.length === 0) {
    return query;
  }
  const keywordKey = matchSearchKey(keys, source.labelKey, 0);
  const labelKey = matchSearchKey(keys, source.labelKey, 0);
  const descriptionKey = matchSearchKey(keys, source.descriptionKey, keys.length > 1 ? 1 : -1);
  const keyword = search?.keyword?.trim() ?? "";
  const label = search?.label?.trim() ?? "";
  const description = search?.description?.trim() ?? "";
  if (keywordKey && keyword) {
    query[keywordKey] = keyword;
  }
  if (labelKey && label) {
    query[labelKey] = label;
  }
  if (descriptionKey && description) {
    query[descriptionKey] = description;
  }
  return query;
}

export function remoteOptionQuery(
  source: RemoteSource,
  page?: number,
  pageSize?: number,
  search?: RemoteOptionSearch,
) {
  const params = sourceParams(source);
  return {
    ...params,
    ...remoteOptionSearchQuery(source, search),
    ...(page != null ? { page } : {}),
    ...(pageSize != null ? { pageSize } : {}),
  };
}

async function requestRemote(source: RemoteSource, query: Record<string, unknown>) {
  const url = source.url.trim();
  if (!url) {
    throw new Error("请填写接口地址");
  }
  const method = source.method ?? "GET";
  const params = cleanQuery(query);
  let requestUrl = url;
  let body: string | undefined;
  if (method === "GET") {
    if (Object.keys(params).length > 0) {
      const target = new URL(url, window.location.origin);
      for (const [key, value] of Object.entries(params)) {
        target.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
      }
      requestUrl = `${target.pathname}${target.search}`;
    }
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
  try {
    return (await response.json()) as unknown;
  } catch {
    throw new Error("响应不是 JSON");
  }
}

function toOptions(body: unknown, source: RemoteSource) {
  return findList(body, source.listKey)
    .map((item) => toOption(item, source))
    .filter((item): item is FieldOption => item != null);
}

export async function loadRemoteOptions(source: RemoteSource, search?: RemoteOptionSearch) {
  const params = sourceParams(source);
  return toOptions(
    await requestRemote(source, remoteOptionQuery(source, 1, readPageSize(params.pageSize, 100), search)),
    source,
  );
}

export async function loadRemoteOptionPage(
  source: RemoteSource,
  page: number,
  pageSize = remoteOptionPageSize,
  search?: RemoteOptionSearch,
) {
  const size = readPageSize(sourceParams(source).pageSize, pageSize);
  const body = await requestRemote(source, remoteOptionQuery(source, page, size, search));
  return { options: toOptions(body, source), total: readTotal(body) };
}

function mergeOptions(current: FieldOption[], incoming: FieldOption[]) {
  const seen = new Set(current.map((item) => item.value));
  const appended = incoming.filter((item) => {
    if (seen.has(item.value)) {
      return false;
    }
    seen.add(item.value);
    return true;
  });
  return { options: [...current, ...appended], added: appended.length };
}

export function useRemoteOptions(
  source: RemoteSource | undefined,
  fallback: FieldOption[] = [],
  search?: RemoteOptionSearch,
  enabled = true,
) {
  const [options, setOptions] = useState(fallback);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const url = source?.url?.trim() ?? "";
  const method = source?.method ?? "";
  const listKey = source?.listKey ?? "";
  const valueKey = source?.valueKey ?? "";
  const labelKey = source?.labelKey ?? "";
  const descriptionKey = source?.descriptionKey ?? "";
  const searchKeysKey = JSON.stringify(source?.searchKeys ?? null);
  const paramsKey = JSON.stringify(source?.params ?? {});
  const keyword = search?.keyword?.trim() ?? "";

  useEffect(() => {
    if (!url) {
      setOptions(fallback);
      setLoading(false);
      setError("");
      return;
    }
    if (!enabled) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    const current: RemoteSource = {
      url,
      method: method === "POST" ? "POST" : method === "GET" ? "GET" : undefined,
      listKey,
      valueKey,
      labelKey,
      descriptionKey,
      searchKeys: readSearchKeys(searchKeysKey),
      params: JSON.parse(paramsKey) as Record<string, unknown>,
    };
    loadRemoteOptions(current, { keyword })
      .then((list) => {
        if (!cancelled) {
          setOptions(list);
          setLoading(false);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setOptions([]);
          setLoading(false);
          setError(reason instanceof Error ? reason.message : "请求失败");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [descriptionKey, enabled, keyword, labelKey, listKey, method, paramsKey, searchKeysKey, url, valueKey]);

  return { options: url ? options : fallback, loading, error };
}

export function usePagedRemoteOptions(
  source: RemoteSource | undefined,
  fallback: FieldOption[] = [],
  search?: RemoteOptionSearch,
  enabled = true,
) {
  const url = source?.url?.trim() ?? "";
  const method = source?.method ?? "";
  const listKey = source?.listKey ?? "";
  const valueKey = source?.valueKey ?? "";
  const labelKey = source?.labelKey ?? "";
  const descriptionKey = source?.descriptionKey ?? "";
  const searchKeysKey = JSON.stringify(source?.searchKeys ?? null);
  const paramsKey = JSON.stringify(source?.params ?? {});
  const searchKey = JSON.stringify({
    keyword: search?.keyword?.trim() ?? "",
    label: search?.label?.trim() ?? "",
    description: search?.description?.trim() ?? "",
  });
  const [options, setOptions] = useState<FieldOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const generation = useRef(0);
  const inflight = useRef(false);
  const pageRef = useRef(0);
  const hasMoreRef = useRef(false);
  const optionsRef = useRef<FieldOption[]>([]);
  const sourceRef = useRef(source);
  sourceRef.current = source;
  const searchRef = useRef(search);
  searchRef.current = search;

  const remember = (next: FieldOption[], more: boolean, page: number) => {
    optionsRef.current = next;
    pageRef.current = page;
    hasMoreRef.current = more;
    setOptions(next);
    setHasMore(more);
  };

  useEffect(() => {
    const currentGeneration = ++generation.current;
    inflight.current = false;
    if (!url) {
      remember([], false, 0);
      setLoading(false);
      setLoadingMore(false);
      setError("");
      return;
    }
    if (!enabled) {
      setLoading(false);
      setLoadingMore(false);
      return;
    }
    const current: RemoteSource = {
      url,
      method: method === "POST" ? "POST" : method === "GET" ? "GET" : undefined,
      listKey,
      valueKey,
      labelKey,
      descriptionKey,
      searchKeys: readSearchKeys(searchKeysKey),
      params: JSON.parse(paramsKey) as Record<string, unknown>,
    };
    const currentSearch = JSON.parse(searchKey) as RemoteOptionSearch;
    setLoading(true);
    setLoadingMore(false);
    setError("");
    remember([], false, 0);
    loadRemoteOptionPage(current, 1, remoteOptionPageSize, currentSearch)
      .then((result) => {
        if (generation.current !== currentGeneration) {
          return;
        }
        const size = readPageSize(current.params?.pageSize, remoteOptionPageSize);
        const more = result.total != null ? result.options.length < result.total : result.options.length >= size;
        remember(result.options, more, 1);
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (generation.current !== currentGeneration) {
          return;
        }
        remember([], false, 0);
        setLoading(false);
        setError(reason instanceof Error ? reason.message : "请求失败");
      });
  }, [descriptionKey, enabled, labelKey, listKey, method, paramsKey, searchKey, searchKeysKey, url, valueKey]);

  const loadMore = () => {
    const current = sourceRef.current;
    const requestUrl = current?.url?.trim() ?? "";
    if (!enabled || !requestUrl || !hasMoreRef.current || inflight.current) {
      return;
    }
    const currentGeneration = generation.current;
    const nextPage = pageRef.current + 1;
    inflight.current = true;
    setLoadingMore(true);
    setError("");
    loadRemoteOptionPage(
      {
        url: requestUrl,
        method: current?.method === "POST" ? "POST" : current?.method === "GET" ? "GET" : undefined,
        listKey: current?.listKey,
        valueKey: current?.valueKey,
        labelKey: current?.labelKey,
        descriptionKey: current?.descriptionKey,
        searchKeys: current?.searchKeys,
        params: current?.params,
      },
      nextPage,
      remoteOptionPageSize,
      searchRef.current,
    )
      .then((result) => {
        if (generation.current !== currentGeneration) {
          return;
        }
        const merged = mergeOptions(optionsRef.current, result.options);
        const size = readPageSize(current?.params?.pageSize, remoteOptionPageSize);
        const more =
          merged.added > 0 &&
          (result.total != null ? merged.options.length < result.total : result.options.length >= size);
        remember(merged.options, more, nextPage);
      })
      .catch((reason: unknown) => {
        if (generation.current !== currentGeneration) {
          return;
        }
        setError(reason instanceof Error ? reason.message : "请求失败");
      })
      .finally(() => {
        if (generation.current === currentGeneration) {
          inflight.current = false;
          setLoadingMore(false);
        }
      });
  };

  return {
    options: url ? options : fallback,
    loading: url ? loading : false,
    loadingMore: url ? loadingMore : false,
    error: url ? error : "",
    hasMore: url ? hasMore : false,
    loadMore,
  };
}
