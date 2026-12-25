import { downloadImportJobFile, subscribeImportEvents, useFeedback, type ImportJobEvent } from "@ai-admin/component-kit";
import { useEffect, useMemo, useRef, useState } from "react";
import { request } from "../api/request";
import { PageStack, SearchPanel, TablePanel, text, useLoader } from "./shared";

type ImportJob = ImportJobEvent & {
  fileSizeKb: number | null;
  durationSeconds: number | null;
  createdBy: string;
  createdByName: string | null;
  lastUpdatedBy: string | null;
  creationDate: string;
  lastUpdateDate: string;
};

type JobPage = { list: ImportJob[]; total: number; page: number; pageSize: number };

const statusLabels: Record<string, string> = {
  pending: "排队",
  running: "运行中",
  success: "成功",
  failed: "失败",
};

const jobsUrl = "/api/importJobs";

function rangeOf(value: unknown) {
  return Array.isArray(value) ? value.map((item) => String(item ?? "")).filter(Boolean) : [];
}

function countText(value: number | null) {
  return value == null ? "" : value;
}

export function ImportJobsPage() {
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
      request<JobPage>("/api/importJobs/query", {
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
      subscribeImportEvents(jobsUrl, () => {
        void reloadRef.current();
      }),
    [],
  );

  const download = (record: Record<string, unknown>, kind: "file" | "errorFile") => {
    if (typeof record.id !== "number") {
      return;
    }
    const filename = String(record.filename ?? "import.xlsx");
    void downloadImportJobFile(
      jobsUrl,
      record.id,
      kind,
      kind === "errorFile" ? `${filename.replace(/\.(xlsx|csv)$/i, "")}_错误.xlsx` : filename,
    ).catch((error: unknown) => {
      feedback.error(error instanceof Error ? error.message : "下载失败");
    });
  };

  const records = useMemo(
    () =>
      data.data.list.map((job) => ({
        ...job,
        fileSizeKb: job.fileSizeKb ?? "",
        statusLabel: statusLabels[job.status] ?? job.status,
        totalCount: countText(job.totalCount),
        createdCount: countText(job.createdCount),
        updatedCount: countText(job.updatedCount),
        failedCount: countText(job.failedCount),
        durationSeconds: job.durationSeconds ?? "",
        message: job.message ?? "",
        createdByName: job.createdByName || job.createdBy,
        lastUpdatedBy: job.lastUpdatedBy ?? "",
        actions: job.hasErrorFile ? "错误文件" : "",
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
        title="我的导入"
        columns={[
          { title: "菜单", dataIndex: "menuName", width: 140 },
          { title: "文件名称", dataIndex: "filename", width: 260, widget: "link" },
          { title: "文件大小(KB)", dataIndex: "fileSizeKb", width: 120 },
          { title: "状态", dataIndex: "statusLabel", width: 90 },
          { title: "总行数", dataIndex: "totalCount", width: 90 },
          { title: "新增", dataIndex: "createdCount", width: 80 },
          { title: "更新", dataIndex: "updatedCount", width: 80 },
          { title: "失败行", dataIndex: "failedCount", width: 90 },
          { title: "运行时长(秒)", dataIndex: "durationSeconds", width: 120 },
          { title: "运行信息", dataIndex: "message", width: 220 },
          { title: "提交人", dataIndex: "createdByName", width: 120 },
          { title: "创建时间", dataIndex: "creationDate", width: 180 },
          { title: "最后更新时间", dataIndex: "lastUpdateDate", width: 180 },
          { title: "操作", dataIndex: "actions", widget: "link", width: 100, fixed: "right" },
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
          if (label === "错误文件") {
            download(record, "errorFile");
          }
        }}
        onCellClick={(cell) => {
          if (cell.field === "filename" && cell.record) {
            download(cell.record, "file");
          }
        }}
      />
    </PageStack>
  );
}
