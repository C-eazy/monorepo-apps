import {
  actionByName,
  triggerLabels,
  type Condition,
  type EventFlow,
  type FlowNode,
  type PageSource,
} from "@ai-admin/page-schema";
import { Modal } from "antd";

export type SourceSnapshot = {
  id: string;
  data?: unknown;
  records: Record<string, unknown>[];
  total?: number;
  query: Record<string, unknown>;
  source?: PageSource;
};

export type SourceHandle = {
  id: string;
  reload: (query?: Record<string, unknown>) => Promise<SourceSnapshot>;
  write: (patch: { data?: unknown; records?: Record<string, unknown>[]; total?: number; query?: Record<string, unknown> }) => void;
  snapshot: () => SourceSnapshot;
  setError: (message: string) => void;
};

export type FlowRegistry = {
  list: () => SourceHandle[];
  get: (id: string) => SourceHandle | undefined;
};

type PageView = {
  state: Record<string, unknown>;
  sources: Record<string, SourceSnapshot>;
  data?: unknown;
  records: Record<string, unknown>[];
  total?: number;
  query: Record<string, unknown>;
  source?: PageSource;
};

const fnCache = new Map<string, ((value: unknown, input: Record<string, unknown>, page: PageView) => unknown) | null>();

export class FlowStopped extends Error {
  constructor() {
    super("已取消");
    this.name = "FlowStopped";
  }
}

function readPath(root: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((current, key) => {
    if (current && typeof current === "object" && key in (current as Record<string, unknown>)) {
      return (current as Record<string, unknown>)[key];
    }
    return undefined;
  }, root);
}

function parseLiteral(raw: string | undefined): unknown {
  if (raw == null) {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return undefined;
  }
  if (trimmed === "true") {
    return true;
  }
  if (trimmed === "false") {
    return false;
  }
  if (trimmed === "null") {
    return null;
  }
  if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      return raw;
    }
  }
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  return raw;
}

function applyPortFn(source: string, value: unknown, input: Record<string, unknown>, page: PageView) {
  const body = source.trim();
  if (!body) {
    return value;
  }
  let compiled = fnCache.get(body);
  if (compiled === undefined) {
    try {
      compiled = new Function("value", "input", "page", `"use strict"; return (${body})(value, input, page);`) as (
        value: unknown,
        input: Record<string, unknown>,
        page: PageView,
      ) => unknown;
    } catch {
      compiled = null;
    }
    fnCache.set(body, compiled);
  }
  if (!compiled) {
    throw new Error("函数无法解析");
  }
  return compiled(value, input, page);
}

