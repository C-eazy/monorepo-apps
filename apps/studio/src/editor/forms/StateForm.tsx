import type { PageState } from "@ai-admin/page-schema";
import { useState } from "react";

const controlClass =
  "h-7 w-full min-w-0 rounded border border-[#d9d9d9] bg-white px-2 text-xs outline-none focus:border-[#1677ff]";

type Row = { id: string; name: string; text: string };

export function StateForm({
  value,
  onChange,
}: {
  value: PageState | undefined;
  onChange: (value: PageState | undefined) => void;
}) {
  const [rows, setRows] = useState<Row[]>(() => rowsFrom(value));
  const stored = build(rows);
  const commit = (next: Row[]) => {
    setRows(next);
    onChange(build(next));
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[11px] leading-4 text-[#8c8c8c]">
        页面上的共享变量。名称就是读取时的键，例如 overview 用 page.state.overview。对象和数组用 JSON 写在初始值里。远程结果用事件里的写入状态存进来。
      </p>
      {rows.map((row) => (
        <div key={row.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_16px] items-center gap-1">
          <input
            className={controlClass}
            placeholder="overview"
            aria-label="名称"
            value={row.name}
            onChange={(event) =>
              commit(rows.map((item) => (item.id === row.id ? { ...item, name: event.target.value } : item)))
            }
          />
          <input
            className={controlClass}
            placeholder="{}"
            aria-label="初始值"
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
        onClick={() => commit([...rows, { id: createId(), name: "", text: "" }])}
      >
        + 添加
      </button>
      {stored ? (
        <p className="break-all font-mono text-[11px] leading-4 text-[#8c8c8c]">{JSON.stringify(stored)}</p>
      ) : null}
    </div>
  );
}

function rowsFrom(value: PageState | undefined): Row[] {
  if (!value) {
    return [];
  }
  return Object.entries(value).map(([name, child]) => ({
    id: createId(),
    name,
    text: format(child),
  }));
}

function build(rows: Row[]): PageState | undefined {
  const root: PageState = {};
  for (const row of rows) {
    const name = row.name.trim();
    if (!name) {
      continue;
    }
    root[name] = parseText(row.text);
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
