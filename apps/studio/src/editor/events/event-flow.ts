import { actionByName, triggerLabels, type EventFlow, type EventTrigger, type FlowNode, type FlowPort } from "@ai-admin/page-schema";

export function createPort(name: string, kind: FlowPort["kind"] = "any"): FlowPort {
  return { id: crypto.randomUUID(), name, kind };
}

export function triggerNode(trigger: EventTrigger): FlowNode {
  return {
    id: "trigger",
    kind: "trigger",
    position: { x: 80, y: 180 },
    inputs: [],
    outputs: [createPort(triggerLabels[trigger]), createPort("row")],
  };
}

export function actionNode(action: string, position: { x: number; y: number }): FlowNode {
  const definition = actionByName(action);
  return {
    id: crypto.randomUUID(),
    kind: "action",
    action,
    position,
    inputs: (definition?.fields ?? []).map((field) => createPort(field.label, "string")),
    outputs: (definition?.outputs ?? ["result"]).map((name) => createPort(name)),
  };
}

export function conditionNode(position: { x: number; y: number }): FlowNode {
  return {
    id: crypto.randomUUID(),
    kind: "condition",
    position,
    inputs: [createPort("value")],
    outputs: [createPort("成立"), createPort("不成立")],
    when: { path: "", op: "present" },
  };
}

export function withTrigger(flow: EventFlow): EventFlow {
  const nodes = flow.nodes ?? [];
  const edges = flow.edges ?? [];
  if (nodes.some((node) => node.kind === "trigger")) {
    return { ...flow, nodes, edges };
  }
  return { ...flow, nodes: [triggerNode(flow.trigger), ...nodes], edges };
}

export function nodeLabel(node: Pick<FlowNode, "kind" | "action">) {
  if (node.kind === "trigger") {
    return "触发";
  }
  if (node.kind === "condition") {
    return "条件";
  }
  return actionByName(node.action ?? "")?.label ?? node.action ?? "动作";
}
