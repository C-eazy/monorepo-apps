import { createContext, useContext } from "react";

export type TableReport = {
  records: Record<string, unknown>[];
  filled: boolean;
  loading: boolean;
};

export type ParentLinkApi = {
  design: boolean;
  isChild: (id: string) => boolean;
  isParent: (id: string) => boolean;
  parentQuery: (id: string) => Record<string, unknown> | null;
  currentRow: (id: string) => Record<string, unknown> | undefined;
  report: (id: string, snapshot: TableReport) => void;
  selectRow: (id: string, row: Record<string, unknown>) => Promise<boolean>;
  requireParentQuery: (id: string) => Record<string, unknown>;
};

export const ParentLinkContext = createContext<ParentLinkApi | null>(null);

export function useParentLink() {
  return useContext(ParentLinkContext);
}
