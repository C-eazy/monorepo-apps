import { loadPageData } from "@ai-admin/component-kit";
import { Fragment, useState, type ReactNode } from "react";
import { useStudioSource } from "../../spec/source-context";
import { Dialog, DialogButton } from "../../ui/dialog";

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
  widgets,
  onChange,
  renderDetail,
}: {
  value: unknown;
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
  widgets,
  renderDetail,
  onClose,
  onConfirm,
}: {
  columns: Column[];
  widgets: string[];
  renderDetail: (column: unknown, onChange: (value: unknown) => void) => ReactNode;
  onClose: () => void;
  onConfirm: (columns: Column[]) => void;
}) {
  const source = useStudioSource();
  const [draft, setDraft] = useState(columns);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [detailPath, setDetailPath] = useState<number[] | null>(null);
  const rows = flatten(draft);

  const generate = () => {
    if (!source?.url?.trim()) {
      setMessage("先在页面数据源里填写接口");
      return;
    }
    setGenerating(true);
    setMessage("");
    loadPageData(source, { page: 1, pageSize: 1 })
      .then((data) => {
        const sample = data.records[0];
        if (!sample) {
          setMessage("接口没有返回数据");
          return;
        }
        const existing = new Set(flatten(draft).map((row) => row.column.dataIndex).filter(Boolean));
        const created = Object.keys(sample)
          .filter((key) => !existing.has(key))
          .map((key) => ({ title: key, dataIndex: key, widget: "text" }));
        setDraft((current) => [...current, ...created]);
        setMessage(created.length > 0 ? `已生成 ${created.length} 个字段` : "字段已存在");
      })
      .catch((reason: unknown) => {
        setMessage(reason instanceof Error ? reason.message : "请求失败");
      })
      .finally(() => setGenerating(false));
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
              <col className="w-12" />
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
              {rows.map((row, index) => (
                <Fragment key={row.path.join("-")}>
                <tr className="border-t border-[#f0f0f0]">
                  <td className="px-2 align-middle text-[#8c8c8c]">{index + 1}</td>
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
                        参数是 value、row、page。page.state 是页面状态，page.records 是当前列表，page.total 是总条数，page.query 是搜索条件，page.source 是数据源。
                      </p>
                    </td>
                  </tr>
                ) : null}
                </Fragment>
              ))}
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
      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          className="text-xs text-[#1677ff]"
          onClick={() =>
            setDraft((current) => {
              const index = flatten(current).length + 1;
              return [...current, { title: "新字段", dataIndex: `field${index}`, widget: "text" }];
            })
          }
        >
          + 添加字段
        </button>
        <button type="button" className="text-xs text-[#8c8c8c]" disabled={generating} onClick={generate}>
          {generating ? "生成中" : "基于接口自动生成字段"}
        </button>
      </div>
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
