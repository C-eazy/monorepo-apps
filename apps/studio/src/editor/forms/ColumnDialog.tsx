import { loadPageData } from "@ai-admin/component-kit";
import type { PageSource } from "@ai-admin/page-schema";
import { Fragment, useState, type ReactNode } from "react";
import { matchBizApi } from "../../api/biz-apis";
import { useStudioSource } from "../../spec/source-context";
import { Dialog, DialogButton } from "../../ui/dialog";
import { useBizApis } from "./ApiSelect";
import { DragHandle, dragRowClass, moveItem, useRowDrag } from "./row-drag";

type Column = {
  title?: string;
  dataIndex?: string;
  widget?: string;
  formatter?: string;
  children?: Column[];
  [key: string]: unknown;
};

const widgetLabels: Record<string, string> = {
  text: "文本",
  input: "输入",
  select: "选择",
  resizeSelect: "双列",
  date: "日期",
  link: "链接",
  tag: "标签",
  button: "按钮",
  switch: "开关",
  group: "表头",
};

const formatterLabels: Record<string, string> = {
  date: "日期",
  datetime: "日期时间",
  number: "数字",
  percent: "百分比",
};

const functionFormatter = "(value, row, page) => value";

function isFunctionFormatter(formatter?: string) {
  const source = formatter?.trim() ?? "";
  return source.length > 0 && !(source in formatterLabels);
}

const inputClass =
  "h-7 w-full min-w-0 rounded border border-[#d9d9d9] bg-white px-2 text-xs outline-none focus:border-[#1677ff]";

function readColumns(value: unknown): Column[] {
  return Array.isArray(value) ? (value as Column[]) : [];
}

function readSource(value: unknown): PageSource | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.url !== "string") {
    return undefined;
  }
  return {
    url: record.url,
    method: record.method === "POST" || record.method === "GET" ? record.method : undefined,
    dataKey: typeof record.dataKey === "string" ? record.dataKey : undefined,
    listKey: typeof record.listKey === "string" ? record.listKey : undefined,
    totalKey: typeof record.totalKey === "string" ? record.totalKey : undefined,
  };
}

type PulledField = {
  name: string;
  label: string;
  type?: string;
  sample?: unknown;
};

const extraFieldLabels: Record<string, string> = {
  id: "编号",
  tenantId: "租户",
  createdBy: "创建人",
  lastUpdatedBy: "最近修改人",
};

function collectRecordKeys(records: Record<string, unknown>[]) {
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const record of records) {
    for (const key of Object.keys(record)) {
      if (!seen.has(key)) {
        seen.add(key);
        keys.push(key);
      }
    }
  }
  return keys;
}

function inferType(value: unknown) {
  if (typeof value === "boolean") {
    return "boolean";
  }
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return "datetime";
  }
  return undefined;
}

function columnFromField(field: PulledField): Column {
  const type = field.type ?? inferType(field.sample);
  const column: Column = {
    title: field.label || field.name,
    dataIndex: field.name,
    widget: type === "boolean" ? "switch" : "input",
  };
  if (type === "datetime") {
    column.formatter = "datetime";
  }
  return column;
}

function countColumns(columns: Column[]): number {
  return columns.reduce((sum, column) => sum + 1 + countColumns(column.children ?? []), 0);
}

function updateAt(columns: Column[], path: number[], patch: Partial<Column>): Column[] {
  const [index, ...rest] = path;
  return columns.map((column, current) => {
    if (current !== index) {
      return column;
    }
    if (rest.length === 0) {
      const next = { ...column, ...patch };
      for (const key of Object.keys(patch)) {
        if (patch[key] === undefined) {
          delete next[key];
        }
      }
      return next;
    }
    return { ...column, children: updateAt(column.children ?? [], rest, patch) };
  });
}

function removeAt(columns: Column[], path: number[]): Column[] {
  const [index, ...rest] = path;
  if (rest.length === 0) {
    return columns.filter((_, current) => current !== index);
  }
  return columns.map((column, current) =>
    current === index ? { ...column, children: removeAt(column.children ?? [], rest) } : column,
  );
}

