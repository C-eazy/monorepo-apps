import {
  downloadExportJobFile,
  downloadImportJobFile,
  subscribeExportEvents,
  subscribeImportEvents,
  type ExportJobEvent,
  type ImportJobEvent,
} from "@ai-admin/component-kit";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

type Notice = {
  key: string;
  kind: "export" | "import";
  id: number;
  status: string;
  title: string;
  detail: string;
  filename: string;
  hasErrorFile: boolean;
};

const statusText: Record<string, string> = {
  pending: "排队中",
  running: "处理中",
  success: "已完成",
  failed: "失败",
};

const statusColor: Record<string, string> = {
  pending: "#8c8c8c",
  running: "#1677ff",
  success: "#52c41a",
  failed: "#ff4d4f",
};

const exportJobsUrl = "/api/exportJobs";
const importJobsUrl = "/api/importJobs";

function exportNotice(job: ExportJobEvent): Notice {
  return {
    key: `export-${job.id}`,
    kind: "export",
    id: job.id,
    status: job.status,
    title: `${job.menuName || "导出"}${statusText[job.status] ?? job.status}`,
    detail: job.status === "failed" ? job.message || "导出失败" : job.filename,
    filename: job.filename,
    hasErrorFile: false,
  };
}

function importNotice(job: ImportJobEvent): Notice {
  return {
    key: `import-${job.id}`,
    kind: "import",
    id: job.id,
    status: job.status,
    title: `${job.menuName || "导入"}${statusText[job.status] ?? job.status}`,
    detail: job.message || job.filename,
    filename: job.filename,
    hasErrorFile: job.hasErrorFile,
  };
}

/** 右下角的任务通知。同一个任务的后续推送会更新原来的通知，完成或失败后自动收起。 */
export function JobNotices() {
  const navigate = useNavigate();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const timers = new Map<string, number>();
    const push = (notice: Notice) => {
      setNotices((current) => [...current.filter((item) => item.key !== notice.key), notice].slice(-4));
      const previous = timers.get(notice.key);
      if (previous) {
        window.clearTimeout(previous);
        timers.delete(notice.key);
      }
      if (notice.status === "success" || (notice.status === "failed" && !notice.hasErrorFile)) {
        timers.set(
          notice.key,
          window.setTimeout(() => {
            timers.delete(notice.key);
            setNotices((current) => current.filter((item) => item.key !== notice.key));
          }, 8000),
        );
      }
    };
    const stopExport = subscribeExportEvents(exportJobsUrl, (job) => push(exportNotice(job)));
    const stopImport = subscribeImportEvents(importJobsUrl, (job) => push(importNotice(job)));
    return () => {
      stopExport();
      stopImport();
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  if (notices.length === 0) {
    return null;
  }

  const close = (key: string) => setNotices((current) => current.filter((item) => item.key !== key));

  const download = (notice: Notice, kind: "file" | "errorFile") => {
    setError("");
    const task =
      notice.kind === "export"
        ? downloadExportJobFile(exportJobsUrl, { id: notice.id, filename: notice.filename })
        : downloadImportJobFile(
            importJobsUrl,
            notice.id,
            kind,
            kind === "errorFile" ? `${notice.filename.replace(/\.(xlsx|csv)$/i, "")}_错误.xlsx` : notice.filename,
          );
    task.catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "下载失败"));
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-[320px] flex-col gap-2">
      {error ? <div className="rounded-lg bg-[#fff2f0] px-3 py-2 text-[12px] text-[#ff4d4f] shadow">{error}</div> : null}
      {notices.map((notice) => (
        <div key={notice.key} className="rounded-lg border border-[#e6ebf2] bg-white px-3 py-2.5 shadow-lg">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-medium text-[#1f2937]">
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: statusColor[notice.status] ?? "#8c8c8c" }} />
              {notice.kind === "export" ? "导出" : "导入"}·{notice.title}
            </div>
            <button type="button" className="text-[12px] text-[#8c8c8c]" onClick={() => close(notice.key)}>
              关闭
            </button>
          </div>
          <div className="mt-1 break-all text-[12px] text-[#4b5563]">{notice.detail}</div>
          <div className="mt-2 flex gap-3 text-[12px]">
            {notice.kind === "export" && notice.status === "success" ? (
              <button type="button" className="text-[#1677ff]" onClick={() => download(notice, "file")}>
                下载文件
              </button>
            ) : null}
            {notice.kind === "import" && notice.hasErrorFile ? (
              <button type="button" className="text-[#1677ff]" onClick={() => download(notice, "errorFile")}>
                下载错误文件
              </button>
            ) : null}
            <button
              type="button"
              className="text-[#1677ff]"
              onClick={() => navigate(notice.kind === "export" ? "/exports" : "/imports")}
            >
              {notice.kind === "export" ? "我的导出" : "我的导入"}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