function asQuery(value: unknown): Record<string, unknown> | undefined {
  if (value == null || value === "") {
    return undefined;
  }
  if (typeof value === "string") {
    const parsed = parseLiteral(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    throw new Error("条件要连上查询出参，或写成 JSON 对象");
  }
  if (typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  throw new Error("条件要是对象");
}

function pageView(
  registry: FlowRegistry,
  currentSourceId: string,
  getState: () => Record<string, unknown>,
): PageView {
  const sources = Object.fromEntries(registry.list().map((item) => [item.id, item.snapshot()]));
  const current = sources[currentSourceId] ?? registry.get(currentSourceId)?.snapshot();
  return {
    state: getState(),
    sources,
    data: current?.data,
    records: current?.records ?? [],
    total: current?.total,
    query: current?.query ?? {},
    source: current?.source,
  };
}

function callable(handles: SourceHandle[]) {
  return handles.filter((item) => item.snapshot().source?.url?.trim());
}

function resolveTargets(key: string, currentSourceId: string, registry: FlowRegistry) {
  if (key === "*" || key === "全部") {
    const all = callable(registry.list());
    if (all.length === 0) {
      throw new Error("页面上没有可调用的数据源");
    }
    return all;
  }
  const id = key || currentSourceId || "page";
  const found = registry.get(id);
  if (!found) {
    throw new Error("找不到数据源");
  }
  if (!found.snapshot().source?.url?.trim()) {
    throw new Error("这个数据源没有接口地址");
  }
  return [found];
}

function writeOne(target: SourceHandle, emitted: unknown) {
  if (Array.isArray(emitted)) {
    target.write({ records: emitted as Record<string, unknown>[] });
    return;
  }
  if (!emitted || typeof emitted !== "object") {
    return;
  }
  const row = emitted as { records?: unknown; total?: number; query?: unknown };
  if (!Array.isArray(row.records)) {
    return;
  }
  target.write({
    records: row.records as Record<string, unknown>[],
    total: row.total,
    query: row.query && typeof row.query === "object" && !Array.isArray(row.query) ? (row.query as Record<string, unknown>) : undefined,
  });
}

function writeEmitted(targets: SourceHandle[], emitted: unknown) {
  if (targets.length === 1) {
    writeOne(targets[0], emitted);
    return;
  }
  if (!Array.isArray(emitted)) {
    return;
  }
  for (const item of emitted) {
    if (!item || typeof item !== "object" || !("id" in item)) {
      continue;
    }
    const target = targets.find((candidate) => candidate.id === String((item as { id: unknown }).id));
    if (target) {
      writeOne(target, item);
    }
  }
}

export type FlowTraceStep = {
  nodeId: string;
  label: string;
  status: string;
  inputs: Record<string, unknown>;
  outputs: Record<string, unknown>;
  error?: string;
};

export type FlowAssume = "成功" | "失败" | "无数据";

export type FlowForms = {
  fill: (id: string, data?: Record<string, unknown>) => void;
  validate: (id: string) => Promise<Record<string, unknown>>;
};

export type FlowTables = {
  validate: (id: string) => Record<string, unknown>[];
  writeRow: (
    id: string,
    probe: { key?: string; row?: Record<string, unknown> },
    patch: Record<string, unknown>,
  ) => Record<string, unknown>;
  addRow: (id: string, patch?: Record<string, unknown>) => Record<string, unknown>;
  removeRows: (id: string) => Promise<Record<string, unknown>[]>;
  exportRows: (id: string) => Promise<{ count: number }>;
  importRows: (id: string) => Promise<{ count: number }>;
  saveRows: (id: string) => Promise<Record<string, unknown>[]>;
};

function headerMap(value: unknown) {
  if (value == null || value === "") {
    return {};
  }
  const source = typeof value === "string" ? parseLiteral(value) : value;
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    throw new Error("请求头要是 JSON 对象");
  }
  return Object.fromEntries(Object.entries(source as Record<string, unknown>).map(([key, item]) => [key, String(item ?? "")]));
}

function recordsOf(value: unknown): Record<string, unknown>[] | undefined {
  if (Array.isArray(value)) {
    return value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item));
  }
  if (value && typeof value === "object") {
    const row = value as { records?: unknown; data?: unknown; list?: unknown };
    for (const key of ["records", "data", "list"] as const) {
      if (Array.isArray(row[key])) {
        return recordsOf(row[key]);
      }
    }
  }
  return undefined;
}

function isEmptyResult(value: unknown) {
  if (value == null || value === "") {
    return true;
  }
  if (Array.isArray(value)) {
    return value.length === 0;
  }
  const records = recordsOf(value);
  return records ? records.length === 0 : false;
}

function stepLabel(node: FlowNode) {
  if (node.kind === "trigger") {
    return "触发";
  }
  if (node.kind === "condition") {
    return "条件";
  }
  return actionByName(node.action ?? "")?.label ?? node.action ?? "动作";
}

function branchPort(node: FlowNode, branch: string) {
  const named = node.outputs.find((port) => port.name === branch);
  if (named) {
    return named;
  }
  if (branch === "成功") {
    return node.outputs.find((port) => port.name === "result") ?? node.outputs[0];
  }
  return undefined;
}

async function callRequest(fields: Record<string, unknown>) {
  const url = String(fields.url ?? "").trim();
  if (!url) {
    throw new Error("请填写地址");
  }
  const method = String(fields.method || "GET").toUpperCase();
  const headers = headerMap(fields.headers);
  const hasBody = fields.body != null && fields.body !== "" && method !== "GET";
  if (hasBody && !headers["Content-Type"] && !headers["content-type"]) {
    headers["Content-Type"] = "application/json";
  }
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: Object.keys(headers).length > 0 ? headers : undefined,
      body: hasBody ? (typeof fields.body === "string" ? fields.body : JSON.stringify(fields.body)) : undefined,
    });
  } catch {
    throw new Error("请求失败，请检查地址或跨域设置");
  }
  if (!response.ok) {
    throw new Error(`请求失败：${response.status}`);
  }
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function confirmBox(title: string, content?: string) {
  return new Promise<void>((resolve, reject) => {
    Modal.confirm({
      title: title || "确认",
      content,
      okText: "确认",
      cancelText: "取消",
      onOk: () => resolve(),
      onCancel: () => reject(new FlowStopped()),
    });
  });
}

