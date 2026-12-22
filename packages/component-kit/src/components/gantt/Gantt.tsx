import type { GanttProps, TableColumn } from "@ai-admin/page-schema";
import type { ColumnsDefine } from "@visactor/vtable";
import { Gantt as VGantt, TYPES, type GanttConstructorOptions } from "@visactor/vtable-gantt";
import { Empty, Typography } from "antd";
import dayjs from "dayjs";
import { useEffect, useMemo, useRef } from "react";
import { usePageDataContext, usePageState } from "../page/page-data";
import { canvasTableTheme } from "../table/canvas-table-theme";
import { mapColumns, type CanvasColumn, type FormatterPage } from "../table/canvas-table-columns";

export type GanttLink = {
  type?: "finish_to_start" | "start_to_start" | "finish_to_finish" | "start_to_finish";
  from: string | number;
  to: string | number;
};

const dependencyType = {
  finish_to_start: TYPES.DependencyType.FinishToStart,
  start_to_start: TYPES.DependencyType.StartToStart,
  finish_to_finish: TYPES.DependencyType.FinishToFinish,
  start_to_finish: TYPES.DependencyType.StartToFinish,
} as const;

const headerStyle = {
  fontSize: 12,
  fontWeight: "bold" as const,
  color: "rgba(0, 0, 0, 0.88)",
  textAlign: "center" as const,
  textBaseline: "middle" as const,
  backgroundColor: "#fafafa",
};

function markTree(columns: CanvasColumn[]): CanvasColumn[] {
  let marked = false;
  const visit = (items: CanvasColumn[]): CanvasColumn[] =>
    items.map((column) => {
      if (column.columns?.length) {
        return { ...column, columns: visit(column.columns) };
      }
      if (marked) {
        return column;
      }
      marked = true;
      return { ...column, tree: true };
    });
  return visit(columns);
}

function collectDates(records: Record<string, unknown>[], startField: string, endField: string, dates: dayjs.Dayjs[]) {
  records.forEach((record) => {
    const start = dayjs(record[startField] as string);
    const end = dayjs(record[endField] as string);
    if (start.isValid()) {
      dates.push(start);
    }
    if (end.isValid()) {
      dates.push(end);
    }
    if (Array.isArray(record.children)) {
      collectDates(record.children as Record<string, unknown>[], startField, endField, dates);
    }
  });
}

function timeline(scale: GanttProps["scale"]) {
  if (scale === "month") {
    return {
      colWidth: 80,
      scales: [
        {
          unit: "year" as const,
          step: 1,
          style: headerStyle,
          format: (date: { startDate: Date }) => `${date.startDate.getFullYear()}年`,
        },
        {
          unit: "month" as const,
          step: 1,
          style: headerStyle,
          format: (date: { startDate: Date }) => `${date.startDate.getMonth() + 1}月`,
        },
      ],
    };
  }
  if (scale === "week") {
    return {
      colWidth: 72,
      scales: [
        {
          unit: "month" as const,
          step: 1,
          style: headerStyle,
          format: (date: { startDate: Date }) => `${date.startDate.getFullYear()}年${date.startDate.getMonth() + 1}月`,
        },
        {
          unit: "week" as const,
          step: 1,
          startOfWeek: "monday" as const,
          style: headerStyle,
          format: (date: { startDate: Date }) => `${date.startDate.getMonth() + 1}/${date.startDate.getDate()}`,
        },
      ],
    };
  }
  return {
    colWidth: 40,
    scales: [
      {
        unit: "month" as const,
        step: 1,
        style: headerStyle,
        format: (date: { startDate: Date }) => `${date.startDate.getFullYear()}年${date.startDate.getMonth() + 1}月`,
      },
      {
        unit: "day" as const,
        step: 1,
        style: headerStyle,
        format: (date: { startDate: Date }) => String(date.startDate.getDate()),
      },
    ],
  };
}

