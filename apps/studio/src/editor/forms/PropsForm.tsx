import { defaultFieldOutputKey, type JsonSchema } from "@ai-admin/page-schema";
import { ColumnRuleField } from "./ColumnRuleField";
import { useEffect, useState, type ReactNode } from "react";
import { matchBizApi, type BizApi } from "../../api/biz-apis";
import { previewApi, type ApiPreviewResult } from "../../api/preview-api";
import { Dialog, DialogButton } from "../../ui/dialog";
import { ApiPreview } from "./ApiPreview";
import { ApiSelect, useBizApis } from "./ApiSelect";
import { ColumnField } from "./ColumnDialog";
import { SearchField } from "./SearchFieldDialog";

const fieldLabels: Record<string, string> = {
  title: "标题",
  description: "说明",
  fields: "字段",
  name: "字段名",
  label: "名称",
  type: "类型",
  placeholder: "占位",
  options: "选项",
  value: "值",
  columns: "列",
  dataIndex: "字段",
  width: "宽度",
  defaultValue: "默认",
  disabled: "禁用",
  multiple: "多选",
  outputKey: "出参",
  picker: "形态",
  align: "对齐",
  sortable: "排序",
  fixed: "冻结",
  pagination: "分页",
  showHeader: "表头",
  rowSelection: "选择",
  action: "动作",
  variant: "样式",
  direction: "方向",
  ratio: "比例",
  gap: "间距",
  widget: "组件",
  minWidth: "最小宽",
  showOverflow: "溢出",
  filterable: "筛选",
  merge: "合并",
  formatter: "格式",
  source: "数据源",
  optionsSource: "选项接口",
  url: "地址",
  method: "方法",
  listKey: "列表",
  valueKey: "值字段",
  labelKey: "名称字段",
  descriptionKey: "描述字段",
  searchKeys: "搜索字段",
  params: "请求参数",
  showIndex: "序号",
  showSummary: "合计",
  height: "高度",
  hoverColor: "悬浮色",
  children: "子列",
  mergeFields: "合并列",
  startField: "开始",
  endField: "结束",
  progressField: "进度",
  scale: "刻度",
  tableWidth: "任务表宽",
  showProgress: "进度条",
  showToday: "今天",
  treeField: "树列",
  rowKey: "行主键",
  inlineEdit: "行内编辑",
  nodeKey: "节点字段",
  parentField: "上级字段",
  childrenKey: "子级字段",
  size: "尺寸",
  placement: "位置",
  layout: "布局",
  centered: "居中",
  required: "必填",
  editable: "可编辑",
  span: "占列",
  labelWidth: "标签宽",
  min: "最小",
  max: "最大",
};

const valueLabels: Record<string, string> = {
  input: "输入",
  textarea: "多行",
  select: "选择",
  resizeSelect: "双列",
  text: "文本",
  link: "链接",
  tag: "标签",
  button: "按钮",
  switch: "开关",
  group: "表头",
  date: "日期",
  number: "数字",
  percent: "百分比",
  day: "按日",
  week: "按周",
  range: "范围",
  month: "月份",
  datetime: "时间",
  left: "靠左",
  center: "居中",
  right: "靠右",
  none: "无",
  checkbox: "多选",
  radio: "单选",
  vertical: "纵向",
  inline: "行内",
  horizontal: "横向",
  start: "起始",
  end: "末尾",
  line: "线条",
  card: "卡片",
  small: "小",
  middle: "中",
  large: "大",
  primary: "主按钮",
  default: "次按钮",
  top: "上方",
  bottom: "下方",
};

const controlClass =
  "h-7 w-full min-w-0 rounded border border-[#d9d9d9] bg-white px-2 text-xs outline-none focus:border-[#1677ff]";

function labelOf(key: string, schema?: JsonSchema) {
  if (key === "merge") {
    return schema?.type === "boolean" ? "合并" : "合并键";
  }
  return fieldLabels[key] ?? key;
}

function resolveSchema(schema: JsonSchema): JsonSchema {
  if (!schema.$ref) {
    return schema;
  }
  const name = decodeURIComponent(schema.$ref.slice(schema.$ref.lastIndexOf("/") + 1));
  const target = schema.$defs?.[name];
  if (!target) {
    return schema;
  }
  return resolveSchema({ ...target, $defs: target.$defs ?? schema.$defs });
}

function withDefs(parent: JsonSchema, child: JsonSchema): JsonSchema {
  const defs = child.$defs ?? parent.$defs;
  return resolveSchema(defs ? { ...child, $defs: defs } : child);
}

function textOf(value: string) {
  return valueLabels[value] ?? value;
}

function emptyValue(schema: JsonSchema): unknown {
  if (typeof schema.default !== "undefined") {
    return schema.default;
  }
  if (schema.enum?.length) {
    return schema.enum[0];
  }
  if (schema.type === "boolean") {
    return false;
  }
  if (schema.type === "number" || schema.type === "integer") {
    return undefined;
  }
  if (schema.type === "array") {
    return [];
  }
  if (schema.type === "object") {
    return Object.fromEntries(
      Object.entries(schema.properties ?? {}).map(([key, child]) => [key, emptyValue(child)]),
    );
  }
  return "";
}