type ActionOutcome = {
  value: unknown;
  targets?: SourceHandle[];
  branch: string;
  error?: string;
};

async function runAction(
  action: string,
  fields: Record<string, unknown>,
  currentSourceId: string,
  registry: FlowRegistry,
  writeState: (path: string, value: unknown) => void,
  skipEffects: boolean,
  dialogs?: { open: (id: string) => void; close: (id: string) => void },
  forms?: FlowForms,
  tables?: FlowTables,
  row?: unknown,
): Promise<ActionOutcome> {
  if (action === "reload") {
    const query = asQuery(fields.query);
    if (skipEffects) {
      return {
        value: { preview: true, source: String(fields.source ?? "").trim() || currentSourceId, query: query ?? {} },
        branch: "成功",
      };
    }
    const targets = resolveTargets(String(fields.source ?? "").trim(), currentSourceId, registry);
    const results: SourceSnapshot[] = [];
    for (const target of targets) {
      results.push(await target.reload(query));
    }
    const value = results.length === 1 ? results[0] : results;
    return { value, targets, branch: isEmptyResult(value) ? "无数据" : "成功" };
  }
  if (action === "request") {
    const method = String(fields.method || "GET").toUpperCase();
    const headers = headerMap(fields.headers);
    if (skipEffects) {
      return {
        value: {
          preview: true,
          url: String(fields.url ?? "").trim(),
          method,
          headers,
          body: fields.body ?? null,
          source: String(fields.source ?? "").trim(),
        },
        branch: "成功",
      };
    }
    const value = await callRequest(fields);
    const sourceId = String(fields.source ?? "").trim();
    const target = sourceId ? registry.get(sourceId) : undefined;
    if (sourceId && !target) {
      throw new Error("找不到数据源");
    }
    return { value, targets: target ? [target] : undefined, branch: isEmptyResult(value) ? "无数据" : "成功" };
  }
  if (action === "setState") {
    const path = String(fields.path ?? "");
    const value = typeof fields.value === "string" ? parseLiteral(fields.value) : fields.value;
    if (!skipEffects) {
      writeState(path, value);
    }
    return { value: skipEffects ? { preview: true, path, value } : value, branch: "成功" };
  }
  if (action === "confirm") {
    const title = String(fields.title ?? "");
    const content = fields.content == null || fields.content === "" ? undefined : String(fields.content);
    if (!skipEffects) {
      await confirmBox(title, content);
    }
    return { value: skipEffects ? { preview: true, title, content } : true, branch: "成功" };
  }
  if (action === "open") {
    const url = String(fields.url ?? "").trim();
    if (!url) {
      throw new Error("请填写地址");
    }
    if (!skipEffects) {
      window.open(url, "_blank", "noopener");
    }
    return { value: { url, preview: skipEffects || undefined }, branch: "成功" };
  }
  if (action === "openDialog" || action === "closeDialog") {
    const id = String(fields.dialog ?? "").trim();
    if (!id) {
      throw new Error("请选择弹窗");
    }
    if (!skipEffects) {
      if (!dialogs) {
        throw new Error("当前页面不能开关弹窗");
      }
      if (action === "openDialog") {
        dialogs.open(id);
      } else {
        dialogs.close(id);
      }
    }
    return { value: { dialog: id, preview: skipEffects || undefined }, branch: "成功" };
  }
  if (action === "fillForm" || action === "validateForm") {
    const id = String(fields.form ?? "").trim();
    if (!id) {
      throw new Error("请选择表单");
    }
    if (action === "fillForm") {
      const raw = typeof fields.data === "string" ? parseLiteral(fields.data) : fields.data;
      if (raw != null && (typeof raw !== "object" || Array.isArray(raw))) {
        throw new Error("表单数据要是对象");
      }
      const data = (raw ?? undefined) as Record<string, unknown> | undefined;
      if (!skipEffects) {
        if (!forms) {
          throw new Error("当前页面不能填充表单");
        }
        forms.fill(id, data);
      }
      return { value: skipEffects ? { preview: true, form: id, data: data ?? {} } : (data ?? {}), branch: "成功" };
    }
    if (skipEffects) {
      return { value: { preview: true, form: id }, branch: "成功" };
    }
    if (!forms) {
      throw new Error("当前页面不能校验表单");
    }
    return { value: await forms.validate(id), branch: "成功" };
  }
  if (
    action === "validateTable" ||
    action === "writeRow" ||
    action === "addRow" ||
    action === "deleteRow" ||
    action === "exportTable" ||
    action === "importTable" ||
    action === "saveTable"
  ) {
    const id = String(fields.table ?? "").trim();
    if (!id) {
      throw new Error("请选择表格");
    }
    if (action === "validateTable") {
      if (skipEffects) {
        return { value: { preview: true, table: id }, branch: "成功" };
      }
      if (!tables) {
        throw new Error("当前页面不能校验表格");
      }
      return { value: tables.validate(id), branch: "成功" };
    }
    if (action === "addRow") {
      const raw = typeof fields.data === "string" ? parseLiteral(fields.data) : fields.data;
      if (raw != null && raw !== "" && (typeof raw !== "object" || Array.isArray(raw))) {
        throw new Error("新增行的数据要是对象");
      }
      const patch = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
      if (skipEffects) {
        return { value: { preview: true, table: id, data: patch }, branch: "成功" };
      }
      if (!tables) {
        throw new Error("当前页面不能新增行");
      }
      return { value: tables.addRow(id, patch), branch: "成功" };
    }
    if (action === "deleteRow") {
      if (skipEffects) {
        return { value: { preview: true, table: id }, branch: "成功" };
      }
      if (!tables) {
        throw new Error("当前页面不能删除行");
      }
      return { value: await tables.removeRows(id), branch: "成功" };
    }
    if (action === "exportTable") {
      if (skipEffects) {
        return { value: { preview: true, table: id }, branch: "成功" };
      }
      if (!tables) {
        throw new Error("当前页面不能导出");
      }
      return { value: await tables.exportRows(id), branch: "成功" };
    }
    if (action === "importTable") {
      if (skipEffects) {
        return { value: { preview: true, table: id }, branch: "成功" };
      }
      if (!tables) {
        throw new Error("当前页面不能导入");
      }
      return { value: await tables.importRows(id), branch: "成功" };
    }
    if (action === "saveTable") {
      if (skipEffects) {
        return { value: { preview: true, table: id }, branch: "成功" };
      }
      if (!tables) {
        throw new Error("当前页面不能保存");
      }
      return { value: await tables.saveRows(id), branch: "成功" };
    }
    const raw = typeof fields.data === "string" ? parseLiteral(fields.data) : fields.data;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error("写入当前行的数据要是对象");
    }
    const patch = raw as Record<string, unknown>;
    const key = fields.key == null ? "" : String(fields.key).trim();
    const current = row && typeof row === "object" && !Array.isArray(row) ? (row as Record<string, unknown>) : undefined;
    if (skipEffects) {
      return { value: { preview: true, table: id, data: patch, key: key || undefined }, branch: "成功" };
    }
    if (!tables) {
      throw new Error("当前页面不能写入表格");
    }
    return { value: tables.writeRow(id, { key: key || undefined, row: current }, patch), branch: "成功" };
  }
  if (action === "subflow") {
    return { value: undefined, branch: "成功" };
  }
  throw new Error(`动作 ${action} 不在目录里`);
}

