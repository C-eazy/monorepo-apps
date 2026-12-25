import {
  componentCatalog,
  createElementId,
  type JsonSchema,
  type Spec,
  type SpecElement,
  type ParentLink,
  type TableApis,
  type TableProps,
  type TreeTableProps,
  type WriteSource,
} from "@ai-admin/page-schema";
import { useState, type ReactNode } from "react";
import type { TemplateSlot } from "../api/templates";
import { insertElement, isSplitPane, parentKeyOf, removeElement, replaceProps } from "../spec/page-state";
import { EventsPanel } from "./events/EventsPanel";
import { PageSourceForm } from "./forms/PageSourceForm";
import { ParentLinkForm } from "./forms/ParentLinkForm";
import { PropsForm } from "./forms/PropsForm";
import { StateForm } from "./forms/StateForm";
import { WriteSourceForm } from "./forms/WriteSourceForm";
import { useBizApis } from "./forms/ApiSelect";
import { compactTableApis, defaultTableApis } from "./table-apis";

const eventKeys = new Set<string>();

const appearanceKeys = new Set([
  "direction",
  "ratio",
  "align",
  "gap",
  "size",
  "placement",
  "centered",
  "height",
  "hoverColor",
  "tableWidth",
  "width",
]);

function pickSchema(schema: JsonSchema, keys: string[]) {
  const properties = Object.fromEntries(
    keys.flatMap((key) => (schema.properties?.[key] ? [[key, schema.properties[key]]] : [])),
  );
  return {
    ...schema,
    properties,
    required: schema.required?.filter((key) => keys.includes(key)),
  };
}

