import { createElement, createElementId, type ComponentType, type Spec } from "@ai-admin/page-schema";
import { insertElement } from "../spec/page-state";

export function placeMaterial(spec: Spec, parentId: string, index: number, type: ComponentType) {
  const id = createElementId();
  let next = insertElement(spec, parentId, index, id, createElement(type, id));
  if (next === spec) {
    return { spec, id: null };
  }
  if (type === "Tabs") {
    const firstId = createElementId();
    const secondId = createElementId();
    next = insertElement(next, id, 0, firstId, {
      id: firstId,
      type: "Tab",
      props: { title: "页签一" },
      children: [],
    });
    next = insertElement(next, id, 1, secondId, {
      id: secondId,
      type: "Tab",
      props: { title: "页签二" },
      children: [],
    });
  }
  return { spec: next, id };
}
