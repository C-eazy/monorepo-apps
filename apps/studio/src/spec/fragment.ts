import {
  SpecSchema,
  canPlace,
  createElementId,
  isContainerElement,
  parentLinkOf,
  readChildren,
  type EventBinding,
  type EventFlow,
  type Spec,
  type SpecElement,
} from "@ai-admin/page-schema";
import { parentKeyOf } from "./page-state";

export const fragmentKind = "ai-admin-studio-fragment";

export type StudioFragment = {
  kind: typeof fragmentKind;
  rootId: string;
  elements: Record<string, SpecElement>;
  bindings?: EventBinding[];
  events?: Record<string, EventFlow>;
};

function setChildren(element: SpecElement, children: string[]): SpecElement {
  if (!isContainerElement(element)) {
    return element;
  }
  return { ...element, children };
}

function collectSubtree(spec: Spec, id: string) {
  const ids: string[] = [];
  const visit = (nodeId: string) => {
    if (!spec.elements[nodeId] || ids.includes(nodeId)) {
      return;
    }
    ids.push(nodeId);
    for (const childId of readChildren(spec.elements[nodeId]) ?? []) {
      visit(childId);
    }
  };
  visit(id);
  return ids;
}

function remapText(value: string | undefined, idMap: Map<string, string>) {
  if (!value) {
    return value;
  }
  return idMap.get(value) ?? value;
}

function remapFlow(flow: EventFlow, idMap: Map<string, string>, newFlowId: string): EventFlow {
  const nodeMap = new Map(flow.nodes.map((node) => [node.id, node.id === "trigger" ? "trigger" : createElementId()]));
  return {
    ...flow,
    id: newFlowId,
    nodes: flow.nodes.map((node) => ({
      ...node,
      id: nodeMap.get(node.id) ?? node.id,
      inputs: node.inputs.map((port) => ({ ...port, value: remapText(port.value, idMap) })),
      outputs: node.outputs.map((port) => ({ ...port, value: remapText(port.value, idMap) })),
    })),
    edges: flow.edges.map((edge) => ({
      ...edge,
      id: createElementId(),
      source: nodeMap.get(edge.source) ?? edge.source,
      target: nodeMap.get(edge.target) ?? edge.target,
    })),
  };
}

function remapElement(element: SpecElement, idMap: Map<string, string>, target: Spec): SpecElement {
  const id = idMap.get(element.id) ?? element.id;
  const children = readChildren(element)?.map((childId) => idMap.get(childId) ?? childId);
  const next = {
    ...element,
    id,
    ...(children ? { children } : {}),
  } as SpecElement;
  const link = parentLinkOf(element);
  if (!link || (next.type !== "Table" && next.type !== "TreeTable")) {
    return next;
  }
  const mappedParent = idMap.get(link.table) ?? link.table;
  const dropParent = !idMap.has(link.table) && !target.elements[mappedParent];
  if (next.type === "Table") {
    if (dropParent) {
      const { parentLink: _removed, ...props } = next.props;
      return { ...next, props };
    }
    return { ...next, props: { ...next.props, parentLink: { ...link, table: mappedParent } } };
  }
  if (dropParent) {
    const { parentLink: _removed, ...props } = next.props;
    return { ...next, props };
  }
  return { ...next, props: { ...next.props, parentLink: { ...link, table: mappedParent } } };
}

export function isStudioFragment(value: unknown): value is StudioFragment {
  if (!value || typeof value !== "object") {
    return false;
  }
  const fragment = value as StudioFragment;
  return (
    fragment.kind === fragmentKind &&
    typeof fragment.rootId === "string" &&
    Boolean(fragment.elements?.[fragment.rootId])
  );
}

