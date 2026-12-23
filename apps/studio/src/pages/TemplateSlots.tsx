import { Button, Input } from "@ai-admin/component-kit";
import { ApiSelect } from "../editor/forms/ApiSelect";
import type { ButtonProps, FormProps, SearchBarProps, TableColumn, TableProps } from "@ai-admin/page-schema";
import type { TemplateRecord } from "../api/templates";

function buttonProps(title: string, action: string): ButtonProps {
  return { title, description: "", action };
}

type FieldRow = { name: string; label: string };
type ColumnRow = { title: string; dataIndex: string };

export type SlotDraft =
  | { key: string; label: string; kind: "SearchBar"; fields: FieldRow[] }
  | { key: string; label: string; kind: "Form"; title: string; fields: FieldRow[] }
  | { key: string; label: string; kind: "Table"; title: string; url: string; columns: ColumnRow[] };

function isButtonColumn(column: TableColumn) {
  return column.widget === "button";
}

export function slotDrafts(template: TemplateRecord): SlotDraft[] {
  return template.slots.flatMap((slot): SlotDraft[] => {
    const element = template.schema.elements[slot.nodeId];
    if (element?.type === "SearchBar") {
      return [
        {
          key: slot.key,
          label: slot.label,
          kind: "SearchBar",
          fields: element.props.fields.map((field) => ({ name: field.name, label: field.label })),
        },
      ];
    }
    if (element?.type === "Form") {
      return [
        {
          key: slot.key,
          label: slot.label,
          kind: "Form",
          title: element.props.title,
          fields: element.props.fields.map((field) => ({ name: field.name, label: field.label })),
        },
      ];
    }
    if (element?.type === "Table") {
      return [
        {
          key: slot.key,
          label: slot.label,
          kind: "Table",
          title: element.props.title,
          url: element.props.source?.url ?? "",
          columns: element.props.columns
            .filter((column) => !isButtonColumn(column))
            .map((column) => ({ title: column.title, dataIndex: column.dataIndex })),
        },
      ];
    }
    return [];
  });
}

export function checkSlotDrafts(drafts: SlotDraft[]) {
  for (const draft of drafts) {
    const keys =
      draft.kind === "Table" ? draft.columns.map((item) => item.dataIndex.trim()) : draft.fields.map((item) => item.name.trim());
    if (keys.some((key) => !key)) {
      return `「${draft.label}」里有没填字段名的行`;
    }
    if (new Set(keys).size !== keys.length) {
      return `「${draft.label}」里的字段名重复了`;
    }
  }
  return "";
}

export function slotValues(template: TemplateRecord, drafts: SlotDraft[]) {
  const values: Record<string, Record<string, unknown>> = {};
  for (const draft of drafts) {
    const slot = template.slots.find((item) => item.key === draft.key);
    const element = slot ? template.schema.elements[slot.nodeId] : undefined;
    if (draft.kind === "SearchBar" && element?.type === "SearchBar") {
      const original = element.props.fields;
      const fields: SearchBarProps["fields"] = draft.fields.map((row) => {
        const name = row.name.trim();
        const label = row.label.trim() || name;
        const existing = original.find((field) => field.name === name);
        return existing ? { ...existing, label } : { name, label, type: "input" };
      });
      values[draft.key] = { fields };
    }
    if (draft.kind === "Form" && element?.type === "Form") {
      const original = element.props.fields;
      const fields: FormProps["fields"] = draft.fields.map((row) => {
        const name = row.name.trim();
        const label = row.label.trim() || name;
        const existing = original.find((field) => field.name === name);
        return existing ? { ...existing, label } : { name, label, type: "input" };
      });
      values[draft.key] = { title: draft.title.trim() || element.props.title, fields };
    }
    if (draft.kind === "Table" && element?.type === "Table") {
      const original = element.props.columns;
      const columns: TableProps["columns"] = [
        ...draft.columns.map((row) => {
          const dataIndex = row.dataIndex.trim();
          const title = row.title.trim() || dataIndex;
          const existing = original.find((column) => column.dataIndex === dataIndex && !isButtonColumn(column));
          return existing ? { ...existing, title } : { title, dataIndex };
        }),
        ...original.filter(isButtonColumn),
      ];
      values[draft.key] = {
        title: draft.title.trim() || element.props.title,
        columns,
        source: { ...(element.props.source ?? { method: "GET" }), url: draft.url.trim() },
      };
    }
  }
  return values;
}