function isLeaf(schema: JsonSchema) {
  return schema.type !== "object" && schema.type !== "array";
}

function isFlatObject(schema: JsonSchema) {
  return (
    schema.type === "object" &&
    schema.properties != null &&
    Object.values(schema.properties).every(isLeaf)
  );
}

function itemSummary(item: unknown) {
  if (!item || typeof item !== "object") {
    return "未命名";
  }
  const record = item as Record<string, unknown>;
  const title = [record.label, record.title, record.name].find(
    (value) => typeof value === "string" && value.trim() !== "",
  );
  const head = typeof title === "string" ? title : "未命名";
  const kind =
    typeof record.type === "string"
      ? record.type
      : typeof record.widget === "string"
        ? record.widget
        : "";
  return kind ? `${head} · ${textOf(kind)}` : head;
}

function LeafControl({
  schema,
  value,
  onChange,
  required = true,
  placeholder,
  captioned = false,
  defaultChecked,
}: {
  schema: JsonSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  required?: boolean;
  placeholder?: string;
  captioned?: boolean;
  defaultChecked?: boolean;
}) {
  if (schema.enum) {
    const fallback = typeof schema.default === "string" ? schema.default : "";
    const current =
      typeof value === "string" ? value : placeholder === "组件" ? "text" : fallback;
    return (
      <select
        className={controlClass}
        value={current}
        onChange={(event) =>
          onChange(event.target.value === "" ? undefined : event.target.value)
        }
      >
        {!required && placeholder !== "组件" ? <option value="">默认</option> : null}
        {schema.enum.map((option) => (
          <option key={option} value={option}>
            {textOf(option)}
          </option>
        ))}
      </select>
    );
  }

  if (schema.type === "boolean") {
    const checked =
      typeof value === "boolean"
        ? value
        : (defaultChecked ?? (placeholder === "溢出" || schema.default === true));
    const input = (
      <span className="relative inline-flex h-4 w-7 shrink-0 items-center">
        <input
          className="peer sr-only"
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="h-4 w-7 rounded-full bg-[#d9d9d9] peer-checked:bg-[#1677ff]" />
        <span className="absolute left-0.5 h-3 w-3 rounded-full bg-white transition-transform peer-checked:translate-x-3" />
      </span>
    );
    if (!placeholder || captioned) {
      return input;
    }
    return (
      <label className="flex h-8 items-center gap-1.5 text-xs text-muted-foreground">
        {input}
        {placeholder}
      </label>
    );
  }

  if (schema.type === "number" || schema.type === "integer") {
    return (
      <input
        className={controlClass}
        type="number"
        placeholder={placeholder}
        value={typeof value === "number" ? value : ""}
        onChange={(event) =>
          onChange(event.target.value === "" ? undefined : Number(event.target.value))
        }
      />
    );
  }

  return (
    <input
      className={controlClass}
      placeholder={placeholder}
      value={typeof value === "string" ? value : ""}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

const identityKeys = ["label", "title", "name", "dataIndex", "type", "widget"];
const chromeKeys = new Set(["width", "minWidth", "align", "sortable", "fixed", "showOverflow", "filterable", "merge"]);
const fieldsByKind: Record<string, string[]> = {
  input: ["required", "placeholder", "defaultValue", "width", "span", "disabled"],
  textarea: ["required", "placeholder", "defaultValue", "span", "disabled"],
  number: ["required", "placeholder", "min", "max", "defaultValue", "span", "disabled"],
  switch: ["defaultValue", "span", "disabled"],
  select: ["required", "placeholder", "multiple", "outputKey", "defaultValue", "width", "span", "options", "optionsSource", "disabled"],
  resizeSelect: ["required", "placeholder", "multiple", "outputKey", "defaultValue", "width", "span", "options", "optionsSource", "disabled"],
  date: ["required", "placeholder", "picker", "defaultValue", "width", "span", "disabled"],
  group: ["children"],
};

const columnFieldsByKind: Record<string, string[]> = {
  text: ["required"],
  input: ["required", "editable", "placeholder"],
  select: ["required", "editable", "placeholder", "options", "optionsSource"],
  resizeSelect: ["required", "editable", "placeholder", "options", "optionsSource"],
  date: ["required", "editable", "placeholder"],
  switch: ["required", "editable"],
  link: ["required"],
  tag: ["required"],
  button: ["placeholder"],
  group: [],
};

function syncOutputKey(record: Record<string, unknown>, patch: Record<string, unknown>) {
  const next = { ...record, ...patch };
  const selectable = next.type === "select" || next.type === "resizeSelect";
  if (!selectable) {
    delete next.outputKey;
    return next;
  }
  const previous = defaultFieldOutputKey(record);
  const current = typeof record.outputKey === "string" ? record.outputKey.trim() : "";
  if (!current || current === previous) {
    next.outputKey = defaultFieldOutputKey(next);
  }
  return next;
}

function isFilled(value: unknown) {
  if (value == null || value === "" || value === false) {
    return false;
  }
  return !Array.isArray(value) || value.length > 0;
}

function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-h-7 grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2">
      <span className="truncate text-xs text-[#595959]">{label}</span>
      {children}
    </label>
  );
}

function readParams(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : {};
}