function buildOption(
  props: GanttProps,
  records: Record<string, unknown>[],
  links: GanttLink[],
  page: FormatterPage,
): GanttConstructorOptions {
  const startField = props.startField || "start";
  const endField = props.endField || "end";
  const progressField = props.progressField || "progress";
  const dates: dayjs.Dayjs[] = [];
  collectDates(records, startField, endField, dates);
  const min = dates.length ? dates.reduce((left, right) => (left.isBefore(right) ? left : right)) : dayjs();
  const max = dates.length ? dates.reduce((left, right) => (left.isAfter(right) ? left : right)) : dayjs().add(30, "day");
  const pad = props.scale === "month" ? "month" : props.scale === "week" ? "week" : "day";
  const padAmount = props.scale === "day" ? 2 : 1;
  const minDate = min.subtract(padAmount, pad).format("YYYY-MM-DD");
  const maxDate = max.add(padAmount, pad).format("YYYY-MM-DD");
  const today = dayjs().format("YYYY-MM-DD");
  const layout = mapColumns(props.columns as TableColumn[], "none", [], page);
  const labelField = layout.fields.find((field) => field && field !== "__selection") ?? "name";
  const scale = timeline(props.scale);
  const line = { lineColor: "#f0f0f0", lineWidth: 1 };
  return {
    records,
    taskKeyField: "id",
    dateFormat: "yyyy-mm-dd",
    minDate,
    maxDate,
    rowHeight: 36,
    headerRowHeight: 36,
    overscrollBehavior: "none",
    underlayBackgroundColor: "#ffffff",
    taskListTable: {
      columns: markTree(layout.columns as CanvasColumn[]) as ColumnsDefine,
      tableWidth: props.tableWidth ?? "auto",
      minTableWidth: 240,
      maxTableWidth: 720,
      theme: canvasTableTheme,
      hover: { highlightMode: "row" },
      select: { highlightMode: "row" },
    },
    timelineHeader: {
      colWidth: scale.colWidth,
      backgroundColor: "#fafafa",
      horizontalLine: line,
      verticalLine: line,
      scales: scale.scales,
    },
    taskBar: {
      startDateField: startField,
      endDateField: endField,
      progressField: props.showProgress === false ? undefined : progressField,
      labelText: `{${labelField}}`,
      moveable: true,
      resizable: true,
      progressAdjustable: props.showProgress !== false,
      barStyle: {
        barColor: "#91caff",
        completedBarColor: "#1677ff",
        width: 18,
        cornerRadius: 4,
      },
      projectStyle: {
        barColor: "#bae0ff",
        completedBarColor: "#1677ff",
        width: 18,
        cornerRadius: 4,
      },
      milestoneStyle: {
        fillColor: "#1677ff",
        width: 14,
      },
      labelTextStyle: {
        fontSize: 12,
        color: "rgba(0, 0, 0, 0.88)",
        orient: "right",
        textAlign: "left",
      },
    },
    grid: {
      verticalLine: line,
      horizontalLine: line,
    },
    frame: {
      outerFrameStyle: { borderColor: "#f0f0f0", borderLineWidth: 1 },
      verticalSplitLine: { lineColor: "#d9d9d9", lineWidth: 1 },
      verticalSplitLineMoveable: true,
    },
    markLine:
      props.showToday === false || today < minDate || today > maxDate
        ? undefined
        : [
            {
              date: today,
              content: "今天",
              position: "middle",
              style: { lineColor: "#1677ff", lineWidth: 1 },
              contentStyle: { color: "#1677ff", fontSize: 12, backgroundColor: "#e6f4ff" },
            },
          ],
    dependency: links.length
      ? {
          links: links.map((link) => ({
            type: dependencyType[link.type ?? "finish_to_start"],
            linkedFromTaskKey: link.from,
            linkedToTaskKey: link.to,
          })),
          linkCreatable: false,
          linkDeletable: false,
          linkLineStyle: { lineColor: "#8c8c8c", lineWidth: 1 },
        }
      : undefined,
  };
}

export function Gantt({
  props,
  records = [],
  links = [],
}: {
  props: GanttProps;
  records?: Record<string, unknown>[];
  links?: GanttLink[];
}) {
  const data = usePageDataContext();
  const state = usePageState();
  const formatterPage = useMemo(
    () => ({ state, records, total: records.length, query: data.query, source: data.source }),
    [data.query, data.source, records, state],
  );
  const hostRef = useRef<HTMLDivElement>(null);
  const height = Math.round(props.height ?? 420);
  const option = useMemo(
    () => buildOption(props, records, links, formatterPage),
    [formatterPage, links, props, records],
  );

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    let gantt: VGantt | null = null;
    const mount = () => {
      if (gantt || host.clientWidth < 1 || host.clientHeight < 1) {
        return;
      }
      gantt = new VGantt(host, option);
      gantt.taskListTableInstance?.expandAllTreeNode();
    };
    mount();
    const observer = new ResizeObserver(() => {
      mount();
    });
    observer.observe(host);
    return () => {
      observer.disconnect();
      gantt?.release();
    };
  }, [option]);

  return (
    <div style={{ width: "100%" }}>
      <Typography.Text strong>{props.title}</Typography.Text>
      {props.description ? (
        <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>
          {props.description}
        </Typography.Paragraph>
      ) : null}
      <div style={{ position: "relative", width: "100%", height }}>
        <div ref={hostRef} style={{ position: "absolute", inset: 0 }} />
        {records.length === 0 ? (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              pointerEvents: "none",
            }}
          >
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无任务" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
