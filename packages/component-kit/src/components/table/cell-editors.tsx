import type { FieldOption } from "@ai-admin/page-schema";
import { DatePicker, Input, Select, Typography } from "antd";
import dayjs from "dayjs";
import { createRoot, type Root } from "react-dom/client";
import type { ReactNode } from "react";
import { ResizeSelectControl } from "../select/ResizeSelect";
import type { CellEditorKind } from "./cell-widgets";

const editorStyleId = "cell-widget-editor-style";

function ensureEditorStyle() {
  if (document.getElementById(editorStyleId)) {
    return;
  }
  const style = document.createElement("style");
  style.id = editorStyleId;
  style.textContent = `
    .cell-widget-editor,
    .cell-widget-editor > * {
      height: 100%;
      width: 100%;
    }
    .cell-widget-editor .ant-input,
    .cell-widget-editor .ant-input-affix-wrapper,
    .cell-widget-editor .ant-select,
    .cell-widget-editor .ant-select-selector,
    .cell-widget-editor .ant-picker {
      height: 100% !important;
      border: none !important;
      border-radius: 0 !important;
      box-shadow: none !important;
      outline: none !important;
      background: transparent !important;
    }
    .cell-widget-editor .ant-input-affix-wrapper,
    .cell-widget-editor .ant-select-selector,
    .cell-widget-editor .ant-picker {
      padding-inline: 7px !important;
      align-items: center;
    }
    .cell-widget-editor .ant-select-selection-search-input {
      height: 100% !important;
    }
  `;
  document.head.appendChild(style);
}

type EditableTable = {
  changeCellValue: (col: number, row: number, value: string | number | null) => void;
  renderWithRecreateCells?: () => void;
};

type EditContext = {
  container: HTMLElement;
  referencePosition?: { rect?: { left: number; top: number; width: number; height: number } };
  value: unknown;
  endEdit: () => void;
  col?: number;
  row?: number;
  table?: EditableTable;
};

type EditorViewProps = {
  value: string;
  options: FieldOption[];
  placeholder?: string;
  align?: "left" | "center" | "right";
  commit: (value: unknown, close: boolean) => void;
  readCurrent: () => unknown;
};

const editorViews: Record<CellEditorKind, (props: EditorViewProps) => ReactNode> = {
  input: ({ value, placeholder, align, commit, readCurrent }) => (
    <Input
      autoFocus
      allowClear
      variant="borderless"
      placeholder={placeholder ?? "请输入"}
      styles={align ? { input: { textAlign: align } } : undefined}
      defaultValue={value}
      onChange={(event) => commit(event.target.value, false)}
      onPressEnter={() => commit(readCurrent(), true)}
    />
  ),
  select: ({ value, options, placeholder, commit }) => (
    <Select
      autoFocus
      open
      allowClear
      showSearch
      variant="borderless"
      optionFilterProp="label"
      style={{ width: "100%" }}
      placeholder={placeholder ?? "请选择"}
      value={value || undefined}
      options={options}
      optionRender={(option) => (
        <span style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
          <span>{option.label}</span>
          {option.data.description ? (
            <Typography.Text type="secondary">{String(option.data.description)}</Typography.Text>
          ) : null}
        </span>
      )}
      onChange={(next) => commit(next ?? "", true)}
    />
  ),
  resizeSelect: ({ value, options, placeholder, commit }) => (
    <ResizeSelectControl
      defaultOpen
      borderless
      options={options}
      placeholder={placeholder}
      value={value || undefined}
      onChange={(next) => commit(next ?? "", true)}
    />
  ),
  date: ({ value, placeholder, commit }) => {
    const parsed = value ? dayjs(value) : null;
    return (
      <DatePicker
        autoFocus
        open
        variant="borderless"
        style={{ width: "100%" }}
        placeholder={placeholder ?? "请选择日期"}
        value={parsed?.isValid() ? parsed : null}
        onChange={(next) => commit(next ? next.format("YYYY-MM-DD") : "", true)}
      />
    );
  },
};

export class CellWidgetEditor {
  private root: Root | null = null;
  private host: HTMLDivElement | null = null;
  private current: unknown = "";
  private cell: { table: EditableTable; col: number; row: number } | null = null;

  constructor(
    private widget: CellEditorKind,
    private options: FieldOption[] = [],
    private placeholder?: string,
    private align?: "left" | "center" | "right",
  ) {}

  onStart(context: EditContext) {
    const raw = context.value == null ? "" : String(context.value);
    const matched = this.options.find((option) => option.value === raw || option.label === raw);
    this.current = matched?.value ?? (context.value ?? "");
    this.cell =
      context.table && context.col != null && context.row != null
        ? { table: context.table, col: context.col, row: context.row }
        : null;
    ensureEditorStyle();
    const host = document.createElement("div");
    const rect = context.referencePosition?.rect;
    host.className = "cell-widget-editor";
    host.style.position = "absolute";
    host.style.boxSizing = "border-box";
    host.style.zIndex = "20";
    host.style.background = "#e6f4ff";
    if (rect) {
      host.style.left = `${rect.left + 1}px`;
      host.style.top = `${rect.top + 1}px`;
      host.style.width = `${Math.max(rect.width - 2, 0)}px`;
      host.style.height = `${Math.max(rect.height - 2, 0)}px`;
    } else {
      host.style.inset = "1px";
    }
    context.container.appendChild(host);
    this.host = host;
    const root = createRoot(host);
    this.root = root;
    const commit = (value: unknown, close: boolean) => {
      this.current = value ?? "";
      if (!close) {
        return;
      }
      const cell = this.cell;
      if (cell) {
        const next = this.current == null || this.current === "" ? null : String(this.current);
        cell.table.changeCellValue(cell.col, cell.row, next);
      }
      context.endEdit();
      cell?.table.renderWithRecreateCells?.();
    };
    root.render(this.view(commit));
  }

  getValue() {
    return this.current ?? "";
  }

  onEnd() {
    const root = this.root;
    const host = this.host;
    this.root = null;
    this.host = null;
    queueMicrotask(() => {
      root?.unmount();
      host?.remove();
    });
  }

  isEditorElement(target: HTMLElement) {
    return Boolean(
      this.host?.contains(target) ||
        target.closest(".ant-select-dropdown, .ant-dropdown, .ant-picker-dropdown"),
    );
  }

  private view(commit: (value: unknown, close: boolean) => void) {
    const raw = this.current == null ? "" : String(this.current);
    const matched = this.options.find((option) => option.value === raw || option.label === raw);
    return editorViews[this.widget]({
      value: matched?.value ?? raw,
      options: this.options,
      placeholder: this.placeholder,
      align: this.align,
      commit,
      readCurrent: () => this.current,
    });
  }
}
