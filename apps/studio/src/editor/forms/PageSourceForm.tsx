import type { PageSource } from "@ai-admin/page-schema";
import { useState, type ReactNode } from "react";
import type { BizApi, BizApiUsage } from "../../api/biz-apis";
import { previewApi, type ApiPreviewResult } from "../../api/preview-api";
import { Dialog, DialogButton } from "../../ui/dialog";
import { ApiPreview } from "./ApiPreview";
import { ApiSelect } from "./ApiSelect";

export function PageSourceForm({
  value,
  onChange,
  hint = "页面公共数据。页面出现时请求，结果按对象保存，事件里用 page.sources.page.data 读取。表格列表请在表格上单独配置。",
  usage = "source",
}: {
  value: PageSource | undefined;
  onChange: (value: PageSource) => void;
  hint?: string;
  usage?: BizApiUsage;
}) {
  const source = value ?? { url: "" };
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[11px] leading-4 text-[#8c8c8c]">{hint}</p>
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_28px] items-center gap-2">
        <span className="text-xs text-[#595959]">接口</span>
        <ApiSelect
          value={source.url}
          method={source.method}
          usage={usage}
          onSelect={(api) =>
            onChange(
              api
                ? sourceFromApi(source, api, usage)
                : { ...source, url: "" },
            )
          }
        />
        <button
          type="button"
          className="flex h-7 w-7 items-center justify-center rounded border border-[#d9d9d9] text-[#595959]"
          aria-label="高级设置"
          onClick={() => setOpen(true)}
        >
          <GearIcon />
        </button>
      </div>
      {open ? (
        <SourceDialog
          source={source}
          usage={usage}
          onClose={() => setOpen(false)}
          onConfirm={(next) => {
            onChange(next);
            setOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

function sourceFromApi(current: PageSource, api: BizApi, usage: BizApiUsage): PageSource {
  const next: PageSource = {
    ...current,
    url: api.url,
    method: api.method === "POST" ? "POST" : "GET",
  };
  if (usage === "list") {
    next.listKey = api.listKey;
    next.totalKey = api.totalKey;
    delete next.dataKey;
    return next;
  }
  next.dataKey = "data";
  delete next.listKey;
  delete next.totalKey;
  return next;
}

function SourceDialog({
  source,
  usage,
  onClose,
  onConfirm,
}: {
  source: PageSource;
  usage: BizApiUsage;
  onClose: () => void;
  onConfirm: (source: PageSource) => void;
}) {
  const [draft, setDraft] = useState(source);
  const [testing, setTesting] = useState(false);
  const [preview, setPreview] = useState<ApiPreviewResult | null>(null);
  const [error, setError] = useState("");
  const update = (patch: Partial<PageSource>) => setDraft((current) => ({ ...current, ...patch }));
  const test = () => {
    if (!draft.url.trim()) {
      return;
    }
    setTesting(true);
    setPreview(null);
    setError("");
    previewApi(draft, usage === "list" ? { page: 1, pageSize: 10 } : {})
      .then(setPreview)
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "请求失败");
      })
      .finally(() => setTesting(false));
  };
  return (
    <Dialog
      title="高级设置"
      width={800}
      onClose={onClose}
      footer={
        <>
          <DialogButton onClick={onClose}>取消</DialogButton>
          <DialogButton primary onClick={() => onConfirm(draft)}>
            确认
          </DialogButton>
        </>
      }
    >
      <div className="mb-4 border-b border-[#1677ff] pb-2 text-sm text-[#1677ff]">接口设置</div>
      <div className="flex flex-col gap-4">
        <SettingRow label="发送方式">
          <div className="flex">
            {(["GET", "POST"] as const).map((method, index) => (
              <button
                key={method}
                type="button"
                className={`h-8 border px-4 text-sm ${index === 0 ? "rounded-l" : "rounded-r border-l-0"} ${
                  (draft.method ?? "GET") === method
                    ? "border-[#1677ff] bg-[#1677ff] text-white"
                    : "border-[#d9d9d9] bg-white"
                }`}
                onClick={() => update({ method })}
              >
                {method}
              </button>
            ))}
          </div>
        </SettingRow>
        <SettingRow label="接口" required>
          <ApiSelect
            className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
            value={draft.url}
            method={draft.method}
            usage={usage}
            onSelect={(api) =>
              update(
                api
                  ? sourceFromApi(draft, api, usage)
                  : { url: "" },
              )
            }
          />
        </SettingRow>
        {draft.url.includes(":") ? (
          <SettingRow label="接口地址" required>
            <input
              className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
              value={draft.url}
              onChange={(event) => update({ url: event.target.value })}
            />
          </SettingRow>
        ) : null}
        {usage === "list" ? (
          <>
            <SettingRow label="列表字段">
              <input
                className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
                placeholder="如 data.list"
                value={draft.listKey ?? ""}
                onChange={(event) => update({ listKey: event.target.value || undefined })}
              />
            </SettingRow>
            <SettingRow label="总数字段">
              <input
                className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
                placeholder="如 data.total"
                value={draft.totalKey ?? ""}
                onChange={(event) => update({ totalKey: event.target.value || undefined })}
              />
            </SettingRow>
          </>
        ) : (
          <SettingRow label="结果字段">
            <input
              className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
              placeholder="如 data"
              value={draft.dataKey ?? ""}
              onChange={(event) => update({ dataKey: event.target.value || undefined })}
            />
          </SettingRow>
        )}
        <div className="flex flex-col gap-3 pl-[5.5rem]">
          <button
            type="button"
            className="h-8 w-fit rounded border border-[#d9d9d9] px-3 text-sm disabled:text-[#bfbfbf]"
            disabled={!draft.url.trim() || testing}
            onClick={test}
          >
            {testing ? "请求中" : "测试接口"}
          </button>
          <ApiPreview result={preview} error={error} />
        </div>
      </div>
    </Dialog>
  );
}

function SettingRow({
  label,
  required = false,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3">
      <span className="text-right text-sm text-[#595959]">
        {required ? <span className="mr-1 text-[#cf1322]">*</span> : null}
        {label}
      </span>
      {children}
    </label>
  );
}

function GearIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="8" cy="8" r="2.2" />
      <path d="M8 1.6v1.6M8 12.8v1.6M1.6 8h1.6M12.8 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" />
    </svg>
  );
}