export function copyFragment(spec: Spec, id: string): StudioFragment | null {
  if (id === spec.root || !spec.elements[id]) {
    return null;
  }
  const ids = collectSubtree(spec, id);
  const idSet = new Set(ids);
  const elements = Object.fromEntries(ids.map((nodeId) => [nodeId, spec.elements[nodeId]!]));
  const bindings = (spec.bindings ?? []).filter((binding) => idSet.has(binding.elementId));
  const events: Record<string, EventFlow> = {};
  for (const binding of bindings) {
    if (binding.eventId && spec.events?.[binding.eventId]) {
      events[binding.eventId] = spec.events[binding.eventId]!;
    }
  }
  return {
    kind: fragmentKind,
    rootId: id,
    elements,
    ...(bindings.length > 0 ? { bindings } : {}),
    ...(Object.keys(events).length > 0 ? { events } : {}),
  };
}

function pasteTarget(spec: Spec, selectedId: string | null, type: SpecElement["type"]) {
  const tryPlace = (parentId: string, index: number) => {
    const parent = spec.elements[parentId];
    const children = readChildren(parent);
    if (!parent || !children || !canPlace(parent, type)) {
      return null;
    }
    if (parent.type === "Split" && children.length >= 2) {
      return null;
    }
    return { parentId, index: Math.max(0, Math.min(index, children.length)) };
  };

  if (selectedId && spec.elements[selectedId]) {
    const selected = spec.elements[selectedId]!;
    const children = readChildren(selected);
    if (children) {
      const into = tryPlace(selectedId, children.length);
      if (into) {
        return into;
      }
    }
    const parentId = parentKeyOf(spec, selectedId);
    if (parentId) {
      const siblings = readChildren(spec.elements[parentId]) ?? [];
      const at = siblings.indexOf(selectedId);
      const after = tryPlace(parentId, at < 0 ? siblings.length : at + 1);
      if (after) {
        return after;
      }
    }
  }
  return tryPlace(spec.root, readChildren(spec.elements[spec.root])?.length ?? 0);
}

export function pasteFragment(spec: Spec, selectedId: string | null, fragment: StudioFragment) {
  const sourceRoot = fragment.elements[fragment.rootId];
  if (!sourceRoot) {
    return { spec, id: null as string | null };
  }
  const target = pasteTarget(spec, selectedId, sourceRoot.type);
  if (!target) {
    return { spec, id: null as string | null };
  }

  const idMap = new Map<string, string>();
  for (const id of Object.keys(fragment.elements)) {
    idMap.set(id, createElementId());
  }

  const elements = { ...spec.elements };
  for (const element of Object.values(fragment.elements)) {
    const next = remapElement(element, idMap, spec);
    elements[next.id] = next;
  }

  const parent = elements[target.parentId];
  const children = readChildren(parent);
  if (!parent || !children) {
    return { spec, id: null as string | null };
  }
  const rootId = idMap.get(fragment.rootId)!;
  const nextChildren = [...children];
  nextChildren.splice(target.index, 0, rootId);
  elements[target.parentId] = setChildren(parent, nextChildren);

  const events = { ...(spec.events ?? {}) };
  const eventMap = new Map<string, string>();
  for (const [eventId, flow] of Object.entries(fragment.events ?? {})) {
    const nextId = events[eventId] ? createElementId() : eventId;
    eventMap.set(eventId, nextId);
    events[nextId] = remapFlow(flow, idMap, nextId);
  }

  const bindings = [...(spec.bindings ?? [])];
  for (const binding of fragment.bindings ?? []) {
    const elementId = idMap.get(binding.elementId);
    if (!elementId) {
      continue;
    }
    const next: EventBinding = {
      ...binding,
      id: createElementId(),
      elementId,
    };
    if (binding.eventId) {
      next.eventId = eventMap.get(binding.eventId) ?? binding.eventId;
    }
    if (binding.flow) {
      next.flow = remapFlow(binding.flow, idMap, createElementId());
    }
    bindings.push(next);
  }

  const next: Spec = {
    ...spec,
    elements,
    ...(bindings.length > 0 ? { bindings } : {}),
    ...(Object.keys(events).length > 0 ? { events } : {}),
  };
  const parsed = SpecSchema.safeParse(next);
  return parsed.success ? { spec: parsed.data, id: rootId } : { spec, id: null as string | null };
}
