export function nestTreeRecords(
  records: Record<string, unknown>[],
  options: { nodeKey?: string; parentField?: string; childrenKey?: string },
) {
  const parentField = options.parentField?.trim() ?? "";
  const childrenKey = options.childrenKey?.trim() || "children";
  if (!parentField) {
    return records;
  }
  const nodeKey = options.nodeKey?.trim() || "id";
  const nodes = records.map((record) => {
    const next = { ...record };
    delete next[childrenKey];
    return next;
  });
  const byKey = new Map<string, Record<string, unknown>>();
  for (const node of nodes) {
    const key = node[nodeKey];
    if (key != null && String(key).trim()) {
      byKey.set(String(key), node);
    }
  }
  const roots: Record<string, unknown>[] = [];
  for (const node of nodes) {
    const selfKey = node[nodeKey] == null ? "" : String(node[nodeKey]);
    const parentValue = node[parentField];
    const parentKey = parentValue == null ? "" : String(parentValue).trim();
    const parent = parentKey && parentKey !== selfKey ? byKey.get(parentKey) : undefined;
    if (!parent || parent === node) {
      roots.push(node);
      continue;
    }
    const children = Array.isArray(parent[childrenKey]) ? [...(parent[childrenKey] as Record<string, unknown>[])] : [];
    children.push(node);
    parent[childrenKey] = children;
  }
  return roots;
}

export const sampleTreeRecords: Record<string, unknown>[] = [
  {
    id: "1",
    name: "总部",
    children: [
      { id: "2", name: "华东" },
      { id: "3", name: "华南" },
    ],
  },
  { id: "4", name: "海外" },
];
