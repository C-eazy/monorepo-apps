import type { ComponentType } from "@ai-admin/page-schema";

export const materialLabel: Record<ComponentType, string> = {
  Stack: "层叠",
  Row: "横向",
  Column: "纵向",
  Grid: "栅格",
  Card: "卡片",
  Split: "分栏",
  Dialog: "弹窗",
  Tabs: "页签",
  Tab: "页签页",
  Service: "服务",
  Heading: "标题",
  Button: "按钮",
  Toolbar: "工具栏",
  SearchBar: "搜索",
  Form: "表单",
  Table: "表格",
  TreeTable: "树表格",
  Gantt: "甘特",
};

export function MaterialIcon({
  type,
  size = 20,
}: {
  type: ComponentType;
  size?: number;
}) {
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;

  switch (type) {
    case "Stack":
      return (
        <svg {...props}>
          <rect x="6" y="4" width="12" height="6" rx="1" />
          <rect x="6" y="14" width="12" height="6" rx="1" />
        </svg>
      );
    case "Row":
      return (
        <svg {...props}>
          <rect x="3" y="7" width="5" height="10" rx="1" />
          <rect x="10" y="7" width="4" height="10" rx="1" />
          <rect x="16" y="7" width="5" height="10" rx="1" />
        </svg>
      );
    case "Column":
      return (
        <svg {...props}>
          <rect x="7" y="3" width="10" height="5" rx="1" />
          <rect x="7" y="10" width="10" height="4" rx="1" />
          <rect x="7" y="16" width="10" height="5" rx="1" />
        </svg>
      );
    case "Grid":
      return (
        <svg {...props}>
          <rect x="4" y="4" width="7" height="7" rx="1" />
          <rect x="13" y="4" width="7" height="7" rx="1" />
          <rect x="4" y="13" width="7" height="7" rx="1" />
          <rect x="13" y="13" width="7" height="7" rx="1" />
        </svg>
      );
    case "Card":
      return (
        <svg {...props}>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M4 9h16" />
        </svg>
      );
    case "Split":
      return (
        <svg {...props}>
          <rect x="4" y="3" width="16" height="18" rx="1" />
          <path d="M4 12h16" />
        </svg>
      );
    case "Dialog":
      return (
        <svg {...props}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M3 9h18" />
        </svg>
      );
    case "Tabs":
      return (
        <svg {...props}>
          <path d="M4 7h6v3H4zM12 8h8" />
          <path d="M4 10h16v10H4z" />
        </svg>
      );
    case "Tab":
      return (
        <svg {...props}>
          <path d="M4 7h8v3H4z" />
          <path d="M4 10h16v10H4z" />
        </svg>
      );
    case "Service":
      return (
        <svg {...props}>
          <ellipse cx="12" cy="6" rx="7" ry="3" />
          <path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
          <path d="M5 10c0 1.7 3.1 3 7 3s7-1.3 7-3" />
        </svg>
      );
    case "Heading":
      return (
        <svg {...props}>
          <path d="M6 5v14M18 5v14M6 12h12" />
        </svg>
      );
    case "Button":
      return (
        <svg {...props}>
          <rect x="3" y="7" width="18" height="10" rx="5" />
        </svg>
      );
    case "Toolbar":
      return (
        <svg {...props}>
          <rect x="3" y="8" width="18" height="8" rx="1" />
          <path d="M6 12h4M14 12h4" />
        </svg>
      );
    case "SearchBar":
      return (
        <svg {...props}>
          <circle cx="11" cy="11" r="5" />
          <path d="M15.5 15.5 20 20" />
        </svg>
      );
    case "Form":
      return (
        <svg {...props}>
          <path d="M4 6h5M4 13h5" />
          <rect x="11" y="4" width="9" height="4" rx="1" />
          <rect x="11" y="11" width="9" height="4" rx="1" />
          <path d="M14 19h6" />
        </svg>
      );
    case "Table":
      return (
        <svg {...props}>
          <rect x="4" y="5" width="16" height="14" rx="1" />
          <path d="M4 10h16M4 15h16M10 5v14" />
        </svg>
      );
    case "TreeTable":
      return (
        <svg {...props}>
          <path d="M6 5v14" />
          <path d="M6 8h5M6 13h8M6 18h6" />
          <path d="M14 8h4M17 13h3M15 18h4" />
        </svg>
      );
    case "Gantt":
      return (
        <svg {...props}>
          <path d="M4 7h6M4 12h10M4 17h8" />
          <path d="M14 6h6M12 11h8M15 16h5" />
        </svg>
      );
  }
}
