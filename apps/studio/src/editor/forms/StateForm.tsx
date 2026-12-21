import type { PageState } from "@ai-admin/page-schema";
import { useState } from "react";

const controlClass =
  "h-7 w-full min-w-0 rounded border border-[#d9d9d9] bg-white px-2 text-xs outline-none focus:border-[#1677ff]";

type Row = { id: string; path: string; text: string };

export function StateForm({
  value,
  onChange,
}: {
  value: PageState | undefined;
  onChange: (value: PageState | undefined) => void;
}) {
  const [rows, setRows] = useState<Row[]>(() => flatten(value));
  const commit = (next: Row[]) => {
    setRows(next);
    onChange(build(next));
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[11px] leading-4 text-[#8c8c8c]">
        页面上的共享数据。路径写成 /user/name，会存成嵌套对象。
      </p>
      {rows.map((row) => (
        <div key={row.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_16px] items-center gap-1">
          <input
            className={controlClass}
            placeholder="/user/name"
            aria-label="路径"
            value={row.path}
            onChange={(event) =>
              commit(rows.map((item) => (item.id === row.id ? { ...item, path: event.target.value } : item)))
            }
          />
          <input
            className={controlClass}
            placeholder="Alice"
            aria-label="值"
            value={row.text}
            onChange={(event) =>
              commit(rows.map((item) => (item.id === row.id ? { ...item, text: event.target.value } : item)))
            }
          />
          <button
            type="button"
            className="text-sm text-[#8c8c8c]"
            aria-label="删除状态"
            onClick={() => commit(rows.filter((item) => item.id !== row.id))}
          >
            ×
          </button>
        </div>
      ))}
      <button
        type="button"
        className="h-7 text-left text-xs text-[#1677ff]"
        onClick={() => commit([...rows, { id: createId(), path: "", text: "" }])}
      >
        + 添加
      </button>
    </div>
  );
}

function flatten(value: PageState | undefined, prefix = ""): Row[] {
  if (!value) {
    return [];
  }
  return Object.entries(value).flatMap(([key, child]) => {
    const path = `${prefix}/${key}`;
    if (child && typeof child === "object" && !Array.isArray(child)) {
      const nested = flatten(child as PageState, path);
      return nested.length > 0 ? nested : [{ id: createId(), path, text: "{}" }];
    }
    return [{ id: createId(), path, text: format(child) }];
  });
}

function build(rows: Row[]): PageState | undefined {
  const root: PageState = {};
  for (const row of rows) {
    const parts = row.path.split("/").filter(Boolean);
    if (parts.length === 0) {
      continue;
    }
    let cursor = root;
    for (let index = 0; index < parts.length - 1; index += 1) {
      const key = parts[index]!;
      const next = cursor[key];
      if (!next || typeof next !== "object" || Array.isArray(next)) {
        cursor[key] = {};
      }
      cursor = cursor[key] as PageState;
    }
    cursor[parts[parts.length - 1]!] = parseText(row.text);
  }
  return Object.keys(root).length > 0 ? root : undefined;
}

function format(value: unknown) {
  if (typeof value === "string") {
    return value;
  }
  if (value == null) {
    return "";
  }
  return JSON.stringify(value);
}

function parseText(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed === "true") {
    return true;
  }
  if (trimmed === "false") {
    return false;
  }
  if (trimmed === "null") {
    return null;
  }
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

function createId() {
  return Math.random().toString(36).slice(2, 8);
}
