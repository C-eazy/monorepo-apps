import type { WriteSource } from "@ai-admin/page-schema";
import { useState, type ReactNode } from "react";
import type { BizApi, BizApiUsage } from "../../api/biz-apis";
import { Dialog, DialogButton } from "../../ui/dialog";
import { ApiSelect } from "./ApiSelect";

const methods = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

export function WriteSourceForm({
  label,
  hint,
  value,
  usage,
  onChange,
}: {
  label: string;
  hint?: string;
  value: WriteSource | undefined;
  usage: Extract<BizApiUsage, "write" | "export" | "import">;
  onChange: (value: WriteSource | undefined) => void;
}) {
  const source = value ?? { url: "" };
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_28px] items-center gap-2">
        <span className="text-xs text-[#595959]">{label}</span>
        <ApiSelect
          value={source.url}
          method={source.method}
          usage={usage}
          onSelect={(api) => onChange(api ? sourceFromApi(api) : undefined)}
        />
        <button
          type="button"
          className="flex h-7 w-7 items-center justify-center rounded border border-[#d9d9d9] text-[#595959]"
          aria-label={`${label}高级设置`}
          onClick={() => setOpen(true)}
        >
          <GearIcon />
        </button>
      </div>
      {hint ? <p className="pl-[4.5rem] text-[11px] leading-4 text-[#8c8c8c]">{hint}</p> : null}
      {open ? (
        <WriteSourceDialog
          title={`${label}接口`}
          source={source}
          usage={usage}
          onClose={() => setOpen(false)}
          onConfirm={(next) => {
            onChange(next.url.trim() ? next : undefined);
            setOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

function sourceFromApi(api: BizApi): WriteSource {
  return { url: api.url, method: api.method };
}

function WriteSourceDialog({
  title,
  source,
  usage,
  onClose,
  onConfirm,
}: {
  title: string;
  source: WriteSource;
  usage: Extract<BizApiUsage, "write" | "export" | "import">;
  onClose: () => void;
  onConfirm: (source: WriteSource) => void;
}) {
  const [draft, setDraft] = useState(source);
  const update = (patch: Partial<WriteSource>) => setDraft((current) => ({ ...current, ...patch }));
  return (
    <Dialog
      title={title}
      width={640}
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
      <div className="flex flex-col gap-4">
        <SettingRow label="发送方式">
          <div className="flex flex-wrap">
            {methods.map((method, index) => (
              <button
                key={method}
                type="button"
                className={`h-8 border px-3 text-sm ${index === 0 ? "rounded-l" : "border-l-0"} ${
                  index === methods.length - 1 ? "rounded-r" : ""
                } ${
                  (draft.method ?? "POST") === method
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
            onSelect={(api) => update(api ? sourceFromApi(api) : { url: "" })}
          />
        </SettingRow>
        <SettingRow label="接口地址">
          <input
            className="h-8 w-full rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
            value={draft.url}
            onChange={(event) => update({ url: event.target.value })}
          />
        </SettingRow>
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