function autoUseFieldList(record: Record<string, unknown>, fields?: { name: string }[]) {
  const allowed = new Set((fields ?? []).map((field) => field.name));
  return [
    ...new Set(
      [record.valueKey, record.labelKey, record.descriptionKey]
        .map((item) => (typeof item === "string" ? item.trim() : ""))
        .filter(Boolean),
    ),
  ].filter((name) => allowed.size === 0 || allowed.has(name));
}

function autoSearchKeys(record: Record<string, unknown>, fields?: { name: string; type?: string }[]) {
  const searchable = (fields ?? []).filter((field) => !field.type || field.type === "text");
  const allowed = new Set(searchable.map((field) => field.name));
  return [
    ...new Set(
      [record.labelKey, record.descriptionKey]
        .map((item) => (typeof item === "string" ? item.trim() : ""))
        .filter(Boolean),
    ),
  ].filter((name) => allowed.size === 0 || allowed.has(name));
}

function readSearchKeys(value: unknown) {
  return Array.isArray(value) ? [...new Set(value.map(String).map((item) => item.trim()).filter(Boolean))] : [];
}

function applyOptionsApi(record: Record<string, unknown>, api: BizApi | null) {
  if (!api) {
    return { ...record, url: "" };
  }
  const names = api.fields?.map((field) => field.name) ?? [];
  const valueKey = names[0] ?? api.valueKey;
  const labelKey = names[0] ?? api.labelKey ?? valueKey;
  const descriptionKey = names.find((name) => name !== valueKey && /desc/i.test(name));
  const next: Record<string, unknown> = {
    ...record,
    url: api.url,
    method: api.method === "POST" ? "POST" : "GET",
    listKey: api.listKey,
    valueKey,
    labelKey,
    descriptionKey,
    searchKeys: autoSearchKeys({ labelKey, descriptionKey }, api.fields),
  };
  delete next.labelSearchKey;
  delete next.descriptionSearchKey;
  const params = readParams(record.params);
  if (api.useFieldList) {
    params.useFieldList = autoUseFieldList(next, api.fields);
  } else {
    delete params.useFieldList;
  }
  if (Object.keys(params).length > 0) {
    next.params = params;
  } else {
    delete next.params;
  }
  return next;
}

function readFilters(params: Record<string, unknown>) {
  return Object.entries(params)
    .filter(([key]) => key !== "useFieldList" && key !== "pageSize" && key !== "page")
    .map(([key, value]) => ({
      key,
      value: typeof value === "string" ? value : JSON.stringify(value),
    }));
}

function writeParams(useFieldList: string[] | undefined, pageSize: string, filters: { key: string; value: string }[]) {
  const params: Record<string, unknown> = {};
  if (useFieldList && useFieldList.length > 0) {
    params.useFieldList = useFieldList;
  }
  const size = Math.floor(Number(pageSize));
  if (pageSize.trim() && Number.isFinite(size) && size > 0) {
    params.pageSize = Math.min(100, size);
  }
  for (const row of filters) {
    const key = row.key.trim();
    if (!key || key === "useFieldList" || key === "pageSize" || key === "page") {
      continue;
    }
    const raw = row.value.trim();
    if (!raw) {
      continue;
    }
    try {
      params[key] = JSON.parse(raw) as unknown;
    } catch {
      params[key] = raw;
    }
  }
  return Object.keys(params).length > 0 ? params : undefined;
}

function isRemoteSource(schema: JsonSchema) {
  const properties = schema.properties ?? {};
  return Boolean(properties.url && properties.valueKey && properties.labelKey);
}

function isSearchFieldItem(schema: JsonSchema) {
  const properties = schema.properties ?? {};
  const types = properties.type?.enum ?? [];
  return Boolean(
    properties.name &&
      properties.label &&
      properties.type &&
      types.includes("resizeSelect") &&
      !types.includes("textarea") &&
      !types.includes("switch"),
  );
}

