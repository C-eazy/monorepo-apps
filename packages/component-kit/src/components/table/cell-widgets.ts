import type { TableColumn } from "@ai-admin/page-schema";

export type CellEditorKind = "input" | "select" | "resizeSelect" | "date";

type CellWidgetName = Exclude<NonNullable<TableColumn["widget"]>, "group">;

type CellWidgetStyle = {
  color?: string;
  bgColor?: string;
  buttonStyle?: {
    buttonColor?: string;
    buttonBorderColor?: string;
    buttonLineWidth?: number;
    buttonBorderRadius?: number;
    buttonHoverColor?: string;
    buttonHoverBorderColor?: string;
    buttonTextHoverColor?: string;
    buttonPadding?: number;
  };
};

export type CellWidgetSpec = {
  cellType?: "link" | "button" | "switch";
  link?: boolean;
  checked?: boolean;
  filterOptIn?: boolean;
  format?: "options" | "date";
  summary?: "blank";
  align?: "center";
  editor?: CellEditorKind;
  style?: CellWidgetStyle;
};

const linkStyle: CellWidgetStyle = { color: "#1677ff" };

const buttonStyle: CellWidgetStyle = {
  color: "#1677ff",
  buttonStyle: {
    buttonColor: "transparent",
    buttonBorderColor: "transparent",
    buttonLineWidth: 0,
    buttonBorderRadius: 0,
    buttonHoverColor: "#f0f7ff",
    buttonHoverBorderColor: "transparent",
    buttonTextHoverColor: "#4096ff",
    buttonPadding: 2,
  },
};

const tagStyle: CellWidgetStyle = { color: "#1677ff", bgColor: "#e6f4ff" };

export const cellWidgets: Record<CellWidgetName, CellWidgetSpec> = {
  text: {},
  link: { cellType: "link", link: true, style: linkStyle },
  button: { cellType: "button", filterOptIn: true, align: "center", style: buttonStyle },
  switch: { cellType: "switch", checked: true },
  tag: { align: "center", style: tagStyle },
  input: { editor: "input" },
  select: { editor: "select", format: "options" },
  resizeSelect: { editor: "resizeSelect", format: "options" },
  date: { editor: "date", format: "date", summary: "blank" },
};

export function cellWidget(widget: TableColumn["widget"]): CellWidgetSpec {
  if (!widget || widget === "group") {
    return cellWidgets.text;
  }
  return cellWidgets[widget] ?? cellWidgets.text;
}
