import { useState } from "react";
import type { ApiPreviewResult } from "../../api/preview-api";

export function ApiPreview({
  result,
  error,
}: {
  result: ApiPreviewResult | null;
  error: string;
}) {
  const [copied, setCopied] = useState(false);
  if (!result && !error) {
    return null;
  }
  if (error && !result) {
    return (
      <div className="rounded border border-[#ffccc7] bg-[#fff2f0] px-3 py-2 text-xs text-[#cf1322]">{error}</div>
    );
  }
  if (!result) {
    return null;
  }
  const copy = () => {
    void navigator.clipboard.writeText(result.text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <div className="overflow-hidden rounded border border-[#f0f0f0]">
      <div className="flex flex-wrap items-center gap-3 border-b border-[#f0f0f0] bg-[#fafafa] px-3 py-2 text-xs">
        <span className={result.ok ? "font-medium text-[#389e0d]" : "font-medium text-[#cf1322]"}>
          {result.status} {result.statusText || (result.ok ? "OK" : "Error")}
        </span>
        <span className="text-[#8c8c8c]">{result.durationMs} ms</span>
        <span className="min-w-0 truncate text-[#595959]">
          {result.method} {result.url}
        </span>
        <button
          type="button"
          className="ml-auto h-6 rounded border border-[#d9d9d9] bg-white px-2 text-[11px] text-[#595959]"
          onClick={copy}
        >
          {copied ? "已复制" : "复制"}
        </button>
      </div>
      <pre className="max-h-72 overflow-auto bg-[#1f1f1f] px-3 py-2 text-[12px] leading-5 text-[#f5f5f5]">
        {result.text || "（空响应）"}
      </pre>
    </div>
  );
}
