import {
  childTablesOf,
  parentLinkOf,
  parentLinkQuery,
  parentTablesOf,
  stripParentQuery,
  tableChildrenKeyOf,
  tableRowKeyOf,
  type Spec,
} from "@ai-admin/page-schema";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFeedback } from "../feedback/feedback";
import { flattenTableRecords } from "../table/column-rules";
import { useSourceRegistry } from "./page-data";
import { ParentLinkContext, type ParentLinkApi, type TableReport } from "./parent-link-context";
import { useTables } from "./table-state";

function sameRow(
  left: Record<string, unknown> | undefined,
  right: Record<string, unknown> | undefined,
  rowKey: string,
) {
  if (!left || !right) {
    return false;
  }
  if (left === right) {
    return true;
  }
  if (left.$tempId != null && left.$tempId !== "" && left.$tempId === right.$tempId) {
    return true;
  }
  const key = right[rowKey];
  return key != null && key !== "" && String(left[rowKey] ?? "") === String(key);
}

function findRow(records: Record<string, unknown>[], row: Record<string, unknown> | undefined, rowKey: string, childrenKey: string) {
  if (!row) {
    return undefined;
  }
  return flattenTableRecords(records, childrenKey).find((item) => sameRow(item, row, rowKey));
}

function firstRow(records: Record<string, unknown>[]) {
  return records[0];
}

export function ParentLinkProvider({
  spec,
  design = false,
  children,
}: {
  spec: Spec;
  design?: boolean;
  children: ReactNode;
}) {
  const registry = useSourceRegistry();
  const tables = useTables();
  const feedback = useFeedback();
  const specRef = useRef(spec);
  specRef.current = spec;
  const reportsRef = useRef(new Map<string, TableReport>());
  const currentRef = useRef(new Map<string, Record<string, unknown> | undefined>());
  const queryRef = useRef(new Map<string, Record<string, unknown> | null>());
  const parentStampRef = useRef(new Map<string, string>());
  const childStampRef = useRef(new Map<string, string>());
  const applyingRef = useRef(false);
  const [epoch, setEpoch] = useState(0);
  const bump = () => setEpoch((value) => value + 1);

  const parentIds = useMemo(() => parentTablesOf(spec.elements), [spec.elements]);

  const childrenDirty = useCallback(
    (parentId: string) => {
      const kids = childTablesOf(specRef.current.elements, parentId);
      return kids.some((child) => {
        try {
          return tables?.hasDirty(child.id) === true;
        } catch {
          return false;
        }
      });
    },
    [tables],
  );

  const confirmDirty = useCallback(async (parentId: string) => {
    if (!childrenDirty(parentId)) {
      return true;
    }
    return feedback.confirm("子表有未保存修改", "切换上级行会重新查询子表，未保存的修改会丢失。确定继续吗？");
  }, [childrenDirty, feedback]);

  const applyChild = useCallback(
    async (childId: string, row: Record<string, unknown> | undefined, force = false) => {
      const child = specRef.current.elements[childId];
      const link = parentLinkOf(child);
      if (!link) {
        return;
      }
      const query = parentLinkQuery(link, row);
      queryRef.current.set(childId, query);
      const stamp = JSON.stringify(query);
      if (!force && childStampRef.current.get(childId) === stamp) {
        return;
      }
      const handle = registry?.get(childId);
      if (!handle) {
        return;
      }
      childStampRef.current.set(childId, stamp);
      if (!query) {
        handle.write({ records: [], total: 0, query: {} });
        return;
      }
      const own = stripParentQuery(handle.snapshot().query, query);
      try {
        await handle.reload({ ...own, ...query });
      } catch {
        // 子表自己会显示失败原因。
      }
    },
    [registry],
  );

  const applyChildren = useCallback(
    async (parentId: string, row: Record<string, unknown> | undefined, force = false) => {
      const kids = childTablesOf(specRef.current.elements, parentId);
      await Promise.all(kids.map((child) => applyChild(child.id, row, force)));
      bump();
    },
    [applyChild],
  );

  const resolveParent = useCallback(
    async (parentId: string, options?: { force?: boolean; prefer?: Record<string, unknown> }) => {
      if (design) {
        return;
      }
      const element = specRef.current.elements[parentId];
      if (!element || (element.type !== "Table" && element.type !== "TreeTable")) {
        return;
      }
      const report = reportsRef.current.get(parentId);
      if (!report || report.loading || !report.filled) {
        return;
      }
      const rowKey = tableRowKeyOf(element);
      const childrenKey = tableChildrenKeyOf(element);
      const previous = currentRef.current.get(parentId);
      const preferred = options?.prefer ?? previous;
      const kept = findRow(report.records, preferred, rowKey, childrenKey);
      const next = kept ?? firstRow(report.records);
      const stamp = JSON.stringify({
        records: report.records,
        key: next ? next[rowKey] ?? next.$tempId ?? "" : "",
      });
      const changed = !sameRow(previous, next, rowKey);
      if (!options?.force && parentStampRef.current.get(parentId) === stamp && !changed) {
        return;
      }
      if ((changed || options?.force) && childrenDirty(parentId)) {
        const ok = await confirmDirty(parentId);
        if (!ok) {
          parentStampRef.current.set(parentId, stamp);
          return;
        }
      }
      currentRef.current.set(parentId, next);
      parentStampRef.current.set(parentId, stamp);
      await applyChildren(parentId, next, true);
    },
    [applyChildren, childrenDirty, confirmDirty, design],
  );

  const api = useMemo<ParentLinkApi>(
    () => ({
      design,
      isChild(id) {
        return Boolean(parentLinkOf(specRef.current.elements[id]));
      },
      isParent(id) {
        return parentIds.has(id);
      },
      parentQuery(id) {
        return queryRef.current.get(id) ?? null;
      },
      currentRow(id) {
        return currentRef.current.get(id);
      },
      report(id, snapshot) {
        reportsRef.current.set(id, snapshot);
        if (parentIds.has(id)) {
          void resolveParent(id);
        }
        const link = parentLinkOf(specRef.current.elements[id]);
        if (link && currentRef.current.has(link.table)) {
          void applyChild(id, currentRef.current.get(link.table));
        }
      },
      async selectRow(id, row) {
        if (design || !parentIds.has(id)) {
          return false;
        }
        const element = specRef.current.elements[id];
        if (!element || (element.type !== "Table" && element.type !== "TreeTable")) {
          return false;
        }
        const rowKey = tableRowKeyOf(element);
        if (childrenDirty(id)) {
          const ok = await confirmDirty(id);
          if (!ok) {
            return false;
          }
        }
        currentRef.current.set(id, row);
        parentStampRef.current.set(
          id,
          JSON.stringify({
            records: reportsRef.current.get(id)?.records ?? [],
            key: row[rowKey] ?? row.$tempId ?? "",
          }),
        );
        await applyChildren(id, row, true);
        return true;
      },
      requireParentQuery(id) {
        const query = queryRef.current.get(id);
        if (!query) {
          throw new Error("请先选择上级");
        }
        return query;
      },
    }),
    [applyChild, applyChildren, childrenDirty, confirmDirty, design, epoch, parentIds, resolveParent],
  );

  useEffect(() => {
    if (design) {
      return;
    }
    for (const parentId of parentIds) {
      void resolveParent(parentId);
    }
  }, [design, epoch, parentIds, resolveParent, spec]);

  useEffect(() => {
    applyingRef.current = false;
  }, [epoch]);

  return <ParentLinkContext.Provider value={api}>{children}</ParentLinkContext.Provider>;
}