function matches(when: Condition | undefined, inputs: Record<string, unknown>, row: unknown) {
  const base = "value" in inputs ? inputs.value : inputs[Object.keys(inputs)[0]];
  const path = when?.path.trim() ?? "";
  let current = path ? readPath(base, path) : base;
  if (current === undefined && path) {
    current = readPath({ ...inputs, row, value: base }, path);
  }
  const op = when?.op ?? "present";
  if (op === "present") {
    return current != null && current !== "";
  }
  if (op === "blank") {
    return current == null || current === "";
  }
  const expected = when?.value ?? "";
  if (op === "eq") {
    return String(current ?? "") === expected;
  }
  return String(current ?? "") !== expected;
}

function fieldMap(node: FlowNode, inputs: Record<string, unknown>) {
  const definition = actionByName(node.action ?? "");
  const fields: Record<string, unknown> = {};
  for (const field of definition?.fields ?? []) {
    const labeled = inputs[field.label];
    fields[field.name] =
      labeled !== undefined ? labeled : field.name === "path" ? (inputs["路径"] ?? inputs["名称"]) : labeled;
  }
  return fields;
}

export function flowIsRunnable(flow: EventFlow) {
  return (flow.nodes ?? []).some((node) => node.kind === "action" || node.kind === "condition");
}

