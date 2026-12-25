import {
  actionByName,
  actionCatalog,
  conditionOpLabels,
  conditionOps,
  eventTriggers,
  portKindLabels,
  portKinds,
  triggerLabels,
  type Condition,
  type EventFlow,
  type EventTrigger,
  type FlowEdge,
  type FlowNode,
  type FlowPort,
} from "@ai-admin/page-schema";
import {
  addEdge,
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  useUpdateNodeInternals,
  type Connection,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "@xyflow/react/dist/style.css";
import { Button, executeFlow, type FlowAssume, type FlowTraceStep } from "@ai-admin/component-kit";
import { DialogButton } from "../../ui/dialog";
import { hasTextSelection, isEditingText, isModKey } from "../history";
import { ApiSelect } from "../forms/ApiSelect";
import { actionNode, conditionNode, createPort, nodeLabel, withTrigger } from "./event-flow";

const fieldClass =
  "h-7 w-full min-w-0 rounded border border-[#d9d9d9] bg-white px-2 text-xs outline-none focus:border-[#1677ff]";

export type FlowTarget = { id: string; label: string; kind: "dialog" | "form" | "table" };

type EventNodeData = {
  kind: FlowNode["kind"];
  action?: string;
  inputs: FlowPort[];
  outputs: FlowPort[];
  when?: Condition;
  dry?: boolean;
};

type EventNode = Node<EventNodeData, "event">;

function toReactNode(node: FlowNode): EventNode {
  return {
    id: node.id,
    type: "event",
    position: node.position,
    ariaLabel: `节点 ${nodeLabel(node)}`,
    data: {
      kind: node.kind,
      action: node.action,
      inputs: node.inputs,
      outputs: node.outputs,
      when: node.when,
      dry: node.dry,
    },
  };
}

function openSpot(current: EventNode[], origin: { x: number; y: number }) {
  let spot = { ...origin };
  const blocked = (candidate: { x: number; y: number }) =>
    current.some((node) => Math.abs(node.position.x - candidate.x) < 200 && Math.abs(node.position.y - candidate.y) < 90);
  for (let step = 0; step < 8 && blocked(spot); step += 1) {
    spot = { x: spot.x, y: spot.y + 130 };
  }
  return spot;
}

function EventNodeView({ id, data, selected }: NodeProps<EventNode>) {
  const updateNodeInternals = useUpdateNodeInternals();
  useEffect(() => {
    updateNodeInternals(id);
  }, [id, data.inputs, data.outputs, updateNodeInternals]);
  const rows = Math.max(data.inputs.length, data.outputs.length, 1);
  return (
    <div
      role="button"
      aria-label={`节点 ${nodeLabel(data)}`}
      className={`relative w-[148px] rounded-md border bg-white shadow-sm ${data.dry ? "border-dashed" : ""} ${selected ? "border-[#1677ff]" : "border-[#d9d9d9]"}`}
    >
      <div className="border-b border-[#f0f0f0] px-2 py-1 text-[11px] font-medium leading-4 text-[#262626]">{nodeLabel(data)}</div>
      <div className="relative" style={{ height: rows * 18 + 4 }}>
        {data.inputs.map((port, index) => (
          <div key={port.id} className="absolute left-2 truncate text-[10px] leading-[18px] text-[#595959]" style={{ top: 2 + index * 18, maxWidth: 64 }}>
            {port.name || "入参"}
          </div>
        ))}
        {data.outputs.map((port, index) => (
          <div
            key={port.id}
            className="absolute right-2 truncate text-right text-[10px] leading-[18px] text-[#595959]"
            style={{ top: 2 + index * 18, maxWidth: 64 }}
          >
            {port.name || "出参"}
          </div>
        ))}
      </div>
      {data.inputs.map((port, index) => (
        <Handle
          key={port.id}
          type="target"
          position={Position.Left}
          id={port.id}
          className="!h-2 !w-2 !border !border-white !bg-[#1677ff]"
          aria-label={`入参 ${port.name || index + 1}`}
          style={{ top: 36 + index * 18 }}
        />
      ))}
      {data.outputs.map((port, index) => (
        <Handle
          key={port.id}
          type="source"
          position={Position.Right}
          id={port.id}
          className="!h-2 !w-2 !border !border-white !bg-[#52c41a]"
          aria-label={`出参 ${port.name || index + 1}`}
          style={{ top: 36 + index * 18 }}
        />
      ))}
    </div>
  );
}

const nodeTypes = { event: EventNodeView };

function readPayload(event: React.DragEvent) {
  const raw = event.dataTransfer.getData("application/reactflow");
  if (!raw) {
    return null;
  }
  return JSON.parse(raw) as { kind: "action" | "condition"; action?: string };
}

export function EventFlowEditor({
  flow,
  triggerLocked,
  sources,
  dialogs,
  events,
  onConfirm,
  onClose,
}: {
  flow: EventFlow;
  triggerLocked: boolean;
  sources: { id: string; label: string }[];
  dialogs: FlowTarget[];
  events: EventFlow[];
  onConfirm: (flow: EventFlow) => void;
  onClose: () => void;
}) {
  return createPortal(
    <ReactFlowProvider>
      <FlowCanvas flow={flow} triggerLocked={triggerLocked} sources={sources} dialogs={dialogs} events={events} onConfirm={onConfirm} onClose={onClose} />
    </ReactFlowProvider>,
    document.body,
  );
}

function FlowCanvas({
  flow,
  triggerLocked,
  sources,
  dialogs,
  events,
  onConfirm,
  onClose,
}: {
  flow: EventFlow;
  triggerLocked: boolean;
  sources: { id: string; label: string }[];
  dialogs: FlowTarget[];
  events: EventFlow[];
  onConfirm: (flow: EventFlow) => void;
  onClose: () => void;
}) {
  const seeded = useMemo(() => withTrigger(flow), [flow]);
  const [name, setName] = useState(seeded.name);
  const [trigger, setTrigger] = useState<EventTrigger>(seeded.trigger);
  const [nodes, setNodes, onNodesChange] = useNodesState<EventNode>(seeded.nodes.map(toReactNode));
  const [edges, setEdges, onEdgesChange] = useEdgesState(
    seeded.edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.sourceHandle,
      targetHandle: edge.targetHandle,
    })),
  );
  const [selectedId, setSelectedId] = useState<string | null>("trigger");
  const [message, setMessage] = useState("");
  const [debugOpen, setDebugOpen] = useState(false);
  const [sample, setSample] = useState("{}");
  const [assume, setAssume] = useState<FlowAssume>("成功");
  const [trace, setTrace] = useState<FlowTraceStep[]>([]);
  const [debugError, setDebugError] = useState("");
  const dragged = useRef({ moved: false });
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const edgesRef = useRef(edges);
  edgesRef.current = edges;
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const clipNode = useRef<FlowNode | null>(null);
  const past = useRef<{ nodes: EventNode[]; edges: typeof edges; selectedId: string | null }[]>([]);
  const future = useRef<{ nodes: EventNode[]; edges: typeof edges; selectedId: string | null }[]>([]);
  const coalesceUntil = useRef(0);
  const { screenToFlowPosition } = useReactFlow();

  const record = (coalesce = false) => {
    const now = Date.now();
    if (!(coalesce && now < coalesceUntil.current)) {
      past.current.push({
        nodes: nodesRef.current,
        edges: edgesRef.current,
        selectedId: selectedRef.current,
      });
      future.current = [];
    }
    coalesceUntil.current = coalesce ? now + 700 : 0;
  };

  const applySnap = (snap: { nodes: EventNode[]; edges: typeof edges; selectedId: string | null }) => {
    setNodes(snap.nodes);
    setEdges(snap.edges);
    setSelectedId(snap.selectedId);
    coalesceUntil.current = 0;
  };

  const undoFlow = () => {
    const previous = past.current.pop();
    if (!previous) {
      return;
    }
    future.current.push({
      nodes: nodesRef.current,
      edges: edgesRef.current,
      selectedId: selectedRef.current,
    });
    applySnap(previous);
  };

  const redoFlow = () => {
    const next = future.current.pop();
    if (!next) {
      return;
    }
    past.current.push({
      nodes: nodesRef.current,
      edges: edgesRef.current,
      selectedId: selectedRef.current,
    });
    applySnap(next);
  };

  const flowNodeOf = (node: EventNode): FlowNode => ({
    id: node.id,
    kind: node.data.kind,
    action: node.data.action,
    position: node.position,
    inputs: node.data.inputs,
    outputs: node.data.outputs,
    when: node.data.when,
    dry: node.data.dry || undefined,
  });

  const copyNode = () => {
    const current = nodesRef.current.find((node) => node.id === selectedRef.current);
    if (!current || current.data.kind === "trigger") {
      return false;
    }
    clipNode.current = flowNodeOf(current);
    return true;
  };

  const pasteNode = () => {
    const source = clipNode.current;
    if (!source) {
      return;
    }
    record();
    const created: FlowNode = {
      ...source,
      id: crypto.randomUUID(),
      position: { x: source.position.x + 40, y: source.position.y + 40 },
      inputs: source.inputs.map((port) => ({ ...port, id: crypto.randomUUID() })),
      outputs: source.outputs.map((port) => ({ ...port, id: crypto.randomUUID() })),
    };
    setNodes((current) => [...current, toReactNode(created)]);
    setSelectedId(created.id);
  };

  const onConnect = useCallback((connection: Connection) => {
    if (!connection.source || !connection.target || connection.source === connection.target) {
      return;
    }
    record();
    setEdges((current) => addEdge({ ...connection, id: crypto.randomUUID() }, current));
  }, []);

  const placeNode = useCallback((payload: { kind: "action" | "condition"; action?: string }, position: { x: number; y: number }) => {
    const created =
      payload.kind === "condition" ? conditionNode(position) : payload.action ? actionNode(payload.action, position) : null;
    if (!created) {
      return;
    }
    record();
    setNodes((current) => [...current, toReactNode(created)]);
    setSelectedId(created.id);
    setMessage("");
  }, []);

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault();
    const payload = readPayload(event);
    if (!payload) {
      return;
    }
    placeNode(payload, screenToFlowPosition({ x: event.clientX, y: event.clientY }));
  };

  const addFromPalette = (payload: { kind: "action" | "condition"; action?: string }) => {
    if (dragged.current.moved) {
      dragged.current.moved = false;
      return;
    }
    const host = document.querySelector(".react-flow");
    const bounds = host?.getBoundingClientRect();
    placeNode(
      payload,
      openSpot(
        nodesRef.current,
        screenToFlowPosition({ x: (bounds?.left ?? 0) + 36, y: (bounds?.top ?? 0) + 36 }),
      ),
    );
  };

  const selected = nodes.find((node) => node.id === selectedId) ?? null;

  const patchSelected = (patch: Partial<EventNodeData>) => {
    if (!selected) {
      return;
    }
    record(true);
    setNodes((current) =>
      current.map((node) => (node.id === selected.id ? { ...node, data: { ...node.data, ...patch } } : node)),
    );
  };

  const updatePort = (direction: "inputs" | "outputs", portId: string, patch: Partial<FlowPort>) => {
    if (!selected) {
      return;
    }
    patchSelected({
      [direction]: selected.data[direction].map((port) => (port.id === portId ? { ...port, ...patch } : port)),
    });
  };

  const removePort = (direction: "inputs" | "outputs", portId: string) => {
    if (!selected) {
      return;
    }
    record();
    setNodes((current) =>
      current.map((node) =>
        node.id === selected.id
          ? { ...node, data: { ...node.data, [direction]: node.data[direction].filter((port) => port.id !== portId) } }
          : node,
      ),
    );
    setEdges((current) =>
      current.filter((edge) => (direction === "outputs" ? edge.sourceHandle !== portId : edge.targetHandle !== portId)),
    );
  };

  const removeSelected = () => {
    if (!selected || selected.data.kind === "trigger") {
      return;
    }
    record();
    setNodes((current) => current.filter((node) => node.id !== selected.id));
    setEdges((current) => current.filter((edge) => edge.source !== selected.id && edge.target !== selected.id));
    setSelectedId(null);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isEditingText(event) || hasTextSelection()) {
        return;
      }
      if (!isModKey(event)) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "z" && event.shiftKey) {
        event.preventDefault();
        redoFlow();
        return;
      }
      if (key === "z") {
        event.preventDefault();
        undoFlow();
        return;
      }
      if (key === "y") {
        event.preventDefault();
        redoFlow();
        return;
      }
      if (key === "c") {
        event.preventDefault();
        copyNode();
        return;
      }
      if (key === "v") {
        event.preventDefault();
        pasteNode();
        return;
      }
      if (key === "x") {
        event.preventDefault();
        if (copyNode()) {
          removeSelected();
        }
        return;
      }
      if (key === "d") {
        event.preventDefault();
        if (copyNode()) {
          pasteNode();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const currentFlow = (): EventFlow => {
    const nextNodes: FlowNode[] = nodes.map((node) => ({
      id: node.id,
      kind: node.data.kind,
      action: node.data.action,
      position: node.position,
      inputs: node.data.inputs,
      outputs: node.data.outputs,
      when: node.data.when,
      dry: node.data.dry || undefined,
    }));
    const nextEdges: FlowEdge[] = edges.flatMap((edge) =>
      edge.source && edge.target
        ? [
            {
              id: edge.id,
              source: edge.source,
              target: edge.target,
              sourceHandle: edge.sourceHandle ?? undefined,
              targetHandle: edge.targetHandle ?? undefined,
            },
          ]
        : [],
    );
    return { ...flow, name: name.trim() || flow.name, trigger, nodes: nextNodes, edges: nextEdges };
  };

  const confirm = () => {
    if (!name.trim()) {
      setMessage("先写事件名称");
      return;
    }
    onConfirm(currentFlow());
  };

  const runDebug = async () => {
    let payload: unknown = {};
    const text = sample.trim();
    if (text) {
      try {
        payload = JSON.parse(text) as unknown;
      } catch {
        setDebugError("本次数据不是 JSON");
        setTrace([]);
        return;
      }
    }
    setDebugError("");
    const library = new Map(events.map((item) => [item.id, item]));
    try {
      const steps = await executeFlow({
        flow: currentFlow(),
        payload,
        currentSourceId: "page",
        registry: { list: () => [], get: () => undefined },
        getState: () => ({}),
        writeState: () => undefined,
        preview: true,
        assume,
        getFlow: (id) => library.get(id),
      });
      setTrace(steps);
    } catch (error) {
      setDebugError(error instanceof Error ? error.message : "调试失败");
      setTrace([]);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex bg-black/45 p-4" data-studio-flow="">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col rounded-md bg-white shadow-[0_8px_28px_rgba(0,0,0,0.18)]">
        <div className="flex h-12 shrink-0 items-center gap-3 border-b border-[#f0f0f0] px-4">
          <span className="text-sm font-medium">事件流</span>
          <input className={`${fieldClass} max-w-56`} aria-label="事件名称" value={name} onChange={(event) => setName(event.target.value)} />
          {triggerLocked ? (
            <span className="text-xs text-[#8c8c8c]">触发：{triggerLabels[trigger]}</span>
          ) : (
            <select
              className={`${fieldClass} max-w-32`}
              aria-label="触发"
              value={trigger}
              onChange={(event) => setTrigger(event.target.value as EventTrigger)}
            >
              {eventTriggers.map((item) => (
                <option key={item} value={item}>
                  {triggerLabels[item]}
                </option>
              ))}
            </select>
          )}
          <button type="button" className="ml-auto text-lg leading-none text-[#8c8c8c]" aria-label="关闭" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="flex min-h-0 flex-1">
          <aside className="w-44 shrink-0 overflow-auto border-r border-[#f0f0f0] p-3">
            <div className="mb-2 text-[11px] leading-4 text-[#8c8c8c]">拖到画布任意位置。从圆点拉出连线。</div>
            <PaletteItem
              label="条件"
              description="判断后从不同出参继续"
              payload={{ kind: "condition" }}
              dragged={dragged}
              onAdd={addFromPalette}
            />
            {actionCatalog.map((item) => (
              <PaletteItem
                key={item.name}
                label={item.label}
                description={item.description}
                payload={{ kind: "action", action: item.name }}
                dragged={dragged}
                onAdd={addFromPalette}
              />
            ))}
          </aside>
          <div className="h-full min-w-0 flex-1" onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onBeforeDelete={async ({ nodes: doomed, edges: doomedEdges }) => {
                record();
                return {
                  nodes: doomed.filter((node) => node.data.kind !== "trigger"),
                  edges: doomedEdges,
                };
              }}
              onConnect={onConnect}
              onNodeDragStart={() => record()}
              onNodeClick={(_, node) => setSelectedId(node.id)}
              onPaneClick={() => setSelectedId(null)}
              isValidConnection={(connection) => connection.source !== connection.target}
              nodesDraggable
              nodesConnectable
              elementsSelectable
              fitView
              fitViewOptions={{ padding: 0.3, maxZoom: 0.75 }}
              minZoom={0.2}
              maxZoom={1.5}
              deleteKeyCode={["Backspace", "Delete"]}
              proOptions={{ hideAttribution: true }}
              style={{ width: "100%", height: "100%" }}
            >
              <Background gap={16} color="#f5f5f5" />
              <Controls showInteractive={false} />
            </ReactFlow>
          </div>
          <aside className="w-72 shrink-0 overflow-auto border-l border-[#f0f0f0] p-3">
            {selected ? (
              <NodeInspector
                node={selected}
                sources={sources}
                dialogs={dialogs}
                events={events}
                onPatch={patchSelected}
                onUpdatePort={updatePort}
                onRemovePort={removePort}
                onAddPort={(direction) =>
                  patchSelected({ [direction]: [...selected.data[direction], createPort(direction === "inputs" ? "入参" : "出参")] })
                }
                onRemove={removeSelected}
              />
            ) : (
              <p className="text-xs leading-5 text-[#8c8c8c]">选中一个节点后，可以添加入参和出参，再把出参拖到下一个节点的入参上。</p>
            )}
          </aside>
        </div>
        {message ? <p className="border-t border-[#f0f0f0] px-4 py-2 text-xs text-[#cf1322]">{message}</p> : null}
        {debugOpen ? (
          <div className="max-h-48 shrink-0 overflow-auto border-t border-[#f0f0f0] px-4 py-3">
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex min-w-64 flex-1 flex-col gap-1 text-xs text-[#595959]">
                本次数据
                <textarea
                  className={`${fieldClass} h-14 py-1 font-mono`}
                  aria-label="本次数据"
                  value={sample}
                  onChange={(event) => setSample(event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-[#595959]">
                假设
                <select className={fieldClass} aria-label="假设" value={assume} onChange={(event) => setAssume(event.target.value as FlowAssume)}>
                  <option value="成功">成功</option>
                  <option value="无数据">无数据</option>
                  <option value="失败">失败</option>
                </select>
              </label>
              <Button size="small" variant="default" props={{ title: "运行", description: "", action: "debug" }} onAction={() => runDebug()} />
            </div>
            {debugError ? <p className="mt-2 text-xs text-[#cf1322]">{debugError}</p> : null}
            {trace.length > 0 ? (
              <ol className="mt-2 flex flex-col gap-1">
                {trace.map((step, index) => (
                  <li key={`${step.nodeId}-${index}`} className="text-[11px] leading-4 text-[#595959]">
                    <span className="text-[#262626]">{step.label}</span> {step.status}
                    {step.error ? `：${step.error}` : ""}
                    <span className="block truncate text-[#8c8c8c]">{traceText(step)}</span>
                  </li>
                ))}
              </ol>
            ) : null}
          </div>
        ) : null}
        <div className="flex shrink-0 justify-end gap-2 border-t border-[#f0f0f0] px-4 py-3">
          <button type="button" className="mr-auto text-xs text-[#1677ff]" onClick={() => setDebugOpen((open) => !open)}>
            {debugOpen ? "收起调试" : "调试"}
          </button>
          <DialogButton onClick={onClose}>取消</DialogButton>
          <DialogButton primary onClick={confirm}>
            确认
          </DialogButton>
        </div>
      </div>
    </div>
  );
}

function traceText(step: FlowTraceStep) {
  const output = Object.entries(step.outputs)
    .map(([key, value]) => `${key}: ${jsonText(value)}`)
    .join("  ");
  return output || jsonText(step.inputs);
}

function jsonText(value: unknown) {
  try {
    const text = JSON.stringify(value);
    return text.length > 160 ? `${text.slice(0, 160)}…` : text;
  } catch {
    return String(value);
  }
}

function NodeInspector({
  node,
  sources,
  dialogs,
  events,
  onPatch,
  onUpdatePort,
  onRemovePort,
  onAddPort,
  onRemove,
}: {
  node: EventNode;
  sources: { id: string; label: string }[];
  dialogs: FlowTarget[];
  events: EventFlow[];
  onPatch: (patch: Partial<EventNodeData>) => void;
  onUpdatePort: (direction: "inputs" | "outputs", portId: string, patch: Partial<FlowPort>) => void;
  onRemovePort: (direction: "inputs" | "outputs", portId: string) => void;
  onAddPort: (direction: "inputs" | "outputs") => void;
  onRemove: () => void;
}) {
  const action = node.data.action ? actionByName(node.data.action) : null;
  return (
    <div className="flex flex-col gap-3">
      <div>
        <div className="text-xs font-medium text-[#262626]">{nodeLabel(node.data)}</div>
        {action ? <p className="mt-1 text-[11px] leading-4 text-[#8c8c8c]">{action.description}</p> : null}
        {node.data.kind === "trigger" ? (
          <p className="mt-1 text-[11px] leading-4 text-[#8c8c8c]">
            和触发同名的出参是这次交互带上的数据。搜索栏查询时，它就是搜索条件，键是字段出参。
          </p>
        ) : null}
      </div>
      <p className="text-[11px] leading-4 text-[#8c8c8c]">入参和出参都可以写函数 (value, input, page) =&gt; ...。page.state 是页面状态，按名称读取。page.sources 是页面上每个数据源，页面和区域带 data，表格带 records。</p>
      {node.data.kind === "action" ? (
        <label className="flex items-center gap-2 text-xs text-[#595959]">
          <input type="checkbox" checked={Boolean(node.data.dry)} onChange={(event) => onPatch({ dry: event.target.checked || undefined })} />
          空跑，不发出请求、不写入、不弹确认
        </label>
      ) : null}
      {node.data.kind === "condition" && node.data.when ? (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-xs text-[#595959]">
            路径
            <input
              className={fieldClass}
              placeholder="row.status"
              value={node.data.when.path}
              onChange={(event) => onPatch({ when: { ...node.data.when!, path: event.target.value } })}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-[#595959]">
            判断
            <select
              className={fieldClass}
              value={node.data.when.op}
              onChange={(event) => onPatch({ when: { ...node.data.when!, op: event.target.value as Condition["op"] } })}
            >
              {conditionOps.map((op) => (
                <option key={op} value={op}>
                  {conditionOpLabels[op]}
                </option>
              ))}
            </select>
          </label>
          {node.data.when.op === "eq" || node.data.when.op === "neq" ? (
            <label className="flex flex-col gap-1 text-xs text-[#595959]">
              值
              <input
                className={fieldClass}
                value={node.data.when.value ?? ""}
                onChange={(event) => onPatch({ when: { ...node.data.when!, value: event.target.value } })}
              />
            </label>
          ) : null}
        </div>
      ) : null}
      <PortList
        title="入参"
        ports={node.data.inputs}
        showValue
        sources={sources}
        dialogs={dialogs}
        events={events}
        allowAllSources={node.data.action === "reload"}
        pickApi={node.data.action === "request"}
        onAdd={() => onAddPort("inputs")}
        onChange={(portId, patch) => onUpdatePort("inputs", portId, patch)}
        onPickApi={(api) => {
          const urlPort = node.data.inputs.find((port) => port.name === "地址");
          const methodPort = node.data.inputs.find((port) => port.name === "方法");
          if (urlPort) {
            onUpdatePort("inputs", urlPort.id, { value: api?.url });
          }
          if (methodPort && api) {
            onUpdatePort("inputs", methodPort.id, { value: api.method });
          }
        }}
        onRemove={(portId) => onRemovePort("inputs", portId)}
      />
      <PortList
        title="出参"
        ports={node.data.outputs}
        sources={sources}
        dialogs={dialogs}
        events={events}
        onAdd={() => onAddPort("outputs")}
        onChange={(portId, patch) => onUpdatePort("outputs", portId, patch)}
        onRemove={(portId) => onRemovePort("outputs", portId)}
      />
      {node.data.kind === "trigger" ? null : (
        <button type="button" className="text-left text-xs text-[#cf1322]" onClick={onRemove}>
          删除节点
        </button>
      )}
    </div>
  );
}

function PortList({
  title,
  ports,
  showValue,
  sources,
  dialogs,
  events,
  allowAllSources,
  pickApi,
  onAdd,
  onChange,
  onPickApi,
  onRemove,
}: {
  title: string;
  ports: FlowPort[];
  showValue?: boolean;
  sources: { id: string; label: string }[];
  dialogs: FlowTarget[];
  events: EventFlow[];
  allowAllSources?: boolean;
  pickApi?: boolean;
  onAdd: () => void;
  onChange: (portId: string, patch: Partial<FlowPort>) => void;
  onPickApi?: (api: { url: string; method: string } | null) => void;
  onRemove: (portId: string) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs text-[#262626]">{title}</span>
        <button type="button" className="text-[11px] text-[#1677ff]" onClick={onAdd}>
          添加
        </button>
      </div>
      {ports.length === 0 ? <p className="text-[11px] text-[#8c8c8c]">还没有{title}</p> : null}
      <div className="flex flex-col gap-1.5">
        {ports.map((port) => (
          <div key={port.id} className="rounded border border-[#f0f0f0] p-1.5">
            <div className="flex gap-1">
              <input
                className={fieldClass}
                aria-label={`${title}名称`}
                value={port.name}
                onChange={(event) => onChange(port.id, { name: event.target.value })}
              />
              <select
                className={`${fieldClass} !w-16 shrink-0`}
                aria-label={`${title}类型`}
                value={port.kind}
                onChange={(event) => onChange(port.id, { kind: event.target.value as FlowPort["kind"] })}
              >
                {portKinds.map((kind) => (
                  <option key={kind} value={kind}>
                    {portKindLabels[kind]}
                  </option>
                ))}
              </select>
              <button type="button" className="px-1 text-sm text-[#8c8c8c]" aria-label={`删除${title}`} onClick={() => onRemove(port.id)}>
                ×
              </button>
            </div>
            {showValue && port.name === "数据源" ? (
              <select
                className={`${fieldClass} mt-1`}
                aria-label={`${title}数据源`}
                value={port.value ?? ""}
                onChange={(event) => onChange(port.id, { value: event.target.value || undefined })}
              >
                <option value="">{allowAllSources ? "当前数据源" : "不写回"}</option>
                {allowAllSources ? <option value="*">全部数据源</option> : null}
                {sources.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
                {port.value && port.value !== "*" && !sources.some((item) => item.id === port.value) ? (
                  <option value={port.value}>找不到数据源</option>
                ) : null}
              </select>
            ) : null}
            {showValue && port.name === "弹窗" ? (
              <select
                className={`${fieldClass} mt-1`}
                aria-label={`${title}弹窗`}
                value={port.value ?? ""}
                onChange={(event) => onChange(port.id, { value: event.target.value || undefined })}
              >
                <option value="">选择弹窗</option>
                {dialogs
                  .filter((item) => item.kind === "dialog")
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
              </select>
            ) : null}
            {showValue && port.name === "表单" ? (
              <select
                className={`${fieldClass} mt-1`}
                aria-label={`${title}表单`}
                value={port.value ?? ""}
                onChange={(event) => onChange(port.id, { value: event.target.value || undefined })}
              >
                <option value="">选择表单</option>
                {dialogs
                  .filter((item) => item.kind === "form")
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
              </select>
            ) : null}
            {showValue && port.name === "表格" ? (
              <select
                className={`${fieldClass} mt-1`}
                aria-label={`${title}表格`}
                value={port.value ?? ""}
                onChange={(event) => onChange(port.id, { value: event.target.value || undefined })}
              >
                <option value="">选择表格</option>
                {dialogs
                  .filter((item) => item.kind === "table")
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
              </select>
            ) : null}
            {showValue && port.name === "事件" ? (
              <select
                className={`${fieldClass} mt-1`}
                aria-label={`${title}事件`}
                value={port.value ?? ""}
                onChange={(event) => onChange(port.id, { value: event.target.value || undefined })}
              >
                <option value="">选择事件</option>
                {events.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            ) : null}
            {showValue && pickApi && port.name === "地址" ? (
              <div className="mt-1">
                <ApiSelect value={port.value ?? ""} usage="event" onSelect={(api) => onPickApi?.(api)} />
              </div>
            ) : null}
            {showValue && pickApi && port.name === "地址" && (port.value ?? "").includes(":") ? (
              <input
                className={`${fieldClass} mt-1`}
                aria-label={`${title}地址`}
                placeholder="把 :id 换成实际编号"
                value={port.value ?? ""}
                onChange={(event) => onChange(port.id, { value: event.target.value })}
              />
            ) : null}
            {showValue &&
            port.name !== "数据源" &&
            port.name !== "事件" &&
            port.name !== "弹窗" &&
            port.name !== "表单" &&
            !(pickApi && port.name === "地址") ? (
              <input
                className={`${fieldClass} mt-1`}
                aria-label={`${title}固定值`}
                placeholder="固定值，留空则用连线"
                value={port.value ?? ""}
                onChange={(event) => onChange(port.id, { value: event.target.value })}
              />
            ) : null}
            <textarea
              className={`${fieldClass} mt-1 h-16 py-1 font-mono`}
              aria-label={`${title}函数`}
              placeholder="(value, input, page) => value"
              value={port.fn ?? ""}
              onChange={(event) => onChange(port.id, { fn: event.target.value || undefined })}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function PaletteItem({
  label,
  description,
  payload,
  dragged,
  onAdd,
}: {
  label: string;
  description: string;
  payload: { kind: "action" | "condition"; action?: string };
  dragged: React.RefObject<{ moved: boolean }>;
  onAdd: (payload: { kind: "action" | "condition"; action?: string }) => void;
}) {
  return (
    <button
      type="button"
      draggable
      title={description}
      className="mb-2 block w-full cursor-grab rounded-md border border-[#f0f0f0] bg-white px-2 py-1.5 text-left text-xs text-[#262626] hover:border-[#1677ff]"
      onDragStart={(event) => {
        dragged.current.moved = true;
        event.dataTransfer.setData("application/reactflow", JSON.stringify(payload));
        event.dataTransfer.effectAllowed = "move";
      }}
      onDragEnd={() => {
        window.setTimeout(() => {
          dragged.current.moved = false;
        }, 0);
      }}
      onClick={() => onAdd(payload)}
    >
      {label}
    </button>
  );
}
