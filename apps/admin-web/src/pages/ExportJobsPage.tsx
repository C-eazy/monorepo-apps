import { downloadExportJobFile, subscribeExportEvents, useFeedback, type ExportJobEvent } from "@ai-admin/component-kit";
import { useEffect, useMemo, useRef, useState } from "react";
import { request } from "../api/request";
import { PageStack, SearchPanel, TablePanel, text, useLoader } from "./shared";

type ExportJob = ExportJobEvent & {
  fileSizeKb: number | null;
  durationSeconds: number | null;
  createdBy: string;
  createdByName: string | null;
  lastUpdatedBy: string | null;
  creationDate: string;
  lastUpdateDate: string;
};

type JobPage = { list: ExportJob[]; total: number; page: number; pageSize: number };

const statusLabels: Record<string, string> = {
  pending: "排队",
  running: "运行中",
  success: "成功",
  failed: "失败",
};

const jobsUrl = "/api/exportJobs";

function rangeOf(value: unknown) {
  return Array.isArray(value) ? value.map((item) => String(item ?? "")).filter(Boolean) : [];
}

export function ExportJobsPage() {
  const feedback = useFeedback();
  const [query, setQuery] = useState({
    menuName: "",
    status: "",
    creationDateStart: "",
    creationDateEnd: "",
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const data = useLoader(
    () =>
      request<JobPage>("/api/exportJobs/query", {
        method: "POST",
        body: JSON.stringify({
          page,
          pageSize,
          menuName: query.menuName || undefined,
          status: query.status || undefined,
          creationDateStart: query.creationDateStart || undefined,
          creationDateEnd: query.creationDateEnd || undefined,
        }),
      }),
    { list: [], total: 0, page: 1, pageSize: 10 },
  );

  useEffect(() => {
    void data.reload();
  }, [page, pageSize, query]);

  const reloadRef = useRef(data.reload);
  reloadRef.current = data.reload;

  useEffect(
    () =>
      subscribeExportEvents(jobsUrl, () => {
        void reloadRef.current();
      }),
    [],
  );

  const downloadJob = (record: Record<string, unknown>) => {
    if (typeof record.id !== "number" || record.status !== "success") {
      return;
    }
    void downloadExportJobFile(jobsUrl, { id: record.id, filename: String(record.filename ?? "export.xlsx") }).catch(
      (error: unknown) => {
        feedback.error(error instanceof Error ? error.message : "下载失败");
      },
    );
  };

  const records = useMemo(
    () =>
      data.data.list.map((job) => ({
        ...job,
        fileSizeKb: job.fileSizeKb ?? "",
        statusLabel: statusLabels[job.status] ?? job.status,
        durationSeconds: job.durationSeconds ?? "",
        message: job.message ?? "",
        createdByName: job.createdByName || job.createdBy,
        lastUpdatedBy: job.lastUpdatedBy ?? "",
        actions: job.status === "success" ? "下载" : "",
      })),
    [data.data.list],
  );

  return (
    <PageStack>
      <SearchPanel
        fields={[
          { name: "creationDate", label: "提交时间", type: "date", picker: "range" },
          {
            name: "status",
            label: "状态",
            type: "select",
            options: [
              { value: "pending", label: "排队" },
              { value: "running", label: "运行中" },
              { value: "success", label: "成功" },
              { value: "failed", label: "失败" },
            ],
          },
          { name: "menuName", label: "菜单名称", type: "input" },
        ]}
        onSearch={(values) => {
          const range = rangeOf(values.creationDate);
          setQuery({
            menuName: text(values.menuName),
            status: text(values.status),
            creationDateStart: range[0] ? `${range[0]} 00:00:00` : "",
            creationDateEnd: range[1] ? `${range[1]} 23:59:59` : "",
          });
          setPage(1);
        }}
      />
      <TablePanel
        title="我的导出"
        columns={[
          { title: "菜单", dataIndex: "menuName", width: 140 },
          { title: "附件名称", dataIndex: "filename", width: 260, widget: "link" },
          { title: "附件大小(KB)", dataIndex: "fileSizeKb", width: 120 },
          { title: "状态", dataIndex: "statusLabel", width: 90 },
          { title: "运行时长(秒)", dataIndex: "durationSeconds", width: 120 },
          { title: "运行信息", dataIndex: "message", width: 160 },
          { title: "提交人", dataIndex: "createdByName", width: 120 },
          { title: "创建人", dataIndex: "createdBy", width: 140 },
          { title: "创建时间", dataIndex: "creationDate", width: 180 },
          { title: "最后更新人", dataIndex: "lastUpdatedBy", width: 140 },
          { title: "最后更新时间", dataIndex: "lastUpdateDate", width: 180 },
          { title: "操作", dataIndex: "actions", widget: "link", width: 90, fixed: "right" },
        ]}
        records={records}
        loading={data.loading}
        pagination
        page={page}
        pageSize={pageSize}
        total={data.data.total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        onRefresh={() => data.reload()}
        onAction={(label, record) => {
          if (label === "下载") {
            downloadJob(record);
          }
        }}
        onCellClick={(cell) => {
          if (cell.field === "filename" && cell.record) {
            downloadJob(cell.record);
          }
        }}
      />
    </PageStack>
  );
}
