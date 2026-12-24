import { defaultFieldOutputKey } from "@ai-admin/page-schema";
import { useState, type ReactNode } from "react";
import { Dialog, DialogButton } from "../../ui/dialog";
import { DragHandle, dragRowClass, moveItem, useRowDrag } from "./row-drag";

type SearchField = {
  name?: string;
  label?: string;
  type?: string;
  [key: string]: unknown;
};

const typeLabels: Record<string, string> = {
  input: "输入",
  select: "选择",
  resizeSelect: "双列",
  date: "日期",
};

const inputClass =
  "h-7 w-full min-w-0 rounded border border-[#d9d9d9] bg-white px-2 text-xs outline-none focus:border-[#1677ff]";

function readFields(value: unknown): SearchField[] {
  return Array.isArray(value) ? (value as SearchField[]) : [];
}

export function SearchField({
  value,
  types,
  onChange,
  renderDetail,
}: {
  value: unknown;
  types: string[];
  onChange: (value: unknown) => void;
  renderDetail: (field: unknown, onChange: (value: unknown) => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const fields = readFields(value);
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-[#595959]">字段</span>
      <button type="button" className="text-xs text-[#1677ff]" onClick={() => setOpen(true)}>
        配置字段（{fields.length}）
      </button>
      {open ? (
        <SearchFieldDialog
          fields={fields}
          types={types}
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

function SearchFieldDialog({
  fields,
  types,
  renderDetail,
  onClose,
  onConfirm,
}: {
  fields: SearchField[];
  types: string[];
  renderDetail: (field: unknown, onChange: (value: unknown) => void) => ReactNode;
  onClose: () => void;
  onConfirm: (fields: SearchField[]) => void;
}) {
  const [draft, setDraft] = useState(fields);
  const [detailIndex, setDetailIndex] = useState<number | null>(null);
  const drag = useRowDrag((from, to) => {
    const fromIndex = Number(from);
    const toIndex = Number(to);
    if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) {
      return;
    }
    setDraft((current) => moveItem(current, fromIndex, toIndex));
    setDetailIndex((current) => remapIndex(current, fromIndex, toIndex));
  });

  const update = (index: number, patch: Partial<SearchField>) => {
    setDraft((current) =>
      current.map((field, currentIndex) => {
        if (currentIndex !== index) {
          return field;
        }
        const next = { ...field, ...patch };
        for (const key of Object.keys(patch)) {
          if (patch[key] === undefined) {
            delete next[key];
          }
        }
        if (patch.name !== undefined || patch.type !== undefined) {
          const selectable = next.type === "select" || next.type === "resizeSelect";
          if (!selectable) {
            delete next.outputKey;
          } else {
            const previous = defaultFieldOutputKey(field);
            const current = typeof field.outputKey === "string" ? field.outputKey.trim() : "";
            if (!current || current === previous) {
              next.outputKey = defaultFieldOutputKey(next);
            }
          }
        }
        return next;
      }),
    );
  };

  return (
    <Dialog
      title="搜索项配置"
      width={860}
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
        {draft.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#8c8c8c]">暂无字段</div>
        ) : (
          <table className="w-full table-fixed border-collapse text-xs">
            <colgroup>
              <col className="w-16" />
              <col />
              <col />
              <col className="w-28" />
              <col className="w-24" />
            </colgroup>
            <thead>
              <tr className="bg-[#fafafa] text-left text-[#595959]">
                {["序号", "字段名", "名称", "类型", "操作"].map((label) => (
                  <th key={label} className="px-2 py-2 font-normal">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {draft.map((field, index) => {
                const id = String(index);
                return (
                <tr
                  key={index}
                  className={`border-t border-[#f0f0f0] ${dragRowClass(drag.dragging === id, drag.over === id && drag.dragging !== id)}`}
                  onDragOver={drag.overRow(id)}
                  onDrop={drag.drop(id)}
                >
                  <td className="px-1 align-middle text-[#8c8c8c]">
                    <div className="flex items-center gap-0.5">
                      <DragHandle
                        label={`拖动第 ${index + 1} 个搜索项`}
                        onDragStart={drag.start(id)}
                        onDragEnd={drag.end}
                      />
                      <span>{index + 1}</span>
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      className={inputClass}
                      value={field.name ?? ""}
                      placeholder="字段名"
                      onChange={(event) => update(index, { name: event.target.value })}
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      className={inputClass}
                      value={field.label ?? ""}
                      placeholder="名称"
                      onChange={(event) => update(index, { label: event.target.value })}
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <select
                      className={inputClass}
                      value={field.type ?? "input"}
                      onChange={(event) => update(index, { type: event.target.value })}
                    >
                      {types.map((type) => (
                        <option key={type} value={type}>
                          {typeLabels[type] ?? type}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="whitespace-nowrap px-2">
                    <button
                      type="button"
                      className={detailIndex === index ? "text-[#1677ff]" : "text-[#595959]"}
                      onClick={() => setDetailIndex((current) => (current === index ? null : index))}
                    >
                      更多
                    </button>
                    <button
                      type="button"
                      className="ml-2 text-[#cf1322]"
                      onClick={() => {
                        setDetailIndex(null);
                        setDraft((current) => current.filter((_, currentIndex) => currentIndex !== index));
                      }}
                    >
                      删除
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {detailIndex != null && draft[detailIndex] ? (
        <div className="mt-3 rounded border border-[#f0f0f0] p-3">
          {renderDetail(draft[detailIndex], (next) =>
            setDraft((current) => current.map((field, index) => (index === detailIndex ? (next as SearchField) : field))),
          )}
        </div>
      ) : null}
      <div className="mt-3">
        <button
          type="button"
          className="text-xs text-[#1677ff]"
          onClick={() =>
            setDraft((current) => {
              const index = current.length + 1;
              return [...current, { name: `field${index}`, label: "新字段", type: "input" }];
            })
          }
        >
          + 添加字段
        </button>
      </div>
      <p className="mt-2 text-xs text-[#8c8c8c]">拖动序号左侧手柄可调整搜索项的展示顺序。</p>
    </Dialog>
  );
}

function remapIndex(current: number | null, from: number, to: number) {
  if (current == null) {
    return current;
  }
  if (current === from) {
    return to;
  }
  if (from < to && current > from && current <= to) {
    return current - 1;
  }
  if (from > to && current >= to && current < from) {
    return current + 1;
  }
  return current;
}
