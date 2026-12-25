import { z } from "zod";

export const ParentLinkFilterSchema = z.object({
  param: z.string().optional(),
  field: z.string(),
});

export const ParentLinkSchema = z.object({
  table: z.string().min(1),
  filters: z.array(ParentLinkFilterSchema).min(1),
});

export type ParentLinkFilter = z.infer<typeof ParentLinkFilterSchema>;
export type ParentLink = z.infer<typeof ParentLinkSchema>;

export function parentLinkParam(filter: ParentLinkFilter) {
  const param = filter.param?.trim() ?? "";
  return param || filter.field.trim();
}

export function parentLinkQuery(
  link: ParentLink | undefined,
  row: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!link || !row) {
    return null;
  }
  const query: Record<string, unknown> = {};
  for (const filter of link.filters) {
    const field = filter.field.trim();
    const param = parentLinkParam(filter);
    if (!field || !param) {
      return null;
    }
    const value = row[field];
    if (value == null || value === "") {
      return null;
    }
    query[param] = value;
  }
  return Object.keys(query).length > 0 ? query : null;
}

export function isTableLike(
  element: { type: string } | null | undefined,
): element is { type: "Table" | "TreeTable"; id: string; props: { title?: string; parentLink?: ParentLink; rowKey?: string; nodeKey?: string; childrenKey?: string } } {
  return element?.type === "Table" || element?.type === "TreeTable";
}

export function parentLinkOf(element: { type: string; props?: unknown } | null | undefined) {
  if (!isTableLike(element)) {
    return undefined;
  }
  const props = element.props;
  const link =
    props && typeof props === "object" && "parentLink" in props
      ? ((props as { parentLink?: ParentLink }).parentLink ?? undefined)
      : undefined;
  if (!link?.table?.trim() || !Array.isArray(link.filters) || link.filters.length === 0) {
    return undefined;
  }
  return link;
}

function propText(props: unknown, key: string) {
  if (!props || typeof props !== "object" || !(key in props)) {
    return "";
  }
  const value = (props as Record<string, unknown>)[key];
  return typeof value === "string" ? value.trim() : "";
}

export function tableRowKeyOf(element: { type: string; props?: unknown }) {
  const rowKey = propText(element.props, "rowKey");
  if (rowKey) {
    return rowKey;
  }
  if (element.type === "TreeTable") {
    return propText(element.props, "nodeKey") || "id";
  }
  return "id";
}

export function tableChildrenKeyOf(element: { type: string; props?: unknown }) {
  if (element.type !== "TreeTable") {
    return "children";
  }
  return propText(element.props, "childrenKey") || "children";
}

export function childTablesOf(
  elements: Record<string, { id: string; type: string; props?: unknown }>,
  parentId: string,
) {
  return Object.values(elements).filter((element) => parentLinkOf(element)?.table === parentId);
}

export function parentTablesOf(
  elements: Record<string, { id: string; type: string; props?: unknown }>,
) {
  const ids = new Set<string>();
  for (const element of Object.values(elements)) {
    const parentId = parentLinkOf(element)?.table;
    if (parentId) {
      ids.add(parentId);
    }
  }
  return ids;
}

export function flattenParentRecords(records: Record<string, unknown>[], childrenKey = "children") {
  const rows: Record<string, unknown>[] = [];
  const walk = (list: Record<string, unknown>[]) => {
    for (const record of list) {
      rows.push(record);
      const children = record[childrenKey];
      if (Array.isArray(children)) {
        walk(children.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item)));
      }
    }
  };
  walk(records);
  return rows;
}

export function stripParentQuery(query: Record<string, unknown>, parentQuery: Record<string, unknown> | null | undefined) {
  if (!parentQuery) {
    return { ...query };
  }
  const next = { ...query };
  for (const key of Object.keys(parentQuery)) {
    delete next[key];
  }
  return next;
}

export function mergeParentQuery(
  query: Record<string, unknown> | undefined,
  parentQuery: Record<string, unknown>,
) {
  return { ...(query ?? {}), ...parentQuery };
}