export function Inspector({
  spec,
  selectedId,
  onChange,
  onRemove,
  slots,
  onSlotsChange,
}: {
  spec: Spec;
  selectedId: string | null;
  onChange: (spec: Spec) => void;
  onRemove: (id: string) => void;
  slots?: TemplateSlot[];
  onSlotsChange?: (slots: TemplateSlot[]) => void;
}) {
  const [panel, setPanel] = useState<"props" | "appearance" | "events">("props");
  const selected = selectedId ? spec.elements[selectedId] : null;
  const definition = componentCatalog.find((item) => item.type === selected?.type);
  const schema = definition?.propsSchema;
  const keys = Object.keys(schema?.properties ?? {});
  const appearance = keys.filter((key) => {
    if (key === "columns") {
      const type = schema?.properties?.columns?.type;
      return type === "number" || type === "integer";
    }
    return appearanceKeys.has(key);
  });
  const events = keys.filter((key) => eventKeys.has(key));
  const propsKeys = keys.filter((key) => key !== "source" && key !== "apis" && key !== "parentLink" && !appearance.includes(key) && !events.includes(key));
  const panels = [
    ["props", "属性"],
    ["appearance", "外观"],
    ["events", "事件"],
  ] as const;

  return (
    <aside className="flex min-h-0 flex-col border-l border-[#f0f0f0] bg-white">
      <div className="flex h-10 border-b border-[#f0f0f0]">
        {panels.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`h-10 flex-1 text-[13px] ${
              panel === id ? "border-b-2 border-[#1677ff] text-[#1677ff]" : "text-[#595959]"
            }`}
            onClick={() => setPanel(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {selected && definition && schema && selectedId ? (
          <InspectorBody
            spec={spec}
            selectedId={selectedId}
            panel={panel}
            schema={schema}
            propsKeys={propsKeys}
            appearance={appearance}
            onChange={onChange}
            onRemove={onRemove}
            slots={slots}
            onSlotsChange={onSlotsChange}
          />
        ) : (
          <p className="px-3 py-3 text-xs text-[#8c8c8c]">在画布上点选一个组件。</p>
        )}
      </div>
    </aside>
  );
}

function InspectorBody({
  spec,
  selectedId,
  panel,
  schema,
  propsKeys,
  appearance,
  onChange,
  onRemove,
  slots,
  onSlotsChange,
}: {
  spec: Spec;
  selectedId: string;
  panel: "props" | "appearance" | "events";
  schema: JsonSchema;
  propsKeys: string[];
  appearance: string[];
  onChange: (spec: Spec) => void;
  onRemove: (id: string) => void;
  slots?: TemplateSlot[];
  onSlotsChange?: (slots: TemplateSlot[]) => void;
}) {
  const selected = spec.elements[selectedId];
  const { apis: catalogApis } = useBizApis();
  const writeProps = (props: unknown) => onChange(replaceProps(spec, selectedId, props as SpecElement["props"]));
  if (!selected) {
    return null;
  }
  if (panel === "appearance") {
    return (
      <PanelSection title="外观">
        {appearance.length > 0 ? (
          <PropsForm schema={pickSchema(schema, appearance)} value={selected.props} onChange={writeProps} />
        ) : (
          <p className="text-xs text-[#8c8c8c]">暂无外观配置</p>
        )}
      </PanelSection>
    );
  }
  if (panel === "events") {
    return <EventsPanel spec={spec} selectedId={selectedId} onChange={onChange} />;
  }
  return (
    <div>
      <div className="flex h-8 items-center justify-between border-b border-[#f0f0f0] px-3">
        <span className="text-xs text-[#595959]">组件 ID</span>
        <span className="truncate font-mono text-xs text-[#262626]">{selectedId}</span>
      </div>
      {selectedId === spec.root ? (
        <>
          <PanelSection title="数据源">
            <PageSourceForm value={spec.source} onChange={(source) => onChange({ ...spec, source })} />
          </PanelSection>
          <PanelSection title="状态">
            <StateForm
              value={spec.state}
              onChange={(state) => {
                if (state) {
                  onChange({ ...spec, state });
                  return;
                }
                const next = { ...spec };
                delete next.state;
                onChange(next);
              }}
            />
          </PanelSection>
        </>
      ) : null}
      {selected.type === "Service" ? (
        <PanelSection title="数据源">
          <PageSourceForm
            hint="这块区域的公共数据。页面出现时请求，结果按对象保存。表格列表仍在表格上配置。"
            value={selected.props}
            onChange={writeProps}
          />
        </PanelSection>
      ) : null}
      {selected.type === "Table" || selected.type === "TreeTable" ? (
        <PanelSection title="数据源">
          <div className="flex flex-col gap-3">
            <PageSourceForm
              hint={
                selected.type === "TreeTable"
                  ? "这张树表的列表接口。同一区域里的查询、重置和刷新都请求这里，并按页取全后组成树。"
                  : "这张表的列表接口。同一区域里的查询、重置、翻页和刷新都请求这里。"
              }
              usage="list"
              value={selected.props.source}
              onChange={(source) => {
                const prevUrl = selected.props.source?.url?.trim() ?? "";
                const nextUrl = source.url.trim();
                const next = { ...selected.props, source };
                if (nextUrl && nextUrl !== prevUrl) {
                  next.apis = defaultTableApis(catalogApis, nextUrl);
                }
                writeProps(next);
              }}
            />
            <TableApisForm
              value={selected.props.apis}
              onChange={(apis) => writeProps({ ...selected.props, apis: compactTableApis(apis) })}
            />
            <ParentLinkForm
              spec={spec}
              tableId={selectedId}
              value={selected.props.parentLink}
              onChange={(parentLink: ParentLink | undefined) => {
                const next = { ...selected.props };
                if (parentLink) {
                  next.parentLink = parentLink;
                } else {
                  delete next.parentLink;
                }
                writeProps(next);
              }}
            />
          </div>
        </PanelSection>
      ) : null}
      {selected.type === "Tabs" ? (
        <PanelSection title="页签">
          <TabTitles
            spec={spec}
            tabsId={selectedId}
            onRename={(childId, title) => {
              const child = spec.elements[childId];
              if (!child || child.type !== "Tab") {
                return;
              }
              onChange(replaceProps(spec, childId, { ...child.props, title }));
            }}
            onAdd={() => {
              if (selected.type !== "Tabs") {
                return;
              }
              const id = createElementId();
              onChange(
                insertElement(spec, selectedId, selected.children.length, id, {
                  id,
                  type: "Tab",
                  props: { title: "新页签" },
                  children: [],
                }),
              );
            }}
            onRemove={(childId) => onChange(removeElement(spec, childId))}
          />
        </PanelSection>
      ) : null}
      {propsKeys.length > 0 && selected.type !== "Service" ? (
        <PanelSection title="属性">
          <PropsForm schema={pickSchema(schema, propsKeys)} value={selected.props} onChange={writeProps} />
        </PanelSection>
      ) : selectedId !== spec.root && selected.type !== "Tabs" ? (
        <PanelSection title="属性">
          <p className="text-xs text-[#8c8c8c]">暂无属性</p>
        </PanelSection>
      ) : null}
      {selected.type === "Button" ? (
        <ButtonApiPanel
          spec={spec}
          buttonId={selectedId}
          action={selected.props.action}
          onChange={onChange}
        />
      ) : null}
      {slots && onSlotsChange && slotTypes.has(selected.type) ? (
        <PanelSection title="模板插槽">
          <SlotMark element={selected} slots={slots} onChange={onSlotsChange} />
        </PanelSection>
      ) : null}
      {selectedId !== spec.root && !isSplitPane(spec, selectedId) ? (
        <button type="button" className="mx-3 my-3 text-xs text-[#cf1322]" onClick={() => onRemove(selectedId)}>
          删除组件
        </button>
      ) : null}
    </div>
  );
}

function TableApisForm({
  value,
  onChange,
}: {
  value: TableApis | undefined;
  onChange: (value: TableApis) => void;
}) {
  const apis = value ?? {};
  const patch = (key: keyof TableApis, source: WriteSource | undefined) => onChange({ ...apis, [key]: source });
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[11px] leading-4 text-[#8c8c8c]">
        保存用新增、修改接口，删除、导出和导入用对应接口。选列表接口时会带出同一资源的默认值，之后仍可改。没配时，保存、导出和导入仍按列表地址推导。
      </p>
      <WriteSourceForm label="新增" usage="write" value={apis.create} onChange={(source) => patch("create", source)} />
      <WriteSourceForm label="修改" usage="write" value={apis.update} onChange={(source) => patch("update", source)} />
      <WriteSourceForm label="删除" usage="write" value={apis.remove} onChange={(source) => patch("remove", source)} />
      <WriteSourceForm label="导出" usage="export" value={apis.export} onChange={(source) => patch("export", source)} />
      <WriteSourceForm label="导入" usage="import" value={apis.import} onChange={(source) => patch("import", source)} />
    </div>
  );
}

function tableOfButton(spec: Spec, buttonId: string) {
  const toolbarId = parentKeyOf(spec, buttonId);
  const toolbar = toolbarId ? spec.elements[toolbarId] : undefined;
  if (!toolbar || toolbar.type !== "Toolbar") {
    return null;
  }
  const tableId = parentKeyOf(spec, toolbar.id);
  const table = tableId ? spec.elements[tableId] : undefined;
  if (!table || (table.type !== "Table" && table.type !== "TreeTable")) {
    return null;
  }
  return table;
}

function writeTableApis(spec: Spec, tableId: string, apis: TableApis | undefined, onChange: (spec: Spec) => void) {
  const table = spec.elements[tableId];
  if (!table || (table.type !== "Table" && table.type !== "TreeTable")) {
    return;
  }
  const next = { ...table.props, apis: compactTableApis(apis) } as TableProps | TreeTableProps;
  if (!next.apis) {
    delete next.apis;
  }
  onChange(replaceProps(spec, tableId, next));
}

function ButtonApiPanel({
  spec,
  buttonId,
  action,
  onChange,
}: {
  spec: Spec;
  buttonId: string;
  action: string;
  onChange: (spec: Spec) => void;
}) {
  const table = tableOfButton(spec, buttonId);
  if (!table) {
    if (action === "custom" || !action) {
      return (
        <PanelSection title="接口">
          <p className="text-[11px] leading-4 text-[#8c8c8c]">自定义按钮请在事件里用「请求」调用接口。</p>
        </PanelSection>
      );
    }
    return null;
  }
  const apis = table.props.apis ?? {};
  const patch = (key: keyof TableApis, source: WriteSource | undefined) =>
    writeTableApis(spec, table.id, { ...apis, [key]: source }, onChange);
  if (action === "add") {
    return (
      <PanelSection title="接口">
        <WriteSourceForm
          label="新增"
          hint="新增只插入一行，保存时调用。"
          usage="write"
          value={apis.create}
          onChange={(source) => patch("create", source)}
        />
      </PanelSection>
    );
  }
  if (action === "save") {
    return (
      <PanelSection title="接口">
        <div className="flex flex-col gap-2">
          <WriteSourceForm label="新增" usage="write" value={apis.create} onChange={(source) => patch("create", source)} />
          <WriteSourceForm label="修改" usage="write" value={apis.update} onChange={(source) => patch("update", source)} />
        </div>
      </PanelSection>
    );
  }
  if (action === "remove") {
    return (
      <PanelSection title="接口">
        <WriteSourceForm
          label="删除"
          hint="没配删除接口时，只从当前列表去掉选中行。"
          usage="write"
          value={apis.remove}
          onChange={(source) => patch("remove", source)}
        />
      </PanelSection>
    );
  }
  if (action === "export") {
    return (
      <PanelSection title="接口">
        <WriteSourceForm
          label="导出"
          hint="全部数据导出用这个接口。没配时按列表地址拼 /export。"
          usage="export"
          value={apis.export}
          onChange={(source) => patch("export", source)}
        />
      </PanelSection>
    );
  }
  if (action === "import") {
    return (
      <PanelSection title="接口">
        <WriteSourceForm
          label="导入"
          hint="上传 Excel 后异步导入。没配时，列表地址以 /query 结尾就按它拼 /import，否则读本地 CSV 插入表格。"
          usage="import"
          value={apis.import}
          onChange={(source) => patch("import", source)}
        />
      </PanelSection>
    );
  }
  return (
    <PanelSection title="接口">
      <p className="text-[11px] leading-4 text-[#8c8c8c]">自定义按钮请在事件里用「请求」调用接口。</p>
    </PanelSection>
  );
}

const slotTypes = new Set<SpecElement["type"]>(["SearchBar", "Table", "Form"]);

const slotHints: Partial<Record<SpecElement["type"], string>> = {
  SearchBar: "套用时让用户填查询字段。",
  Table: "套用时让用户填表格标题、列表接口和列。",
  Form: "套用时让用户填表单标题和字段。",
};

function defaultSlotLabel(element: SpecElement) {
  if (element.type === "Table") {
    return element.props.title || "表格";
  }
  if (element.type === "Form") {
    return element.props.title || "表单";
  }
  return "查询条件";
}

function SlotMark({
  element,
  slots,
  onChange,
}: {
  element: SpecElement;
  slots: TemplateSlot[];
  onChange: (slots: TemplateSlot[]) => void;
}) {
  const slot = slots.find((item) => item.nodeId === element.id);
  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-center gap-2 text-xs text-[#262626]">
        <input
          type="checkbox"
          checked={Boolean(slot)}
          onChange={(event) => {
            if (!event.target.checked) {
              onChange(slots.filter((item) => item.nodeId !== element.id));
              return;
            }
            onChange([
              ...slots,
              { key: `slot-${Date.now().toString(36)}`, nodeId: element.id, label: defaultSlotLabel(element) },
            ]);
          }}
        />
        套用模板时让用户填写
      </label>
      {slot ? (
        <div className="grid min-h-7 grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2">
          <span className="text-xs text-[#595959]">向导标题</span>
          <input
            aria-label="插槽名称"
            className="h-7 w-full min-w-0 rounded border border-[#d9d9d9] bg-white px-2 text-xs outline-none focus:border-[#1677ff]"
            value={slot.label}
            maxLength={64}
            onChange={(event) =>
              onChange(slots.map((item) => (item.nodeId === element.id ? { ...item, label: event.target.value } : item)))
            }
          />
        </div>
      ) : null}
      <p className="text-[11px] leading-4 text-[#8c8c8c]">{slotHints[element.type]}</p>
    </div>
  );
}

function TabTitles({
  spec,
  tabsId,
  onRename,
  onAdd,
  onRemove,
}: {
  spec: Spec;
  tabsId: string;
  onRename: (childId: string, title: string) => void;
  onAdd: () => void;
  onRemove: (childId: string) => void;
}) {
  const tabs = spec.elements[tabsId];
  if (!tabs || tabs.type !== "Tabs") {
    return null;
  }
  const pages = tabs.children.flatMap((id) => {
    const child = spec.elements[id];
    return child?.type === "Tab" ? [{ id, title: child.props.title }] : [];
  });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end">
        <button type="button" className="text-xs text-[#1677ff]" onClick={onAdd}>
          添加
        </button>
      </div>
      {pages.map((page, index) => (
        <div key={page.id} className="grid min-h-7 grid-cols-[4.5rem_minmax(0,1fr)_1rem] items-center gap-2">
          <span className="truncate text-xs text-[#595959]">页签 {index + 1}</span>
          <input
            className="h-7 w-full min-w-0 rounded border border-[#d9d9d9] bg-white px-2 text-xs outline-none focus:border-[#1677ff]"
            value={page.title}
            onChange={(event) => onRename(page.id, event.target.value)}
          />
          <button
            type="button"
            aria-label={`删除页签 ${index + 1}`}
            className="text-sm text-muted-foreground"
            onClick={() => onRemove(page.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="border-b border-[#f0f0f0]">
      <button
        type="button"
        className="flex h-9 w-full items-center justify-between bg-[#fafafa] px-3 text-left text-xs text-[#262626]"
        onClick={() => setOpen((current) => !current)}
      >
        {title}
        <span className="text-[#8c8c8c]">{open ? "▴" : "▾"}</span>
      </button>
      {open ? <div className="flex flex-col gap-2 px-3 py-2">{children}</div> : null}
    </section>
  );
}