export function ColumnField({
  value,
  source,
  widgets,
  onChange,
  renderDetail,
}: {
  value: unknown;
  source?: unknown;
  widgets: string[];
  onChange: (value: unknown) => void;
  renderDetail: (column: unknown, onChange: (value: unknown) => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const columns = readColumns(value);
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-[#595959]">列</span>
      <button type="button" className="text-xs text-[#1677ff]" onClick={() => setOpen(true)}>
        配置列（{countColumns(columns)}）
      </button>
      {open ? (
        <ColumnDialog
          columns={columns}
          source={readSource(source)}
          widgets={widgets}
          renderDetail={renderDetail}
          onClose={() => setOpen(false)}
          onConfirm={(next) => {
            onChange(next);
            setOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

function ColumnDialog({
  columns,
  source,
  widgets,
  renderDetail,
  onClose,
  onConfirm,
}: {
  columns: Column[];
  source?: PageSource;
  widgets: string[];
  renderDetail: (column: unknown, onChange: (value: unknown) => void) => ReactNode;
  onClose: () => void;
  onConfirm: (columns: Column[]) => void;
}) {
  const pageSource = useStudioSource();
  const { apis } = useBizApis();
  const [draft, setDraft] = useState(columns);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [detailPath, setDetailPath] = useState<number[] | null>(null);
  const [pulled, setPulled] = useState<PulledField[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const rows = flatten(draft);
  const listSource = source?.url?.trim() ? source : pageSource;
  const existing = new Set(rows.map((row) => row.column.dataIndex).filter(Boolean));
  const drag = useRowDrag((from, to) => {
    const fromPath = parsePath(from);
    const toPath = parsePath(to);
    if (!fromPath || !toPath) {
      return;
    }
    setDraft((current) => moveAt(current, fromPath, toPath));
    setDetailPath((current) => remapPath(current, fromPath, toPath));
  });

  const pullFields = () => {
    if (!listSource?.url?.trim()) {
      setMessage("先在表格数据源里选择列表接口");
      return;
    }
    setGenerating(true);
    setMessage("");
    const api = matchBizApi(apis, listSource.url, listSource.method);
    loadPageData(listSource, { page: 1, pageSize: 20 })
      .then((data) => {
        const catalog = new Map((api?.fields ?? []).map((field) => [field.name, field]));
        const keys = collectRecordKeys(data.records);
        const names = keys.length > 0 ? keys : [...catalog.keys()];
        if (names.length === 0) {
          setPulled([]);
          setPicked([]);
          setMessage("接口没有返回字段");
          return;
        }
        const sample = data.records[0] ?? {};
        const fields = names.map((name) => {
          const known = catalog.get(name);
          return {
            name,
            label: known?.label || extraFieldLabels[name] || name,
            type: known?.type ?? inferType(sample[name]),
            sample: sample[name],
          };
        });
        setPulled(fields);
        setPicked(fields.filter((field) => !existing.has(field.name)).map((field) => field.name));
        setMessage(`已拉到 ${fields.length} 个字段，勾选后批量加入`);
      })
      .catch((reason: unknown) => {
        setMessage(reason instanceof Error ? reason.message : "请求失败");
      })
      .finally(() => setGenerating(false));
  };

  const addPicked = () => {
    const created = pulled.filter((field) => picked.includes(field.name) && !existing.has(field.name)).map(columnFromField);
    if (created.length === 0) {
      setMessage("没有可加入的字段");
      return;
    }
    setDraft((current) => [...current, ...created]);
    setPicked([]);
    setMessage(`已加入 ${created.length} 个字段，可逐列改标题和展示`);
  };

  return (
    <Dialog
      title="表格列配置"
      width={960}
      onClose={onClose}
      footer={
        <>
          <DialogButton onClick={onClose}>取消</DialogButton>
          <DialogButton primary onClick={() => onConfirm(draft)}>
            确认
          </DialogButton>
        </>
      }
    >
      <div className="overflow-hidden rounded border border-[#f0f0f0]">
        {rows.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#8c8c8c]">暂无字段</div>
        ) : (
          <table className="w-full table-fixed border-collapse text-xs">
            <colgroup>
              <col className="w-16" />
              <col />
              <col />
              <col className="w-28" />
              <col className="w-28" />
              <col className="w-24" />
            </colgroup>
            <thead>
              <tr className="bg-[#fafafa] text-left text-[#595959]">
                {["序号", "字段名称", "标题", "组件", "格式", "操作"].map((label) => (
                  <th key={label} className="px-2 py-2 font-normal">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const id = row.path.join("-");
                return (
                <Fragment key={id}>
                <tr
                  className={`border-t border-[#f0f0f0] ${dragRowClass(drag.dragging === id, drag.over === id && drag.dragging !== id)}`}
                  onDragOver={drag.overRow(id)}
                  onDrop={drag.drop(id)}
                >
                  <td className="px-1 align-middle text-[#8c8c8c]">
                    <div className="flex items-center gap-0.5" style={{ paddingLeft: row.depth * 10 }}>
                      <DragHandle
                        label={`拖动第 ${index + 1} 列`}
                        onDragStart={drag.start(id)}
                        onDragEnd={drag.end}
                      />
                      <span>{index + 1}</span>
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      className={inputClass}
                      value={row.column.dataIndex ?? ""}
                      placeholder="字段名称"
                      onChange={(event) =>
                        setDraft((current) => updateAt(current, row.path, { dataIndex: event.target.value }))
                      }
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      className={inputClass}
                      value={row.column.title ?? ""}
                      placeholder="标题"
                      onChange={(event) =>
                        setDraft((current) => updateAt(current, row.path, { title: event.target.value }))
                      }
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <select
                      className={inputClass}
                      value={row.column.widget ?? "text"}
                      onChange={(event) =>
                        setDraft((current) => updateAt(current, row.path, { widget: event.target.value }))
                      }
                    >
                      {widgets.map((widget) => (
                        <option key={widget} value={widget}>
                          {widgetLabels[widget] ?? widget}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-1.5">
                    <select
                      className={inputClass}
                      value={isFunctionFormatter(row.column.formatter) ? "function" : (row.column.formatter ?? "")}
                      onChange={(event) =>
                        setDraft((current) =>
                          updateAt(current, row.path, {
                            formatter:
                              event.target.value === "function"
                                ? functionFormatter
                                : event.target.value || undefined,
                          }),
                        )
                      }
                    >
                      <option value="">默认</option>
                      {Object.entries(formatterLabels).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                      <option value="function">函数</option>
                    </select>
                  </td>
                  <td className="whitespace-nowrap px-2">
                    <button
                      type="button"
                      className={samePath(detailPath, row.path) ? "text-[#1677ff]" : "text-[#595959]"}
                      onClick={() => setDetailPath((current) => (samePath(current, row.path) ? null : row.path))}
                    >
                      更多
                    </button>
                    <button
                      type="button"
                      className="ml-2 text-[#cf1322]"
                      onClick={() => {
                        setDetailPath(null);
                        setDraft((current) => removeAt(current, row.path));
                      }}
                    >
                      删除
                    </button>
                  </td>
                </tr>
                {isFunctionFormatter(row.column.formatter) ? (
                  <tr className="border-t border-[#f0f0f0]">
                    <td colSpan={6} className="px-2 py-1.5">
                      <textarea
                        className="min-h-14 w-full resize-y rounded border border-[#d9d9d9] px-2 py-1 font-mono text-xs outline-none focus:border-[#1677ff]"
                        spellCheck={false}
                        value={row.column.formatter ?? ""}
                        placeholder={functionFormatter}
                        onChange={(event) =>
                          setDraft((current) =>
                            updateAt(current, row.path, {
                              formatter: event.target.value || functionFormatter,
                            }),
                          )
                        }
                      />
                      <p className="mt-1 text-[11px] text-[#8c8c8c]">
                        参数是 value、row、page。page.state 是页面状态，按名称读取，例如 page.state.overview。page.records 是当前列表，page.total 是总条数，page.query 是搜索条件，page.source 是数据源。
                      </p>
                    </td>
                  </tr>
                ) : null}
                </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {detailPath ? (
        <div className="mt-3 rounded border border-[#f0f0f0] p-3">
          {renderDetail(columnAt(draft, detailPath), (next) =>
            setDraft((current) => replaceAt(current, detailPath, next as Column)),
          )}
        </div>
      ) : null}
      {pulled.length > 0 ? (
        <div className="mt-3 rounded border border-[#f0f0f0]">
          <div className="flex items-center justify-between border-b border-[#f0f0f0] bg-[#fafafa] px-3 py-2">
            <span className="text-xs text-[#595959]">接口返回字段（{pulled.length}）</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="text-xs text-[#1677ff]"
                onClick={() => setPicked(pulled.filter((field) => !existing.has(field.name)).map((field) => field.name))}
              >
                全选未配置
              </button>
              <button type="button" className="text-xs text-[#1677ff]" disabled={picked.length === 0} onClick={addPicked}>
                添加所选
              </button>
            </div>
          </div>
          <div className="grid max-h-40 grid-cols-2 gap-x-4 gap-y-1 overflow-auto px-3 py-2">
            {pulled.map((field) => {
              const used = existing.has(field.name);
              return (
                <label key={field.name} className="flex min-w-0 items-center gap-2 text-xs text-[#262626]">
                  <input
                    type="checkbox"
                    disabled={used}
                    checked={used || picked.includes(field.name)}
                    onChange={(event) =>
                      setPicked((current) =>
                        event.target.checked
                          ? [...current, field.name]
                          : current.filter((name) => name !== field.name),
                      )
                    }
                  />
                  <span className="truncate">{field.label}</span>
                  <span className="truncate font-mono text-[#8c8c8c]">{field.name}</span>
                  {used ? <span className="shrink-0 text-[#8c8c8c]">已配置</span> : null}
                </label>
              );
            })}
          </div>
        </div>
      ) : null}
      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          className="text-xs text-[#1677ff]"
          onClick={() =>
            setDraft((current) => {
              const index = flatten(current).length + 1;
              return [...current, { title: "新字段", dataIndex: `field${index}`, widget: "input" }];
            })
          }
        >
          + 添加字段
        </button>
        <button type="button" className="text-xs text-[#1677ff]" disabled={generating} onClick={pullFields}>
          {generating ? "拉取中" : "拉取接口字段"}
        </button>
      </div>
      <p className="mt-2 text-xs text-[#8c8c8c]">拖动序号左侧手柄可调整列的展示顺序。表头子列只在同一组里移动。</p>
      {message ? <p className="mt-2 text-xs text-[#8c8c8c]">{message}</p> : null}
    </Dialog>
  );
}

function samePath(left: number[] | null, right: number[]) {
  return left?.length === right.length && left.every((value, index) => value === right[index]);
}

function columnAt(columns: Column[], path: number[]): Column {
  let current: Column | undefined = { children: columns };
  for (const index of path) {
    current = current?.children?.[index];
  }
  return current ?? {};
}

function replaceAt(columns: Column[], path: number[], next: Column): Column[] {
  const [index, ...rest] = path;
  return columns.map((column, current) => {
    if (current !== index) {
      return column;
    }
    return rest.length === 0 ? next : { ...column, children: replaceAt(column.children ?? [], rest, next) };
  });
}

function flatten(columns: Column[], path: number[] = [], depth = 0): { column: Column; path: number[]; depth: number }[] {
  return columns.flatMap((column, index) => {
    const next = [...path, index];
    return [{ column, path: next, depth }, ...flatten(column.children ?? [], next, depth + 1)];
  });
}

function parsePath(value: string) {
  if (!value) {
    return null;
  }
  const path = value.split("-").map((part) => Number(part));
  return path.every((part) => Number.isInteger(part) && part >= 0) ? path : null;
}

function sameParent(left: number[], right: number[]) {
  return left.length === right.length && left.slice(0, -1).every((value, index) => value === right[index]);
}

function siblingsAt(columns: Column[], parent: number[]) {
  if (parent.length === 0) {
    return columns;
  }
  return columnAt(columns, parent).children ?? [];
}

function replaceSiblings(columns: Column[], parent: number[], next: Column[]): Column[] {
  if (parent.length === 0) {
    return next;
  }
  return replaceAt(columns, parent, { ...columnAt(columns, parent), children: next });
}

function moveAt(columns: Column[], from: number[], to: number[]) {
  if (!sameParent(from, to)) {
    return columns;
  }
  const parent = from.slice(0, -1);
  return replaceSiblings(columns, parent, moveItem(siblingsAt(columns, parent), from[from.length - 1], to[to.length - 1]));
}

function remapPath(path: number[] | null, from: number[], to: number[]) {
  if (!path || !sameParent(from, to) || path.length < from.length) {
    return path;
  }
  const parent = from.slice(0, -1);
  if (!parent.every((value, index) => path[index] === value)) {
    return path;
  }
  const index = path[parent.length];
  const fromIndex = from[from.length - 1];
  const toIndex = to[to.length - 1];
  let nextIndex = index;
  if (index === fromIndex) {
    nextIndex = toIndex;
  } else if (fromIndex < toIndex && index > fromIndex && index <= toIndex) {
    nextIndex = index - 1;
  } else if (fromIndex > toIndex && index >= toIndex && index < fromIndex) {
    nextIndex = index + 1;
  }
  return [...path.slice(0, parent.length), nextIndex, ...path.slice(parent.length + 1)];
}