function RemoteSourceFields({
  value,
  onChange,
}: {
  schema?: JsonSchema;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const record = (value ?? {}) as Record<string, unknown>;
  const [open, setOpen] = useState(false);
  const url = typeof record.url === "string" ? record.url.trim() : "";
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_28px] items-center gap-2">
        <span className="text-xs text-[#595959]">接口</span>
        <ApiSelect
          value={url}
          method={typeof record.method === "string" ? record.method : undefined}
          usage="options"
          onSelect={(api) => onChange(applyOptionsApi(record, api))}
        />
        <button
          type="button"
          className="flex h-7 w-7 items-center justify-center rounded border border-[#d9d9d9] text-[#595959]"
          aria-label="高级设置"
          onClick={() => setOpen(true)}
        >
          <GearIcon />
        </button>
      </div>
      {open ? (
        <RemoteSourceDialog
          value={record}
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

function RemoteSourceDialog({
  value,
  onClose,
  onConfirm,
}: {
  value: Record<string, unknown>;
  onClose: () => void;
  onConfirm: (value: Record<string, unknown>) => void;
}) {
  const { apis } = useBizApis();
  const [draft, setDraft] = useState<Record<string, unknown>>(() => {
    const next = { ...value };
    delete next.labelSearchKey;
    delete next.descriptionSearchKey;
    if (!Array.isArray(next.searchKeys)) {
      const legacy = [value.labelSearchKey, value.descriptionSearchKey]
        .map((item) => (typeof item === "string" ? item.trim() : ""))
        .filter(Boolean);
      next.searchKeys = legacy.length > 0 ? [...new Set(legacy)] : autoSearchKeys(next);
    }
    return next;
  });
  const initialParams = readParams(value.params);
  const [useFieldList, setUseFieldList] = useState(
    Array.isArray(initialParams.useFieldList) ? initialParams.useFieldList.map(String) : [],
  );
  const [fieldsManual, setFieldsManual] = useState(
    Array.isArray(initialParams.useFieldList) && initialParams.useFieldList.length > 0,
  );
  const [searchKeys, setSearchKeys] = useState(() => {
    if (Array.isArray(value.searchKeys)) {
      return readSearchKeys(value.searchKeys);
    }
    const legacy = [value.labelSearchKey, value.descriptionSearchKey]
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter(Boolean);
    return legacy.length > 0 ? [...new Set(legacy)] : autoSearchKeys(value);
  });
  const [searchManual, setSearchManual] = useState(
    Array.isArray(value.searchKeys) ||
      typeof value.labelSearchKey === "string" ||
      typeof value.descriptionSearchKey === "string",
  );
  const [pageSize, setPageSize] = useState(initialParams.pageSize == null ? "" : String(initialParams.pageSize));
  const [filters, setFilters] = useState(readFilters(initialParams));
  const [testing, setTesting] = useState(false);
  const [preview, setPreview] = useState<ApiPreviewResult | null>(null);
  const [error, setError] = useState("");
  const url = typeof draft.url === "string" ? draft.url.trim() : "";
  const api = matchBizApi(apis, url, typeof draft.method === "string" ? draft.method : undefined);
  const fieldOptions = api?.fields ?? [];
  const searchFieldOptions = fieldOptions.filter((field) => !field.type || field.type === "text");
  useEffect(() => {
    if (fieldsManual || !api?.useFieldList) {
      return;
    }
    setUseFieldList(autoUseFieldList(draft, api.fields));
  }, [api, draft.descriptionKey, draft.labelKey, draft.valueKey, fieldsManual]);
  useEffect(() => {
    if (searchManual) {
      return;
    }
    setSearchKeys(autoSearchKeys(draft, api?.fields));
  }, [api, draft.descriptionKey, draft.labelKey, searchManual]);
  const update = (patch: Record<string, unknown>) => setDraft((current) => ({ ...current, ...patch }));
  const confirm = () => {
    const sendFields = api ? Boolean(api.useFieldList) : useFieldList.length > 0;
    const params = writeParams(sendFields ? useFieldList : undefined, pageSize, filters);
    const next = { ...draft };
    delete next.labelSearchKey;
    delete next.descriptionSearchKey;
    if (searchFieldOptions.length > 0 || searchKeys.length > 0) {
      next.searchKeys = searchKeys;
    } else {
      delete next.searchKeys;
    }
    if (params) {
      next.params = params;
    } else {
      delete next.params;
    }
    onConfirm(next);
  };
  const test = () => {
    if (!url) {
      return;
    }
    const sendFields = api ? Boolean(api.useFieldList) : useFieldList.length > 0;
    const params = writeParams(sendFields ? useFieldList : undefined, pageSize, filters) ?? {};
    setTesting(true);
    setPreview(null);
    setError("");
    previewApi(
      {
        url,
        method: draft.method === "POST" ? "POST" : "GET",
      },
      { ...params, page: 1, pageSize: params.pageSize ?? 10 },
    )
      .then(setPreview)
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "请求失败");
      })
      .finally(() => setTesting(false));
  };
  return (
    <Dialog
      title="高级设置"
      width={800}
      onClose={onClose}
      footer={
        <>
          <DialogButton onClick={onClose}>取消</DialogButton>
          <DialogButton primary onClick={confirm}>
            确认
          </DialogButton>
        </>
      }
    >
      <div className="mb-4 border-b border-[#1677ff] pb-2 text-sm text-[#1677ff]">接口设置</div>
      <div className="flex flex-col gap-4">
        <SettingRow label="发送方式">
          <div className="flex">
            {(["GET", "POST"] as const).map((method, index) => (
              <button
                key={method}
                type="button"
                className={`h-8 border px-4 text-sm ${index === 0 ? "rounded-l" : "rounded-r border-l-0"} ${
                  (draft.method ?? "GET") === method
                    ? "border-[#1677ff] bg-[#1677ff] text-white"
                    : "border-[#d9d9d9] bg-white"
                }`}
                onClick={() => update({ method })}
              >
                {method}
              </button>
            ))}
          </div>
        </SettingRow>
        <SettingRow label="接口" required>
          <ApiSelect
            className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
            value={url}
            method={typeof draft.method === "string" ? draft.method : undefined}
            usage="options"
            onSelect={(nextApi) => {
              const next = applyOptionsApi(draft, nextApi);
              setDraft(next);
              const params = readParams(next.params);
              setUseFieldList(Array.isArray(params.useFieldList) ? params.useFieldList.map(String) : []);
              setFieldsManual(false);
              setSearchKeys(readSearchKeys(next.searchKeys));
              setSearchManual(false);
            }}
          />
        </SettingRow>
        {url.includes(":") ? (
          <SettingRow label="接口地址" required>
            <input
              className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
              value={url}
              onChange={(event) => update({ url: event.target.value })}
            />
          </SettingRow>
        ) : null}
        <SettingRow label="列表字段">
          <input
            className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
            placeholder="如 data.list"
            value={typeof draft.listKey === "string" ? draft.listKey : ""}
            onChange={(event) => update({ listKey: event.target.value || undefined })}
          />
        </SettingRow>
        <SettingRow label="值字段">
          <input
            className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
            placeholder="如 material"
            value={typeof draft.valueKey === "string" ? draft.valueKey : ""}
            onChange={(event) => update({ valueKey: event.target.value || undefined })}
          />
        </SettingRow>
        <SettingRow label="名称字段">
          <input
            className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
            placeholder="如 materialDesc"
            value={typeof draft.labelKey === "string" ? draft.labelKey : ""}
            onChange={(event) => update({ labelKey: event.target.value || undefined })}
          />
        </SettingRow>
        <SettingRow label="描述字段">
          <input
            className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
            placeholder="选填"
            value={typeof draft.descriptionKey === "string" ? draft.descriptionKey : ""}
            onChange={(event) => update({ descriptionKey: event.target.value || undefined })}
          />
        </SettingRow>
        <div className="border-t border-[#f0f0f0] pt-3 text-sm text-[#1677ff]">请求参数</div>
        {searchFieldOptions.length > 0 ? (
          <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-start gap-3">
            <span className="pt-1 text-right text-sm text-[#595959]">搜索字段</span>
            <div className="flex flex-wrap gap-2">
              {searchFieldOptions.map((field) => {
                const checked = searchKeys.includes(field.name);
                return (
                  <label key={field.name} className="flex items-center gap-1 text-sm text-[#262626]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setSearchManual(true);
                        setSearchKeys((current) =>
                          checked ? current.filter((name) => name !== field.name) : [...current, field.name],
                        );
                      }}
                    />
                    {field.label}
                  </label>
                );
              })}
            </div>
          </div>
        ) : null}
        {api?.useFieldList ? (
          <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-start gap-3">
            <span className="pt-1 text-right text-sm text-[#595959]">返回字段</span>
            <div className="flex flex-wrap gap-2">
              {fieldOptions.map((field) => {
                const checked = useFieldList.includes(field.name);
                return (
                  <label key={field.name} className="flex items-center gap-1 text-sm text-[#262626]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setFieldsManual(true);
                        setUseFieldList((current) =>
                          checked ? current.filter((name) => name !== field.name) : [...current, field.name],
                        );
                      }}
                    />
                    {field.label}
                  </label>
                );
              })}
            </div>
          </div>
        ) : null}
        <SettingRow label="每页条数">
          <input
            className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
            placeholder="双列默认 10，普通选择默认 100"
            value={pageSize}
            onChange={(event) => setPageSize(event.target.value)}
          />
        </SettingRow>
        <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-start gap-3">
          <span className="pt-1 text-right text-sm text-[#595959]">固定条件</span>
          <div className="flex flex-col gap-2">
            {filters.map((row, index) => (
              <div key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2">
                <input
                  className="h-8 rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
                  placeholder="参数名"
                  value={row.key}
                  onChange={(event) =>
                    setFilters((current) =>
                      current.map((item, currentIndex) =>
                        currentIndex === index ? { ...item, key: event.target.value } : item,
                      ),
                    )
                  }
                />
                <input
                  className="h-8 rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
                  placeholder="参数值"
                  value={row.value}
                  onChange={(event) =>
                    setFilters((current) =>
                      current.map((item, currentIndex) =>
                        currentIndex === index ? { ...item, value: event.target.value } : item,
                      ),
                    )
                  }
                />
                <button
                  type="button"
                  className="text-sm text-[#cf1322]"
                  onClick={() => setFilters((current) => current.filter((_, currentIndex) => currentIndex !== index))}
                >
                  删除
                </button>
              </div>
            ))}
            <button
              type="button"
              className="w-fit text-sm text-[#1677ff]"
              onClick={() => setFilters((current) => [...current, { key: "", value: "" }])}
            >
              + 添加条件
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-3 pl-[5.5rem]">
          <button
            type="button"
            className="h-8 w-fit rounded border border-[#d9d9d9] px-3 text-sm disabled:text-[#bfbfbf]"
            disabled={!url || testing}
            onClick={test}
          >
            {testing ? "请求中" : "测试接口"}
          </button>
          <ApiPreview result={preview} error={error} />
        </div>
      </div>
    </Dialog>
  );
}

