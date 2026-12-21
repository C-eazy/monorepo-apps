import type { PageSource } from "@ai-admin/page-schema";
import { loadPageData } from "@ai-admin/component-kit";
import { useState, type ReactNode } from "react";
import { Dialog, DialogButton } from "../../ui/dialog";

const controlClass =
  "h-7 w-full min-w-0 rounded border border-[#d9d9d9] bg-white px-2 text-xs outline-none focus:border-[#1677ff]";

export function PageSourceForm({
  value,
  onChange,
  hint = "页面公共数据。页面出现时请求，结果留给后续事件使用。表格列表请在表格上单独配置。",
}: {
  value: PageSource | undefined;
  onChange: (value: PageSource) => void;
  hint?: string;
}) {
  const source = value ?? { url: "" };
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[11px] leading-4 text-[#8c8c8c]">{hint}</p>
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_28px] items-center gap-2">
        <span className="text-xs text-[#595959]">接口</span>
        <input
          className={controlClass}
          placeholder="http://"
          value={source.url}
          onChange={(event) => onChange({ ...source, url: event.target.value })}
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

function SourceDialog({
  source,
  onClose,
  onConfirm,
}: {
  source: PageSource;
  onClose: () => void;
  onConfirm: (source: PageSource) => void;
}) {
  const [draft, setDraft] = useState(source);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState("");
  const update = (patch: Partial<PageSource>) => setDraft((current) => ({ ...current, ...patch }));
  const test = () => {
    if (!draft.url.trim()) {
      return;
    }
    setTesting(true);
    setResult("");
    loadPageData(draft, { page: 1, pageSize: 10 })
      .then((data) => {
        const fields = Object.keys(data.records[0] ?? {}).slice(0, 6).join("、");
        setResult(fields ? `${data.records.length} 条，字段 ${fields}` : `${data.records.length} 条`);
      })
      .catch((reason: unknown) => {
        setResult(reason instanceof Error ? reason.message : "请求失败");
      })
      .finally(() => setTesting(false));
  };
  return (
    <Dialog
      title="高级设置"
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
        <SettingRow label="接口地址" required>
          <input
            className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
            placeholder="http://"
            value={draft.url}
            onChange={(event) => update({ url: event.target.value })}
          />
        </SettingRow>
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
        <div className="flex items-center gap-3 pl-[5.5rem]">
          <button
            type="button"
            className="h-8 rounded border border-[#d9d9d9] px-3 text-sm disabled:text-[#bfbfbf]"
            disabled={!draft.url.trim() || testing}
            onClick={test}
          >
            {testing ? "请求中" : "测试接口"}
          </button>
          {result ? <span className="text-xs text-[#8c8c8c]">{result}</span> : null}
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
