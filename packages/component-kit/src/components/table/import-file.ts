export type ImportJobEvent = {
  id: number;
  status: string;
  filename: string;
  message: string | null;
  menuName: string;
  totalCount: number | null;
  createdCount: number | null;
  updatedCount: number | null;
  failedCount: number | null;
  hasErrorFile: boolean;
};

function apiRootOf(url: string) {
  const [path] = url.trim().split("?");
  return path
    .replace(/\/importJobs(?:\/.*)?$/i, "")
    .replace(/\/[^/]+\/(?:query|import)\/?$/i, "");
}

export function importJobsUrlOf(importUrl: string) {
  const root = apiRootOf(importUrl);
  return root ? `${root}/importJobs` : "";
}

export function importUrlOf(sourceUrl: string) {
  const trimmed = sourceUrl.trim();
  if (!trimmed) {
    return "";
  }
  const [path, search = ""] = trimmed.split("?");
  const base = path.replace(/\/$/, "").replace(/\/query$/i, "");
  return `${base}/import${search ? `?${search}` : ""}`;
}

export function configuredImportUrlOf(importUrl: string | undefined, sourceUrl: string) {
  const configured = importUrl?.trim() ?? "";
  if (configured) {
    return configured;
  }
  return /\/query\/?(?:\?|$)/i.test(sourceUrl.trim()) ? importUrlOf(sourceUrl) : "";
}

async function readJson<T>(response: Response) {
  const payload = (await response.json().catch(() => null)) as { code?: number; msg?: string; data?: T } | T | null;
  if (!response.ok) {
    const message = payload && typeof payload === "object" && "msg" in payload ? payload.msg : "";
    throw new Error(message || `请求失败：${response.status}`);
  }
  if (payload && typeof payload === "object" && "code" in payload) {
    if (payload.code !== 0) {
      throw new Error(payload.msg || "请求失败");
    }
    return payload.data as T;
  }
  return payload as T;
}

type ImportWaiter = {
  jobId: number;
  resolve: (job: ImportJobEvent) => void;
  reject: (error: Error) => void;
  timer: number;
};

type ImportHub = {
  ready: Promise<void>;
  latest: Map<number, ImportJobEvent>;
  waiters: Set<ImportWaiter>;
  listeners: Set<(job: ImportJobEvent) => void>;
};

const importHubs = new Map<string, ImportHub>();

function settleWaiters(hub: ImportHub, job: ImportJobEvent) {
  if (job.status !== "success" && job.status !== "failed") {
    return;
  }
  for (const waiter of [...hub.waiters]) {
    if (waiter.jobId !== job.id) {
      continue;
    }
    hub.waiters.delete(waiter);
    window.clearTimeout(waiter.timer);
    if (job.status === "failed") {
      waiter.reject(new Error(job.message || "导入失败"));
      continue;
    }
    waiter.resolve(job);
  }
}

export function connectImportEvents(jobsUrl: string) {
  const existing = importHubs.get(jobsUrl);
  if (existing) {
    return existing.ready;
  }
  const hub: ImportHub = {
    ready: Promise.resolve(),
    latest: new Map(),
    waiters: new Set(),
    listeners: new Set(),
  };
  hub.ready = new Promise<void>((resolve, reject) => {
    const source = new EventSource(`${jobsUrl}/events`, { withCredentials: true });
    let opened = false;
    source.addEventListener("import", (event) => {
      try {
        const job = JSON.parse((event as MessageEvent<string>).data) as ImportJobEvent;
        hub.latest.set(job.id, job);
        settleWaiters(hub, job);
        for (const listener of hub.listeners) {
          listener(job);
        }
      } catch {
        // 推送内容不是任务状态时继续等下一条
      }
    });
    source.onopen = () => {
      if (opened) {
        return;
      }
      opened = true;
      resolve();
    };
    source.onerror = () => {
      if (opened) {
        return;
      }
      source.close();
      importHubs.delete(jobsUrl);
      reject(new Error("导入推送连接失败"));
    };
  });
  importHubs.set(jobsUrl, hub);
  return hub.ready;
}

export function subscribeImportEvents(jobsUrl: string, listener: (job: ImportJobEvent) => void) {
  void connectImportEvents(jobsUrl);
  const hub = importHubs.get(jobsUrl);
  hub?.listeners.add(listener);
  return () => {
    hub?.listeners.delete(listener);
  };
}

export async function waitForImportJob(jobsUrl: string, jobId: number, timeoutMs = 5 * 60 * 1000) {
  await connectImportEvents(jobsUrl);
  const hub = importHubs.get(jobsUrl);
  if (!hub) {
    throw new Error("导入推送连接失败");
  }
  const matched = hub.latest.get(jobId);
  if (matched && (matched.status === "success" || matched.status === "failed")) {
    if (matched.status === "failed") {
      throw new Error(matched.message || "导入失败");
    }
    return matched;
  }
  return new Promise<ImportJobEvent>((resolve, reject) => {
    const waiter: ImportWaiter = {
      jobId,
      resolve,
      reject,
      timer: window.setTimeout(() => {
        hub.waiters.delete(waiter);
        reject(new Error("导入超时，请到我的导入查看"));
      }, timeoutMs),
    };
    hub.waiters.add(waiter);
  });
}

export function pickImportFile() {
  return new Promise<File | null>((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv";
    input.style.display = "none";
    const finish = (file: File | null) => {
      input.remove();
      resolve(file);
    };
    input.addEventListener("change", () => finish(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => finish(null));
    document.body.appendChild(input);
    input.click();
  });
}

export async function downloadImportJobFile(jobsUrl: string, jobId: number, kind: "file" | "errorFile", filename: string) {
  const response = await fetch(`${jobsUrl}/${jobId}/${kind}`, { credentials: "include" });
  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok || contentType.includes("application/json")) {
    const payload = (await response.json().catch(() => null)) as { msg?: string } | null;
    throw new Error(payload?.msg || `下载失败：${response.status}`);
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** 用 multipart/form-data 上传文件，不手动设置 Content-Type，让浏览器带上 boundary。 */
export async function uploadImportFile(options: {
  url: string;
  method?: string;
  file: File;
  columns: Array<{ field: string; title: string }>;
  menuName?: string;
}) {
  const jobsUrl = importJobsUrlOf(options.url);
  if (!jobsUrl) {
    throw new Error("当前表格没有导入任务接口");
  }
  await connectImportEvents(jobsUrl);
  const form = new FormData();
  form.append("file", options.file, options.file.name);
  form.append("columns", JSON.stringify(options.columns));
  if (options.menuName) {
    form.append("menuName", options.menuName);
  }
  const response = await fetch(options.url, {
    method: options.method?.trim() || "POST",
    credentials: "include",
    body: form,
  });
  const job = await readJson<ImportJobEvent>(response);
  if (!job?.id) {
    throw new Error("导入任务没有创建成功");
  }
  return waitForImportJob(jobsUrl, job.id);
}