function SettingRow({
  label,
  required = false,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3">
      <span className="text-right text-sm text-[#595959]">
        {required ? <span className="mr-1 text-[#cf1322]">*</span> : null}
        {label}
      </span>
      {children}
    </label>
  );
}

function GearIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="8" cy="8" r="2.2" />
      <path d="M8 1.6v1.6M8 12.8v1.6M1.6 8h1.6M12.8 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" />
    </svg>
  );
}

function ObjectFields({
  schema,
  value,
  onChange,
  hiddenKeys,
}: {
  schema: JsonSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  hiddenKeys?: string[];
}) {
  if (isRemoteSource(schema)) {
    return <RemoteSourceFields schema={schema} value={value} onChange={onChange} />;
  }
  const record = (value ?? {}) as Record<string, unknown>;
  const properties = schema.properties ?? {};
  const keys = Object.keys(properties);
  const kindKey = keys.includes("widget") ? "widget" : keys.includes("type") ? "type" : null;
  if (kindKey && keys.length > 4) {
    return (
      <KindFields
        schema={schema}
        record={record}
        kindKey={kindKey}
        hiddenKeys={hiddenKeys}
        onChange={onChange}
      />
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {Object.entries(properties).map(([key, child]) => (
        <FieldBlock
          key={key}
          name={key}
          schema={schema}
          child={child}
          record={record}
          onChange={onChange}
        />
      ))}
    </div>
  );
}

function FieldBlock({
  name,
  schema,
  child,
  record,
  onChange,
  captioned = true,
}: {
  name: string;
  schema: JsonSchema;
  child: JsonSchema;
  record: Record<string, unknown>;
  onChange: (value: unknown) => void;
  captioned?: boolean;
}) {
  const resolved = withDefs(schema, child);
  if ((name === "required" || name === "editable") && resolved.anyOf) {
    return (
      <ColumnRuleField
        label={labelOf(name, resolved)}
        name={name === "editable" ? "editable" : "required"}
        value={record[name]}
        onChange={(next) => onChange({ ...record, [name]: next })}
      />
    );
  }
  if (name === "merge" && resolved.type !== "boolean") {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-[11px] text-muted-foreground">{labelOf(name, resolved)}</span>
        <MergeInput value={record[name]} onChange={(next) => onChange({ ...record, [name]: next })} />
      </div>
    );
  }
  if (resolved.type === "array" && resolved.items) {
    const item = withDefs(resolved, resolved.items);
    if (item.properties?.dataIndex && item.properties.title && item.properties.widget) {
      return (
        <ColumnField
          value={record[name]}
          source={record.source}
          widgets={item.properties.widget.enum ?? ["text"]}
          onChange={(next) => onChange({ ...record, [name]: next })}
          renderDetail={(column, change) => (
            <PropsForm
              schema={item}
              value={column}
              onChange={change}
              hiddenKeys={["title", "dataIndex", "widget", "formatter", "children"]}
            />
          )}
        />
      );
    }
    if (isSearchFieldItem(item)) {
      return (
        <SearchField
          value={record[name]}
          types={item.properties?.type?.enum ?? ["input", "select", "resizeSelect", "date"]}
          onChange={(next) => onChange({ ...record, [name]: next })}
          renderDetail={(field, change) => (
            <PropsForm schema={item} value={field} onChange={change} hiddenKeys={["name", "label", "type"]} />
          )}
        />
      );
    }
  }
  const control = (
    <PropsForm
      schema={resolved}
      value={record[name]}
      required={schema.required?.includes(name) ?? false}
      placeholder={labelOf(name, resolved)}
      captioned={captioned}
      defaultChecked={name === "filterable" ? (record.widget ?? "text") !== "button" : undefined}
      onChange={(next) => onChange({ ...record, [name]: next })}
    />
  );
  if (!captioned) {
    return control;
  }
  if (child.type === "boolean") {
    return (
      <label className="flex h-7 items-center justify-between">
        <span className="text-xs text-[#595959]">{labelOf(name, resolved)}</span>
        {control}
      </label>
    );
  }
  if (!isLeaf(child)) {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-[11px] text-muted-foreground">{labelOf(name, resolved)}</span>
        {control}
      </div>
    );
  }
  return <FieldRow label={labelOf(name, resolved)}>{control}</FieldRow>;
}

