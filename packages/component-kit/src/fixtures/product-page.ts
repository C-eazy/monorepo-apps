import type { Spec, SpecElement } from "@ai-admin/page-schema";

const sampleIds = {
  page: "6f1c2a40-7b51-4d1e-9a33-1c0a8e5d4b21",
  heading: "a3e8c1d2-4f60-4b8a-9c17-2d6e0b91a704",
  search: "b7d4e9f1-2a85-4c3d-8e60-5f1a9c2b7d38",
  table: "c1a9b3e4-6d72-4f85-a190-8e2c4d7b5a61",
  actions: "d8f2a6c0-1e49-4b73-9d25-3a7c1e8f6b04",
  create: "e5b0c7d1-8a36-4e92-b418-6c3d9f0a2e75",
  gantt: "f4c8d2a6-3b17-4e90-8c54-7a1d5e9b0f26",
} as const;

export const sampleSearchBar = {
  id: sampleIds.search,
  type: "SearchBar",
  props: {
    title: "商品搜索",
    description: "按名称、类目和状态筛选",
    layout: "inline",
    fields: [
      { name: "name", label: "商品名称", type: "input", placeholder: "请输入商品名称" },
      {
        name: "category",
        label: "类目",
        type: "resizeSelect",
        options: [
          { value: "keyboard", label: "键盘", description: "办公外设" },
          { value: "audio", label: "耳机", description: "音频设备" },
        ],
      },
      {
        name: "status",
        label: "状态",
        type: "select",
        options: [
          { value: "on", label: "上架", description: "对用户可见" },
          { value: "off", label: "下架", description: "对用户隐藏" },
        ],
      },
      { name: "createdAt", label: "创建时间", type: "date" },
    ],
  },
  children: [],
} satisfies SpecElement;

export const sampleButton = {
  id: sampleIds.create,
  type: "Button",
  props: {
    title: "新增商品",
    description: "打开新增商品表单",
    action: "create",
  },
  children: [],
} satisfies SpecElement;

export const sampleTable = {
  id: sampleIds.table,
  type: "Table",
  props: {
    title: "商品列表",
    description: "展示商品数据",
    columns: [
      {
        title: "商品信息",
        dataIndex: "product",
        widget: "group",
        children: [
          { title: "商品名称", dataIndex: "name", width: 160, sortable: true, widget: "input", placeholder: "请输入商品名称" },
          {
            title: "类目",
            dataIndex: "category",
            width: 140,
            widget: "resizeSelect",
            options: [
              { value: "keyboard", label: "键盘", description: "办公外设" },
              { value: "audio", label: "耳机", description: "音频设备" },
            ],
          },
        ],
      },
      {
        title: "销售",
        dataIndex: "sales",
        widget: "group",
        children: [
          {
            title: "状态",
            dataIndex: "status",
            width: 120,
            widget: "select",
            options: [
              { value: "on", label: "上架", description: "对用户可见" },
              { value: "off", label: "下架", description: "对用户隐藏" },
            ],
          },
          { title: "创建时间", dataIndex: "createdAt", width: 140, widget: "date" },
          { title: "商品价格", dataIndex: "price", width: 100, align: "right", widget: "input", placeholder: "请输入价格" },
          { title: "上架", dataIndex: "enabled", width: 72, widget: "switch" },
        ],
      },
      { title: "操作", dataIndex: "action", width: 80, widget: "button" },
    ],
    pagination: true,
    showHeader: true,
    rowSelection: "checkbox",
    showIndex: true,
    showSummary: true,
    height: 320,
    hoverColor: "#f5f5f5",
    inlineEdit: true,
  },
  children: [],
} satisfies SpecElement;

export const sampleTableRecords: Record<string, unknown>[] = [
  {
    name: "链宇键盘",
    category: "keyboard",
    status: "on",
    createdAt: "2026-03-01",
    price: 199,
    enabled: true,
    action: "编辑",
  },
  {
    name: "链宇键帽",
    category: "keyboard",
    status: "on",
    createdAt: "2026-03-18",
    price: 49,
    enabled: true,
    action: "编辑",
  },
  {
    name: "链宇鼠标",
    category: "audio",
    status: "off",
    createdAt: "2026-04-12",
    price: 99,
    enabled: false,
    action: "编辑",
  },
];

export const sampleGantt = {
  id: sampleIds.gantt,
  type: "Gantt",
  props: {
    title: "上市计划",
    description: "按任务时间查看进度",
    columns: [
      { title: "任务", dataIndex: "name", width: 180 },
      { title: "开始", dataIndex: "start", width: 110, widget: "date" },
      { title: "结束", dataIndex: "end", width: 110, widget: "date" },
      { title: "进度", dataIndex: "progress", width: 72, align: "right" },
    ],
    startField: "start",
    endField: "end",
    progressField: "progress",
    scale: "day",
    height: 360,
    showProgress: true,
    showToday: true,
  },
  children: [],
} satisfies SpecElement;

export const sampleGanttRecords: Record<string, unknown>[] = [
  {
    id: "launch",
    name: "新品上市",
    start: "2026-12-01",
    end: "2027-01-08",
    progress: 45,
    children: [
      { id: "design", name: "结构设计", start: "2026-12-01", end: "2026-12-10", progress: 100 },
      { id: "mold", name: "模具开发", start: "2026-12-08", end: "2026-12-22", progress: 55 },
      { id: "trial", name: "试产", start: "2026-12-20", end: "2027-01-06", progress: 10 },
      { id: "release", name: "上市", start: "2027-01-08", end: "2027-01-08", progress: 0, type: "milestone" },
    ],
  },
];

export const sampleGanttLinks = [
  { from: "design", to: "mold" },
  { from: "mold", to: "trial" },
  { from: "trial", to: "release" },
];

export const sampleProductPage = {
  root: sampleIds.page,
  elements: {
    [sampleIds.page]: {
      id: sampleIds.page,
      type: "Stack",
      props: { direction: "vertical", align: "start", gap: 16 },
      children: [sampleIds.heading, sampleIds.search, sampleIds.table, sampleIds.actions],
    },
    [sampleIds.heading]: {
      id: sampleIds.heading,
      type: "Heading",
      props: { title: "商品管理", description: "管理商品信息" },
      children: [],
    },
    [sampleIds.search]: sampleSearchBar,
    [sampleIds.table]: sampleTable,
    [sampleIds.actions]: {
      id: sampleIds.actions,
      type: "Stack",
      props: { direction: "horizontal", align: "end", gap: 12 },
      children: [sampleIds.create],
    },
    [sampleIds.create]: sampleButton,
  },
} satisfies Spec;
