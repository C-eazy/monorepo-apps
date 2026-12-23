import { createElementId, type EventFlow, type Spec } from "@ai-admin/page-schema";

function remember(ids: Map<string, string>, id: string | undefined) {
  if (!id || ids.has(id)) {
    return;
  }
  ids.set(id, createElementId());
}

function mapId(ids: Map<string, string>, id: string) {
  return ids.get(id) ?? id;
}

function rememberFlow(ids: Map<string, string>, flow: EventFlow | undefined) {
  if (!flow) {
    return;
  }
  remember(ids, flow.id);
  for (const node of flow.nodes) {
    remember(ids, node.id);
  }
  for (const edge of flow.edges) {
    remember(ids, edge.id);
  }
}

function mapFlow(ids: Map<string, string>, flow: EventFlow): EventFlow {
  return {
    ...flow,
    id: mapId(ids, flow.id),
    nodes: flow.nodes.map((node) => ({
      ...node,
      id: mapId(ids, node.id),
      inputs: node.inputs.map((port) => ({
        ...port,
        value: port.value ? mapId(ids, port.value) : port.value,
      })),
      outputs: node.outputs.map((port) => ({
        ...port,
        value: port.value ? mapId(ids, port.value) : port.value,
      })),
    })),
    edges: flow.edges.map((edge) => ({
      ...edge,
      id: mapId(ids, edge.id),
      source: mapId(ids, edge.source),
      target: mapId(ids, edge.target),
    })),
  };
}

// jsonb 不保留对象 key 顺序，要按根节点的子元素顺序找，避免取到弹窗里的标题
export function titleHeadingId(spec: Spec) {
  const root = spec.elements[spec.root];
  const children = root && "children" in root ? root.children : [];
  return (
    children.find((id) => spec.elements[id]?.type === "Heading") ??
    Object.keys(spec.elements).find((id) => spec.elements[id].type === "Heading")
  );
}

export function cloneSpec(spec: Spec, title?: string): Spec {
  const ids = new Map<string, string>();
  for (const id of Object.keys(spec.elements)) {
    remember(ids, id);
  }
  for (const [id, flow] of Object.entries(spec.events ?? {})) {
    remember(ids, id);
    rememberFlow(ids, flow);
  }
  for (const binding of spec.bindings ?? []) {
    remember(ids, binding.id);
    remember(ids, binding.elementId);
    remember(ids, binding.eventId);
    rememberFlow(ids, binding.flow);
  }

  const elements = Object.fromEntries(
    Object.values(spec.elements).map((element) => {
      const id = mapId(ids, element.id);
      const children = "children" in element ? element.children.map((childId) => mapId(ids, childId)) : [];
      return [id, { ...element, id, children }];
    }),
  );

  const headingId = titleHeadingId(spec);
  if (title && headingId) {
    const heading = elements[mapId(ids, headingId)];
    if (heading?.type === "Heading") {
      heading.props = { ...heading.props, title };
    }
  }

  const events = Object.fromEntries(
    Object.entries(spec.events ?? {}).map(([id, flow]) => {
      const eventId = mapId(ids, id);
      return [eventId, mapFlow(ids, { ...flow, id: eventId })];
    }),
  );

  const bindings = (spec.bindings ?? []).map((binding) => ({
    ...binding,
    id: mapId(ids, binding.id),
    elementId: mapId(ids, binding.elementId),
    eventId: binding.eventId ? mapId(ids, binding.eventId) : undefined,
    flow: binding.flow ? mapFlow(ids, binding.flow) : undefined,
  }));

  return {
    ...spec,
    root: mapId(ids, spec.root),
    elements,
    events: Object.keys(events).length > 0 ? events : undefined,
    bindings: bindings.length > 0 ? bindings : undefined,
  };
}
