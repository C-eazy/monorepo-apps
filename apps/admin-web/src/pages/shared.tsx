import { SearchBarView, StackView, useFeedback } from "@ai-admin/component-kit";
import type { SearchField } from "@ai-admin/page-schema";
import { useState, type ReactNode } from "react";

export { actionColumn, FormDialog, PickerDialog, TablePanel } from "@ai-admin/component-kit";

export function PageStack({ children }: { children: ReactNode }) {
  return <StackView props={{ direction: "vertical", align: "start", gap: 12 }}>{children}</StackView>;
}

export function SearchPanel({
  fields,
  onSearch,
}: {
  fields: SearchField[];
  onSearch: (values: Record<string, unknown>) => void;
}) {
  return (
    <div style={{ background: "#fff", padding: "4px 16px 16px", borderRadius: 8 }}>
      <SearchBarView props={{ title: "", description: "", layout: "inline", fields }} onSearch={onSearch} />
    </div>
  );
}

export function useLoader<T>(load: () => Promise<T>, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(false);
  const feedback = useFeedback();
  const reload = async () => {
    setLoading(true);
    try {
      setData(await load());
    } catch (error) {
      feedback.error(error instanceof Error ? error.message : "加载失败");
    } finally {
      setLoading(false);
    }
  };
  return { data, loading, reload };
}

export function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function includesText(value: string | null | undefined, keyword: string) {
  return !keyword || (value ?? "").toLowerCase().includes(keyword.toLowerCase());
}

export function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("zh-CN", { hour12: false });
}

export const statusOptions = [
  { value: "active", label: "生效" },
  { value: "disabled", label: "失效" },
];

export function statusLabel(status: string) {
  return status === "active" ? "生效" : "失效";
}