export async function executeFlow({
  flow,
  payload,
  row,
  currentSourceId,
  registry,
  getState,
  writeState,
  preview = false,
  assume,
  assumption,
  getFlow,
  dialogs,
  forms,
  tables,
  stack = [],
}: {
  flow: EventFlow;
  payload: unknown;
  row?: unknown;
  currentSourceId: string;
  registry: FlowRegistry;
  getState: () => Record<string, unknown>;
  writeState: (path: string, value: unknown) => void;
  preview?: boolean;
  assume?: FlowAssume;
  assumption?: { used: boolean };
  getFlow?: (id: string) => EventFlow | undefined;
  dialogs?: { open: (id: string) => void; close: (id: string) => void };
  forms?: FlowForms;
  tables?: FlowTables;
  stack?: string[];
}): Promise<FlowTraceStep[]> {
  const nodes = flow.nodes ?? [];
  const edges = flow.edges ?? [];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const trigger = nodes.find((node) => node.kind === "trigger");
  if (!trigger) {
    return [];
  }
  const trace: FlowTraceStep[] = [];
  const done = new Map<string, Record<string, unknown>>();
  const activeHandle = new Map<string, string | undefined>();
  const failureMessage = new Map<string, string>();
  const visiting = new Set<string>();
  const page = () => pageView(registry, currentSourceId, getState);
  const label = triggerLabels[flow.trigger];
  const flowStack = stack.includes(flow.id) ? stack : [...stack, flow.id];
  const branchAssumption = assumption ?? (preview && assume ? { used: false } : undefined);

  const outputsOf = async (id: string): Promise<Record<string, unknown>> => {
    const ready = done.get(id);
    if (ready) {
      return ready;
    }
    if (visiting.has(id)) {
      throw new Error("事件流有环");
    }
    const node = byId.get(id);
    if (!node) {
      throw new Error("连线指向了不存在的节点");
    }
    visiting.add(id);
    const raw: Record<string, unknown> = {};
    if (node.kind === "trigger") {
      const named = node.outputs.some((port) => port.name === label);
      const fallback = node.outputs.find((port) => port.name !== "row");
      for (const port of node.outputs) {
        if (port.name === "row") {
          raw[port.name] = row;
        } else if (port.name === label || (!named && port === fallback)) {
          raw[port.name] = payload;
        }
      }
    } else {
      for (const port of node.inputs) {
        const edge = edges.find((item) => item.target === node.id && item.targetHandle === port.id);
        if (edge) {
          const sourceOutputs = await outputsOf(edge.source);
          raw[port.name] = edge.sourceHandle ? sourceOutputs[edge.sourceHandle] : Object.values(sourceOutputs)[0];
        } else {
          raw[port.name] = parseLiteral(port.value);
        }
      }
    }
    const inputs: Record<string, unknown> = {};
    for (const port of node.inputs) {
      const value = raw[port.name];
      inputs[port.name] = port.fn?.trim() ? applyPortFn(port.fn, value, raw, page()) : value;
    }
    const fields = node.kind === "action" ? fieldMap(node, inputs) : {};
    const skipEffects = preview || Boolean(node.dry);
    let outcome: ActionOutcome = { value: undefined, branch: "成功" };
    if (node.kind === "condition") {
      const passed = matches(node.when, inputs, row);
      outcome = { value: inputs.value, branch: passed ? "成立" : "不成立" };
      activeHandle.set(node.id, node.outputs.find((port) => port.name === outcome.branch)?.id);
    } else if (node.kind === "action" && node.action === "subflow") {
      try {
        const eventId = String(fields.event ?? "").trim();
        const child = getFlow?.(eventId);
        if (!child) {
          throw new Error("找不到子流程");
        }
        if (flowStack.includes(child.id)) {
          throw new Error("子流程不能调用自己");
        }
        const childPayload = fields.payload == null || fields.payload === "" ? payload : fields.payload;
        const childSteps = await executeFlow({
          flow: child,
          payload: childPayload,
          row,
          currentSourceId,
          registry,
          getState,
          writeState,
        preview: skipEffects,
        assume: branchAssumption?.used ? undefined : assume,
        assumption: branchAssumption,
          getFlow,
          dialogs,
          forms,
          tables,
          stack: flowStack,
        });
        trace.push(...childSteps.map((step) => ({ ...step, label: `${child.name} / ${step.label}` })));
        outcome = { value: childPayload, branch: "成功" };
      } catch (error) {
        if (error instanceof FlowStopped) {
          throw error;
        }
        const message = error instanceof Error ? error.message : "子流程失败";
        if (!branchPort(node, "失败")) {
          throw error;
        }
        outcome = { value: { message }, branch: "失败", error: message };
      }
      const chosen = branchPort(node, outcome.branch);
      activeHandle.set(node.id, chosen?.id);
      if (outcome.error) {
        failureMessage.set(node.id, outcome.error);
      }
    } else if (node.kind === "action") {
      try {
        outcome = await runAction(node.action ?? "", fields, currentSourceId, registry, writeState, skipEffects, dialogs, forms, tables, row);
        if (branchAssumption && assume && !branchAssumption.used && (node.action === "reload" || node.action === "request")) {
          branchAssumption.used = true;
          outcome = {
            ...outcome,
            branch: assume,
            value: assume === "失败" ? { message: "调试假设失败" } : assume === "无数据" ? { records: [], preview: true } : outcome.value,
            error: assume === "失败" ? "调试假设失败" : undefined,
          };
        }
      } catch (error) {
        if (error instanceof FlowStopped) {
          throw error;
        }
        const message = error instanceof Error ? error.message : "执行失败";
        if (!branchPort(node, "失败")) {
          throw error;
        }
        outcome = { value: { message }, branch: "失败", error: message };
      }
      if (outcome.branch === "无数据" && !branchPort(node, "无数据")) {
        outcome = { ...outcome, branch: "成功" };
      }
      const chosen = branchPort(node, outcome.branch);
      if (!chosen && outcome.branch === "失败") {
        throw new Error(outcome.error ?? "执行失败");
      }
      activeHandle.set(node.id, chosen?.id);
      if (outcome.error) {
        failureMessage.set(node.id, outcome.error);
      }
    }
    const outputs: Record<string, unknown> = {};
    const namedOutputs: Record<string, unknown> = {};
    let emitted = outcome.value;
    const activeId = activeHandle.get(node.id);
    for (const port of node.outputs) {
      const active = node.kind === "trigger" || port.id === activeId || (node.kind === "action" && node.outputs.length === 1);
      let value: unknown = active ? (node.kind === "trigger" ? raw[port.name] : outcome.value) : undefined;
      if (active && port.fn?.trim()) {
        value = applyPortFn(port.fn, value, inputs, page());
      }
      outputs[port.id] = value;
      if (value !== undefined) {
        namedOutputs[port.name || port.id] = value;
      }
      if (active && node.kind === "action") {
        emitted = value;
      }
    }
    if (!skipEffects && node.action === "reload" && outcome.targets && emitted !== outcome.value) {
      writeEmitted(outcome.targets, emitted);
    }
    if (!skipEffects && node.action === "request" && outcome.targets?.[0] && (outcome.branch === "成功" || outcome.branch === "无数据")) {
      const records = recordsOf(emitted);
      if (records) {
        outcome.targets[0].write({ records, total: records.length });
      } else if (emitted && typeof emitted === "object") {
        const payload = emitted as { data?: unknown };
        outcome.targets[0].write({ data: payload.data !== undefined ? payload.data : emitted });
      }
    }
    trace.push({
      nodeId: node.id,
      label: stepLabel(node),
      status: node.kind === "trigger" ? "完成" : outcome.branch,
      inputs,
      outputs: namedOutputs,
      error: outcome.error,
    });
    done.set(node.id, outputs);
    visiting.delete(id);
    return outputs;
  };

  const visit = async (id: string) => {
    try {
      await outputsOf(id);
    } catch (error) {
      visiting.delete(id);
      const node = byId.get(id);
      const message = error instanceof FlowStopped ? "已取消" : error instanceof Error ? error.message : "执行失败";
      if (node && !trace.some((step) => step.nodeId === id)) {
        trace.push({
          nodeId: id,
          label: stepLabel(node),
          status: error instanceof FlowStopped ? "取消" : "失败",
          inputs: {},
          outputs: {},
          error: message,
        });
      }
      if (error instanceof FlowStopped || preview) {
        return;
      }
      throw error;
    }
    const node = byId.get(id);
    if (!node) {
      return;
    }
    const active = activeHandle.get(id);
    const outgoing = edges.filter((item) => item.source === id && (!active || !item.sourceHandle || item.sourceHandle === active));
      if (failureMessage.has(id) && outgoing.length === 0 && !preview && node.action !== "validateForm" && node.action !== "validateTable") {
      registry.get(currentSourceId)?.setError(failureMessage.get(id) ?? "执行失败");
    }
    for (const edge of outgoing) {
      await visit(edge.target);
    }
  };

  await visit(trigger.id);
  return trace;
}