function isOptionItem(schema: JsonSchema) {
  const properties = schema.properties ?? {};
  return Boolean(properties.value && properties.label);
}

function OptionList({
  schema,
  items,
  onChange,
}: {
  schema: JsonSchema;
  items: unknown[];
  onChange: (value: unknown[]) => void;
}) {
  const properties = schema.properties ?? {};
  const fields = ["label", "value", "description"].filter((key) => properties[key]);
  const update = (index: number, key: string, next: unknown) => {
    onChange(
      items.map((current, currentIndex) =>
        currentIndex === index ? { ...(current as Record<string, unknown>), [key]: next } : current,
      ),
    );
  };
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item, index) => {
        const record = (item ?? {}) as Record<string, unknown>;
        return (
          <div key={index} className="rounded-md border border-border px-2 py-2">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="truncate text-xs">{typeof record.label === "string" && record.label ? record.label : "新选项"}</span>
              <button
                type="button"
                aria-label="删除"
                className="text-sm text-muted-foreground"
                onClick={() => onChange(items.filter((_, currentIndex) => currentIndex !== index))}
              >
                ×
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
              {fields.map((key) => (
                <FieldRow key={key} label={labelOf(key)}>
                  <LeafControl
                    schema={properties[key]}
                    value={record[key]}
                    required={schema.required?.includes(key) ?? false}
                    placeholder={labelOf(key)}
                    captioned
                    onChange={(next) => update(index, key, next)}
                  />
                </FieldRow>
              ))}
            </div>
          </div>
        );
      })}
      <button
        type="button"
        className="h-7 rounded-md border border-input bg-background text-xs"
        onClick={() => onChange([...items, emptyValue(schema)])}
      >
        添加
      </button>
    </div>
  );
}

