import { createContext, useContext, useMemo, type ReactNode } from "react";

export type TableHandle = {
  validate: () => Record<string, unknown>[];
  writeRow: (probe: { key?: string; row?: Record<string, unknown> }, patch: Record<string, unknown>) => Record<string, unknown>;
  addRow: (patch?: Record<string, unknown>) => Record<string, unknown>;
  removeRows: () => Promise<Record<string, unknown>[]>;
  exportRows: () => Promise<{ count: number }>;
  importRows: () => Promise<{ count: number; message?: string }>;
  saveRows: () => Promise<Record<string, unknown>[]>;
  hasDirty: () => boolean;
};

export type TableApi = {
  validate: (id: string) => Record<string, unknown>[];
  writeRow: (id: string, probe: { key?: string; row?: Record<string, unknown> }, patch: Record<string, unknown>) => Record<string, unknown>;
  addRow: (id: string, patch?: Record<string, unknown>) => Record<string, unknown>;
  removeRows: (id: string) => Promise<Record<string, unknown>[]>;
  exportRows: (id: string) => Promise<{ count: number }>;
  importRows: (id: string) => Promise<{ count: number; message?: string }>;
  saveRows: (id: string) => Promise<Record<string, unknown>[]>;
  hasDirty: (id: string) => boolean;
  attach: (id: string, handle: TableHandle) => () => void;
};

function createTables(): TableApi {
  const mounted = new Map<string, TableHandle>();
  const handleOf = (id: string, missing: string) => {
    const handle = mounted.get(id);
    if (!handle) {
      throw new Error(missing);
    }
    return handle;
  };
  return {
    validate(id) {
      return handleOf(id, "表格没有显示，不能校验").validate();
    },
    writeRow(id, probe, patch) {
      return handleOf(id, "表格没有显示，不能写入").writeRow(probe, patch);
    },
    addRow(id, patch) {
      return handleOf(id, "表格没有显示，不能新增行").addRow(patch);
    },
    removeRows(id) {
      return handleOf(id, "表格没有显示，不能删除行").removeRows();
    },
    exportRows(id) {
      return handleOf(id, "表格没有显示，不能导出").exportRows();
    },
    importRows(id) {
      return handleOf(id, "表格没有显示，不能导入").importRows();
    },
    saveRows(id) {
      return handleOf(id, "表格没有显示，不能保存").saveRows();
    },
    hasDirty(id) {
      return handleOf(id, "表格没有显示，不能检查修改").hasDirty();
    },
    attach(id, handle) {
      mounted.set(id, handle);
      return () => {
        if (mounted.get(id) === handle) {
          mounted.delete(id);
        }
      };
    },
  };
}

const TableContext = createContext<TableApi | null>(null);

export function TableProvider({ children }: { children: ReactNode }) {
  const api = useMemo(createTables, []);
  return <TableContext.Provider value={api}>{children}</TableContext.Provider>;
}

export function useTables() {
  return useContext(TableContext);
}
