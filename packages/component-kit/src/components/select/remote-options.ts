import type { FieldOption, RemoteSource } from "@ai-admin/page-schema";
import { useEffect, useState } from "react";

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

export async function loadRemoteOptions(source: RemoteSource) {
  const url = source.url.trim();
  if (!url) {
    throw new Error("请填写接口地址");
  }
  const method = source.method ?? "GET";
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
      body: method === "POST" ? "{}" : undefined,
    });
  } catch {
    throw new Error("请求失败，请检查地址或跨域设置");
  }
  if (!response.ok) {
    throw new Error(`请求失败：${response.status}`);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("响应不是 JSON");
  }
  return findList(body, source.listKey)
    .map((item) => toOption(item, source))
    .filter((item): item is FieldOption => item != null);
}

export function useRemoteOptions(source: RemoteSource | undefined, fallback: FieldOption[] = []) {
  const [options, setOptions] = useState(fallback);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const url = source?.url?.trim() ?? "";
  const method = source?.method ?? "";
  const listKey = source?.listKey ?? "";
  const valueKey = source?.valueKey ?? "";
  const labelKey = source?.labelKey ?? "";
  const descriptionKey = source?.descriptionKey ?? "";

  useEffect(() => {
    if (!url) {
      setOptions(fallback);
      setLoading(false);
      setError("");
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
    };
    loadRemoteOptions(current)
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
  }, [descriptionKey, labelKey, listKey, method, url, valueKey]);

  return { options: url ? options : fallback, loading, error };
}
