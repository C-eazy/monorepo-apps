import { useEffect, useState } from "react";
import { apisForUsage, listBizApis, matchBizApi, type BizApi, type BizApiUsage } from "../../api/biz-apis";

const controlClass =
  "h-7 w-full min-w-0 rounded border border-[#d9d9d9] bg-white px-2 text-xs outline-none focus:border-[#1677ff]";

export function useBizApis() {
  const [apis, setApis] = useState<BizApi[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    listBizApis()
      .then((rows) => {
        if (!cancelled) {
          setApis(rows);
          setError("");
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "接口目录加载失败");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { apis, error };
}

export function ApiSelect({
  value,
  method,
  usage,
  className = controlClass,
  onSelect,
}: {
  value: string;
  method?: string;
  usage: BizApiUsage;
  className?: string;
  onSelect: (api: BizApi | null) => void;
}) {
  const { apis, error } = useBizApis();
  const options = apisForUsage(apis, usage);
  const current = matchBizApi(options, value, method) ?? matchBizApi(apis, value, method);
  const unknown = Boolean(value.trim()) && !current;

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <select
        className={className}
        aria-label="选择接口"
        value={current?.id ?? (unknown ? "__current" : "")}
        onChange={(event) => {
          const next = options.find((item) => item.id === event.target.value) ?? apis.find((item) => item.id === event.target.value);
          onSelect(next ?? null);
        }}
      >
        <option value="">选择接口</option>
        {unknown ? <option value="__current">{value}</option> : null}
        {options.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name} · {item.method} {item.url}
          </option>
        ))}
      </select>
      {error ? <span className="text-[11px] text-[#cf1322]">{error}</span> : null}
    </div>
  );
}
