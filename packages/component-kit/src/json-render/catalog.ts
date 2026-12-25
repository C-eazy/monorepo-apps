import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";
import {
  ButtonPropsSchema,
  CardPropsSchema,
  SplitPropsSchema,
  DialogPropsSchema,
  FlowPropsSchema,
  FormPropsSchema,
  GanttPropsSchema,
  GridPropsSchema,
  HeadingPropsSchema,
  PageSourceSchema,
  SearchBarPropsSchema,
  StackPropsSchema,
  TabPropsSchema,
  TablePropsSchema,
  TabsPropsSchema,
  ToolbarPropsSchema,
  TreeTablePropsSchema,
} from "@ai-admin/page-schema";
import { z } from "zod";

const nodeId = { id: z.string().min(1) };

export const catalog = defineCatalog(schema, {
  components: {
    Stack: {
      props: StackPropsSchema.extend(nodeId),
      slots: ["default"],
      description: "层叠布局。direction 决定横排或竖排。",
    },
    Row: {
      props: FlowPropsSchema.extend(nodeId),
      slots: ["default"],
      description: "横向布局。子节点从左到右排列。",
    },
    Column: {
      props: FlowPropsSchema.extend(nodeId),
      slots: ["default"],
      description: "纵向布局。子节点从上到下排列。",
    },
    Grid: {
      props: GridPropsSchema.extend(nodeId),
      slots: ["default"],
      description: "栅格布局。columns 决定一行放几列。",
    },
    Card: {
      props: CardPropsSchema.extend(nodeId),
      slots: ["default"],
      description: "卡片容器。title 是卡片标题，内部可放其他组件。",
    },
    Split: {
      props: SplitPropsSchema.extend(nodeId),
      slots: ["default"],
      description: "双面板分栏。direction 为 vertical 时上下分栏，horizontal 时左右分栏。ratio 是第一块占比。",
    },
    Dialog: {
      props: DialogPropsSchema.extend(nodeId),
      slots: ["default"],
      description: "弹窗。title 是标题，width 是宽度。",
    },
    Tabs: {
      props: TabsPropsSchema.extend(nodeId),
      slots: ["default"],
      description: "页签容器。每个子节点是一个页签。",
    },
    Tab: {
      props: TabPropsSchema.extend(nodeId),
      slots: ["default"],
      description: "页签页。title 是页签上的文字。",
    },
    Service: {
      props: PageSourceSchema.extend(nodeId),
      slots: ["default"],
      description: "区域公共数据。页面出现时请求，供这块区域里的后续事件使用。",
    },
    Heading: {
      props: HeadingPropsSchema.extend(nodeId),
      description: "页面标题。title 是主标题，description 是说明。",
    },
    Button: {
      props: ButtonPropsSchema.extend(nodeId),
      description: "操作按钮。title 是按钮文字，description 是说明，action 是动作标识。variant 为 primary、default 或 link。",
    },
    Toolbar: {
      props: ToolbarPropsSchema.extend(nodeId),
      slots: ["default"],
      description: "表格工具栏。放在表格标题行左侧，子节点是按钮。",
    },
    SearchBar: {
      props: SearchBarPropsSchema.extend(nodeId),
      description: "搜索栏。字段可以是输入、选择、双列选择或日期。",
    },
    Form: {
      props: FormPropsSchema.extend(nodeId),
      description: "表单。用来新增和编辑一条数据，通常放在弹窗里。",
    },
    Table: {
      props: TablePropsSchema.extend(nodeId),
      slots: ["default"],
      description: "画布表格。source 是这张表自己的列表接口。",
    },
    TreeTable: {
      props: TreeTablePropsSchema.extend(nodeId),
      slots: ["default"],
      description: "树表格。treeField 是展开列，parentField 用来把平铺列表收成树。",
    },
    Gantt: {
      props: GanttPropsSchema.extend(nodeId),
      description: "甘特图。左侧任务表的列与表格相同。",
    },
  },
  actions: {},
});
