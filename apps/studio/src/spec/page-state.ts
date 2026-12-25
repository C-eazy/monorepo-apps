import {
  SpecSchema,
  canPlace,
  isContainerElement,
  readChildren,
  type Spec,
  type SpecElement,
} from "@ai-admin/page-schema";

export function findElement(spec: Spec, id: string) {
  return spec.elements[id] ?? null;
}

function setChildren(element: SpecElement, children: string[]): SpecElement {
  if (!isContainerElement(element)) {
    return element;
  }
  return { ...element, children };
}

export function isSplitPane(spec: Spec, id: string) {
  const parentId = parentKeyOf(spec, id);
  return Boolean(parentId && spec.elements[parentId]?.type === "Split");
}

export function parentKeyOf(spec: Spec, id: string) {
  return (
    Object.entries(spec.elements).find(([, element]) =>
      readChildren(element)?.includes(id),
    )?.[0] ?? null
  );
}

export function containsElement(spec: Spec, ancestorId: string, nodeId: string): boolean {
  if (ancestorId === nodeId) {
    return true;
  }
  const children = readChildren(spec.elements[ancestorId]);
  if (!children) {
    return false;
  }
  return children.some((childId) => containsElement(spec, childId, nodeId));
}

export function insertionPoint(spec: Spec, selectedId: string | null) {
  if (selectedId && readChildren(spec.elements[selectedId])) {
    return {
      parentId: selectedId,
      index: readChildren(spec.elements[selectedId])!.length,
    };
  }
  if (selectedId) {
    const parentId = parentKeyOf(spec, selectedId);
    if (parentId) {
      const children = readChildren(spec.elements[parentId]) ?? [];
      const at = children.indexOf(selectedId);
      return { parentId, index: at < 0 ? children.length : at + 1 };
    }
  }
  return {
    parentId: spec.root,
    index: readChildren(spec.elements[spec.root])?.length ?? 0,
  };
}

export function replaceProps(
  spec: Spec,
  id: string,
  props: SpecElement["props"],
): Spec {
  const current = spec.elements[id];
  if (!current) {
    return spec;
  }
  const next = {
    ...spec,
    elements: {
      ...spec.elements,
      [id]: { ...current, props },
    },
  };
  const parsed = SpecSchema.safeParse(next);
  return parsed.success ? parsed.data : spec;
}

export function removeElement(spec: Spec, id: string): Spec {
  if (id === spec.root) {
    return spec;
  }
  const parentId = parentKeyOf(spec, id);
  if (parentId && spec.elements[parentId]?.type === "Split") {
    return spec;
  }
  const removed = new Set<string>([id]);
  const visit = (nodeId: string) => {
    const children = readChildren(spec.elements[nodeId]);
    if (!children) {
      return;
    }
    for (const childId of children) {
      removed.add(childId);
      visit(childId);
    }
  };
  visit(id);

  const elements = Object.fromEntries(
    Object.entries(spec.elements)
      .filter(([elementId]) => !removed.has(elementId))
      .map(([elementId, element]) => {
        const children = readChildren(element);
        if (!children) {
          return [elementId, element];
        }
        return [
          elementId,
          setChildren(
            element,
            children.filter((childId) => !removed.has(childId)),
          ),
        ];
      }),
  );
  const parsed = SpecSchema.safeParse({ ...spec, elements });
  return parsed.success ? parsed.data : spec;
}

export function insertElement(
  spec: Spec,
  parentKey: string,
  index: number,
  id: string,
  element: SpecElement,
): Spec {
  const parent = spec.elements[parentKey];
  const children = readChildren(parent);
  if (!parent || !children || spec.elements[id] || !canPlace(parent, element.type)) {
    return spec;
  }
  if (parent.type === "Split" && children.length >= 2) {
    return spec;
  }
  const nextChildren = [...children];
  nextChildren.splice(Math.max(0, Math.min(index, nextChildren.length)), 0, id);
  const next = {
    ...spec,
    elements: {
      ...spec.elements,
      [id]: element,
      [parentKey]: setChildren(parent, nextChildren),
    },
  };
  const parsed = SpecSchema.safeParse(next);
  return parsed.success ? parsed.data : spec;
}

export function relocateElement(
  spec: Spec,
  id: string,
  parentKey: string,
  index: number,
): Spec {
  if (id === spec.root || id === parentKey || containsElement(spec, id, parentKey)) {
    return spec;
  }
  const fromKey = parentKeyOf(spec, id);
  const from = fromKey ? spec.elements[fromKey] : null;
  const to = spec.elements[parentKey];
  const fromChildren = readChildren(from);
  const toChildren = readChildren(to);
  if (!fromKey || !from || !to || !fromChildren || !toChildren || !canPlace(to, spec.elements[id]?.type ?? "Heading")) {
    return spec;
  }
  if (to.type === "Split" && fromKey !== parentKey && toChildren.length >= 2) {
    return spec;
  }
  const fromIndex = fromChildren.indexOf(id);
  if (fromIndex < 0) {
    return spec;
  }
  let nextIndex = index;
  if (fromKey === parentKey && fromIndex < index) {
    nextIndex -= 1;
  }
  const limit = fromKey === parentKey ? fromChildren.length - 1 : toChildren.length;
  nextIndex = Math.max(0, Math.min(nextIndex, limit));
  if (fromKey === parentKey && nextIndex === fromIndex) {
    return spec;
  }
  const without = fromChildren.filter((childId) => childId !== id);
  if (fromKey === parentKey) {
    const children = [...without];
    children.splice(nextIndex, 0, id);
    return {
      ...spec,
      elements: {
        ...spec.elements,
        [parentKey]: setChildren(to, children),
      },
    };
  }
  if (from.type === "Split") {
    return spec;
  }
  const dest = [...toChildren];
  dest.splice(nextIndex, 0, id);
  const next = {
    ...spec,
    elements: {
      ...spec.elements,
      [fromKey]: setChildren(from, without),
      [parentKey]: setChildren(to, dest),
    },
  };
  const parsed = SpecSchema.safeParse(next);
  return parsed.success ? parsed.data : spec;
}

export function insertSplit(
  spec: Spec,
  parentKey: string,
  index: number,
  id: string,
  firstId: string,
  secondId: string,
): Spec {
  const parent = spec.elements[parentKey];
  const children = readChildren(parent);
  if (!parent || !children || spec.elements[id] || spec.elements[firstId] || spec.elements[secondId] || !canPlace(parent, "Split")) {
    return spec;
  }
  if (parent.type === "Split" && children.length >= 2) {
    return spec;
  }
  const nextChildren = [...children];
  nextChildren.splice(Math.max(0, Math.min(index, nextChildren.length)), 0, id);
  const next = {
    ...spec,
    elements: {
      ...spec.elements,
      [id]: {
        id,
        type: "Split" as const,
        props: { direction: "vertical" as const, ratio: 50 },
        children: [firstId, secondId],
      },
      [firstId]: { id: firstId, type: "Column" as const, props: { align: "start" as const, gap: 16 }, children: [] },
      [secondId]: { id: secondId, type: "Column" as const, props: { align: "start" as const, gap: 16 }, children: [] },
      [parentKey]: setChildren(parent, nextChildren),
    },
  };
  const parsed = SpecSchema.safeParse(next);
  return parsed.success ? parsed.data : spec;
}