function DropdownSource({
  schema,
  record,
  onChange,
}: {
  schema: JsonSchema;
  record: Record<string, unknown>;
  onChange: (value: unknown) => void;
}) {
  const properties = schema.properties ?? {};
  const source = record.optionsSource as { url?: string } | undefined;
  const [mode, setMode] = useState(source?.url?.trim() ? "remote" : "local");
  const options = Array.isArray(record.options) ? record.options : [];
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-1">
        {(
          [
            ["local", "手动"],
            ["remote", "接口"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`h-7 rounded-md border text-xs ${
              mode === key ? "border-[#1677ff] text-[#1677ff]" : "border-input text-muted-foreground"
            }`}
            onClick={() => {
              setMode(key);
              if (key === "local") {
                onChange({ ...record, optionsSource: undefined });
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {mode === "remote" && properties.optionsSource ? (
        <RemoteSourceFields
          schema={properties.optionsSource}
          value={record.optionsSource}
          onChange={(next) => onChange({ ...record, optionsSource: next })}
        />
      ) : (
        <OptionList
          schema={properties.options?.items ?? { type: "object", properties: {} }}
          items={options}
          onChange={(next) => onChange({ ...record, options: next })}
        />
      )}
    </div>
  );
}

function KindFields({
  schema,
  record,
  kindKey,
  hiddenKeys,
  onChange,
}: {
  schema: JsonSchema;
  record: Record<string, unknown>;
  kindKey: string;
  hiddenKeys?: string[];
  onChange: (value: unknown) => void;
}) {
  const [more, setMore] = useState(false);
  const properties = schema.properties ?? {};
  const keys = Object.keys(properties);
  const rawKind = record[kindKey];
  const kind = typeof rawKind === "string" ? rawKind : kindKey === "widget" ? "text" : "";
  const kindFields = kindKey === "widget" ? columnFieldsByKind : fieldsByKind;
  const claimed = new Set(Object.values(kindFields).flat());
  const hidden = new Set(hiddenKeys ?? []);
  const primary = identityKeys.filter((key) => keys.includes(key) && !hidden.has(key));
  const specific = [
    ...(kindFields[kind] ?? []),
    ...keys.filter((key) => !identityKeys.includes(key) && !chromeKeys.has(key) && !claimed.has(key)),
  ].filter(
    (key, index, list) =>
      keys.includes(key) &&
      !hidden.has(key) &&
      list.indexOf(key) === index &&
      !(key === "optionsSource" && keys.includes("options")),
  );
  const advanced = keys.filter((key) => chromeKeys.has(key) && !hidden.has(key) && !specific.includes(key));
  const filled = advanced.filter((key) => isFilled(record[key])).length;
  const change = (next: unknown) => {
    const patched = (next ?? {}) as Record<string, unknown>;
    if (patched.name !== record.name || patched.multiple !== record.multiple || patched.type !== record.type) {
      onChange(syncOutputKey(record, patched));
      return;
    }
    onChange(patched);
  };
  const render = (key: string, captioned = true) => {
    if (key === "options" && properties.optionsSource?.properties?.url) {
      return <DropdownSource key={key} schema={schema} record={record} onChange={change} />;
    }
    if (key === "outputKey") {
      const shown =
        typeof record.outputKey === "string" && record.outputKey.trim()
          ? record.outputKey
          : defaultFieldOutputKey(record);
      return (
        <FieldRow key={key} label="出参">
          <input
            className={controlClass}
            value={shown}
            onChange={(event) => change({ ...record, outputKey: event.target.value || undefined })}
          />
        </FieldRow>
      );
    }
    return (
      <FieldBlock
        key={key}
        name={key}
        schema={schema}
        child={properties[key]}
        record={record}
        captioned={captioned}
        onChange={change}
      />
    );
  };
  return (
    <div className="flex flex-col gap-2">
      {primary.map((key) => render(key))}
      {specific.map((key) => render(key))}
      {advanced.length > 0 ? (
        <div>
          <button
            type="button"
            className="h-7 text-xs text-muted-foreground"
            onClick={() => setMore((open) => !open)}
          >
            {more ? "▾" : "▸"} 更多{filled > 0 ? ` ${filled}` : ""}
          </button>
          {more ? (
            <div className="grid grid-cols-2 gap-1">{advanced.map((key) => render(key, false))}</div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function FlatItems({
  schema,
  items,
  onChange,
}: {
  schema: JsonSchema;
  items: unknown[];
  onChange: (value: unknown[]) => void;
}) {
  const entries = Object.entries(schema.properties ?? {});
  const columns = entries.length <= 3 ? entries.length : 2;
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item, index) => {
        const record = (item ?? {}) as Record<string, unknown>;
        return (
          <div key={index} className="flex items-start gap-1">
            <div
              className="grid min-w-0 flex-1 gap-1"
              style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
            >
              {entries.map(([key, child]) => (
                <PropsForm
                  key={key}
                  schema={withDefs(schema, child)}
                  value={record[key]}
                  required={schema.required?.includes(key) ?? false}
                  placeholder={labelOf(key)}
                  onChange={(next) =>
                    onChange(
                      items.map((current, currentIndex) =>
                        currentIndex === index
                          ? { ...(current as Record<string, unknown>), [key]: next }
                          : current,
                      ),
                    )
                  }
                />
              ))}
            </div>
            <button
              type="button"
              aria-label="删除"
              className="h-8 w-6 shrink-0 text-sm text-muted-foreground"
              onClick={() => onChange(items.filter((_, currentIndex) => currentIndex !== index))}
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}

function NestedItems({
  schema,
  items,
  onChange,
}: {
  schema: JsonSchema;
  items: unknown[];
  onChange: (value: unknown[]) => void;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item, index) => (
        <div key={index} className="rounded-md border border-border">
          <div className="flex h-8 items-center">
            <button
              type="button"
              className="min-w-0 flex-1 truncate px-2 text-left text-xs"
              onClick={() => setOpenIndex(openIndex === index ? null : index)}
            >
              {openIndex === index ? "▾" : "▸"} {itemSummary(item)}
            </button>
            <button
              type="button"
              aria-label="删除"
              className="h-8 w-7 text-sm text-muted-foreground"
              onClick={() => {
                onChange(items.filter((_, currentIndex) => currentIndex !== index));
                setOpenIndex(null);
              }}
            >
              ×
            </button>
          </div>
          {openIndex === index ? (
            <div className="border-t border-border px-2 py-2">
              <PropsForm
                schema={withDefs(schema, schema)}
                value={item}
                onChange={(next) =>
                  onChange(
                    items.map((current, currentIndex) =>
                      currentIndex === index ? next : current,
                    ),
                  )
                }
              />
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function MergeInput({ value, onChange }: { value: unknown; onChange: (value: unknown) => void }) {
  const mode = typeof value === "string" ? "fn" : "fields";
  return (
    <div className="flex flex-col gap-1.5">
      <select
        className={controlClass}
        value={mode}
        onChange={(event) => onChange(event.target.value === "fn" ? "(row, field) => []" : [])}
      >
        <option value="fields">字段数组</option>
        <option value="fn">函数</option>
      </select>
      {mode === "fn" ? (
        <textarea
          className="min-h-16 w-full rounded border border-[#d9d9d9] bg-white px-2 py-1 text-xs outline-none focus:border-[#1677ff]"
          value={typeof value === "string" ? value : ""}
          spellCheck={false}
          placeholder="(row, field) => [row.orderId]"
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <TextItems items={Array.isArray(value) ? value : []} onChange={onChange} />
      )}
    </div>
  );
}

function TextItems({
  items,
  onChange,
}: {
  items: unknown[];
  onChange: (value: unknown[]) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-1">
          <input
            className={controlClass}
            value={item == null ? "" : String(item)}
            onChange={(event) =>
              onChange(items.map((current, currentIndex) => (currentIndex === index ? event.target.value : current)))
            }
          />
          <button
            type="button"
            aria-label="删除"
            className="h-8 w-6 shrink-0 text-sm text-muted-foreground"
            onClick={() => onChange(items.filter((_, currentIndex) => currentIndex !== index))}
          >
            ×
          </button>
        </div>
      ))}
      <button
        type="button"
        className="h-7 rounded-md border border-input bg-background text-xs"
        onClick={() => onChange([...items, ""])}
      >
        添加
      </button>
    </div>
  );
}

export function PropsForm({
  schema: incoming,
  value,
  onChange,
  required = true,
  placeholder,
  captioned = false,
  defaultChecked,
  hiddenKeys,
}: {
  schema: JsonSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  required?: boolean;
  placeholder?: string;
  captioned?: boolean;
  defaultChecked?: boolean;
  hiddenKeys?: string[];
}) {
  const schema = resolveSchema(incoming);
  if (schema.type === "object" && schema.properties) {
    return <ObjectFields schema={schema} value={value} onChange={onChange} hiddenKeys={hiddenKeys} />;
  }

  if (schema.type === "array" && schema.items) {
    const items = Array.isArray(value) ? value : [];
    const itemSchema = withDefs(schema, schema.items);
    if (itemSchema.type === "string" || itemSchema.type === "number" || itemSchema.type === "integer") {
      return <TextItems items={items} onChange={onChange} />;
    }
    const propertyCount = Object.keys(itemSchema.properties ?? {}).length;
    const compact = isFlatObject(itemSchema) && propertyCount <= 4 && !isOptionItem(itemSchema);
    return (
      <div className="flex flex-col gap-1.5">
        {compact ? (
          <FlatItems schema={itemSchema} items={items} onChange={onChange} />
        ) : isOptionItem(itemSchema) ? (
          <OptionList schema={itemSchema} items={items} onChange={onChange} />
        ) : (
          <NestedItems schema={itemSchema} items={items} onChange={onChange} />
        )}
        {isOptionItem(itemSchema) ? null : (
          <button
            type="button"
            className="h-7 rounded-md border border-input bg-background text-xs"
            onClick={() => onChange([...items, emptyValue(itemSchema)])}
          >
            添加
          </button>
        )}
      </div>
    );
  }

  return (
    <LeafControl
      schema={schema}
      value={value}
      required={required}
      placeholder={placeholder}
      captioned={captioned}
      defaultChecked={defaultChecked}
      onChange={onChange}
    />
  );
}