export function TemplateSlotsForm({
  drafts,
  onChange,
}: {
  drafts: SlotDraft[];
  onChange: (drafts: SlotDraft[]) => void;
}) {
  const update = (index: number, next: SlotDraft) => onChange(drafts.map((item, at) => (at === index ? next : item)));

  return (
    <div className="flex flex-col gap-4">
      {drafts.map((draft, index) => (
        <section key={draft.key} className="flex flex-col gap-2 rounded border border-[#f0f0f0] p-3">
          <div className="text-sm text-[#262626]">{draft.label}</div>
          {draft.kind === "SearchBar" ? (
            <RowList
              prefix={`${draft.key}-field`}
              rows={draft.fields.map((row) => ({ first: row.label, second: row.name }))}
              firstLabel="显示名"
              secondLabel="字段名"
              addText="添加查询条件"
              onChange={(rows) =>
                update(index, { ...draft, fields: rows.map((row) => ({ label: row.first, name: row.second })) })
              }
            />
          ) : draft.kind === "Form" ? (
            <>
              <Input
                name={`${draft.key}-title`}
                label="标题"
                value={draft.title}
                maxLength={255}
                onChange={(title) => update(index, { ...draft, title })}
              />
              <RowList
                prefix={`${draft.key}-field`}
                rows={draft.fields.map((row) => ({ first: row.label, second: row.name }))}
                firstLabel="显示名"
                secondLabel="字段名"
                addText="添加表单项"
                onChange={(rows) =>
                  update(index, { ...draft, fields: rows.map((row) => ({ label: row.first, name: row.second })) })
                }
              />
            </>
          ) : (
            <>
              <Input
                name={`${draft.key}-title`}
                label="标题"
                value={draft.title}
                maxLength={255}
                onChange={(title) => update(index, { ...draft, title })}
              />
              <label className="flex flex-col gap-1 text-sm text-[#595959]">
                接口
                <ApiSelect
                  className="h-8 w-full rounded border border-[#d9d9d9] bg-white px-2 text-sm outline-none focus:border-[#1677ff]"
                  value={draft.url}
                  usage="list"
                  onSelect={(api) => update(index, { ...draft, url: api?.url ?? "" })}
                />
              </label>
              <RowList
                prefix={`${draft.key}-column`}
                rows={draft.columns.map((row) => ({ first: row.title, second: row.dataIndex }))}
                firstLabel="列名"
                secondLabel="字段名"
                addText="添加列"
                onChange={(rows) =>
                  update(index, { ...draft, columns: rows.map((row) => ({ title: row.first, dataIndex: row.second })) })
                }
              />
            </>
          )}
        </section>
      ))}
    </div>
  );
}

function RowList({
  prefix,
  rows,
  firstLabel,
  secondLabel,
  addText,
  onChange,
}: {
  prefix: string;
  rows: { first: string; second: string }[];
  firstLabel: string;
  secondLabel: string;
  addText: string;
  onChange: (rows: { first: string; second: string }[]) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      {rows.map((row, index) => (
        <div key={index} className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Input
              name={`${prefix}-${index}-first`}
              label={firstLabel}
              value={row.first}
              maxLength={64}
              onChange={(first) => onChange(rows.map((item, at) => (at === index ? { ...item, first } : item)))}
            />
          </div>
          <div className="min-w-0 flex-1">
            <Input
              name={`${prefix}-${index}-second`}
              label={secondLabel}
              value={row.second}
              maxLength={64}
              onChange={(second) => onChange(rows.map((item, at) => (at === index ? { ...item, second } : item)))}
            />
          </div>
          <Button
            variant="link"
            disabled={rows.length <= 1}
            props={buttonProps("删除", "remove")}
            onAction={() => onChange(rows.filter((_, at) => at !== index))}
          />
        </div>
      ))}
      <div>
        <Button
          variant="link"
          size="small"
          props={buttonProps(addText, "add")}
          onAction={() => onChange([...rows, { first: "", second: "" }])}
        />
      </div>
    </div>
  );
}
