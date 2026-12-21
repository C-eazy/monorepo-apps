import {
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
} from "@dnd-kit/core";
import {
  componentTypes,
  type ComponentType,
  type Spec,
} from "@ai-admin/page-schema";
import { containsElement } from "./page-state";

export type DragPayload =
  | { kind: "palette"; type: ComponentType }
  | { kind: "node"; id: string; type: ComponentType };

export type DropPayload = {
  parentId: string;
  index: number;
  depth: number;
  nodeId?: string;
};

function isComponentType(value: unknown): value is ComponentType {
  return typeof value === "string" && (componentTypes as readonly string[]).includes(value);
}

export function readDrag(data: unknown): DragPayload | null {
  if (!data || typeof data !== "object") {
    return null;
  }
  const record = data as { kind?: unknown; type?: unknown; id?: unknown };
  if (record.kind === "palette" && isComponentType(record.type)) {
    return { kind: "palette", type: record.type };
  }
  if (record.kind === "node" && typeof record.id === "string" && isComponentType(record.type)) {
    return { kind: "node", id: record.id, type: record.type };
  }
  return null;
}

export function readDrop(data: unknown): DropPayload | null {
  if (!data || typeof data !== "object") {
    return null;
  }
  const record = data as {
    parentId?: unknown;
    index?: unknown;
    depth?: unknown;
    nodeId?: unknown;
  };
  if (
    typeof record.parentId !== "string" ||
    typeof record.index !== "number" ||
    typeof record.depth !== "number"
  ) {
    return null;
  }
  return {
    parentId: record.parentId,
    index: record.index,
    depth: record.depth,
    nodeId: typeof record.nodeId === "string" ? record.nodeId : undefined,
  };
}

export function createCollisionDetection(spec: Spec): CollisionDetection {
  return (args) => {
    const drag = readDrag(args.active.data.current);
    const activeId = drag?.kind === "node" ? drag.id : null;
    const pointerHits = pointerWithin(args);
    const hits = pointerHits.length > 0 ? pointerHits : rectIntersection(args);
    return hits
      .filter((hit) => {
        const drop = readDrop(hit.data?.droppableContainer.data.current);
        if (!drop) {
          return false;
        }
        if (!activeId) {
          return true;
        }
        if (drop.nodeId === activeId || drop.parentId === activeId) {
          return false;
        }
        return !containsElement(spec, activeId, drop.parentId);
      })
      .sort((left, right) => {
        const leftDepth = readDrop(left.data?.droppableContainer.data.current)?.depth ?? 0;
        const rightDepth = readDrop(right.data?.droppableContainer.data.current)?.depth ?? 0;
        return rightDepth - leftDepth;
      });
  };
}
