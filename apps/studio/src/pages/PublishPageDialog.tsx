import { useEffect, useMemo, useState } from "react";
import {
  getPublishOptions,
  publishPage,
  type PageRecord,
  type PageSummary,
  type PublishDirectory,
  type PublishOptions,
} from "../api/pages";
import { Dialog, DialogButton } from "../ui/dialog";

function directoryPath(directories: PublishDirectory[], id: string | null) {
  if (!id) {
    return "一级菜单";
  }
  const byId = new Map(directories.map((item) => [item.id, item]));
  const names: string[] = [];
  let current = byId.get(id);
  while (current) {
    names.unshift(current.name);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return names.join(" / ") || "一级菜单";
}

function sortDirectories(directories: PublishDirectory[]) {
  return [...directories].sort((left, right) => left.sort - right.sort || left.name.localeCompare(right.name, "zh-CN"));
}

function DirectoryTree({
  directories,
  value,
  onChange,
}: {
  directories: PublishDirectory[];
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const childrenOf = useMemo(() => {
    const map = new Map<string | null, PublishDirectory[]>();
    for (const item of sortDirectories(directories)) {
      const key = item.parentId && directories.some((directory) => directory.id === item.parentId) ? item.parentId : null;
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return map;
  }, [directories]);

  const renderNodes = (parentId: string | null, depth: number) =>
    (childrenOf.get(parentId) ?? []).map((item) => (
      <div key={item.id}>
        <button
          type="button"
          className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm ${
            value === item.id ? "bg-[#e6f4ff] text-[#1677ff]" : "text-[#262626] hover:bg-[#f5f5f5]"
          }`}
          style={{ paddingLeft: 8 + depth * 16 }}
          onClick={() => onChange(item.id)}
        >
          <span className="inline-flex h-4 w-4 items-center justify-center text-[11px] text-[#8c8c8c]">▸</span>
          <span className="truncate">{item.name}</span>
        </button>
        {renderNodes(item.id, depth + 1)}
      </div>
    ));

  return (
    <div className="max-h-[280px] overflow-auto rounded border border-[#f0f0f0] bg-[#fafafa] p-1">
      <button
        type="button"
        className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm ${
          value == null ? "bg-[#e6f4ff] text-[#1677ff]" : "text-[#262626] hover:bg-[#f5f5f5]"
        }`}
        onClick={() => onChange(null)}
      >
        <span className="inline-flex h-4 w-4 items-center justify-center text-[11px] text-[#8c8c8c]">⌂</span>
        <span>作为一级菜单</span>
      </button>
      {directories.length ? renderNodes(null, 1) : <p className="px-2 py-3 text-xs text-[#8c8c8c]">还没有目录，可以先作为一级菜单发布</p>}
    </div>
  );
}

export function PublishPageDialog({
  page,
  onClose,
  onPublished,
}: {
  page: Pick<PageSummary, "id" | "name" | "key" | "version" | "publishedVersion">;
  onClose: () => void;
  onPublished: (record: PageRecord) => void;
}) {
  const [options, setOptions] = useState<PublishOptions | null>(null);
  const [parentId, setParentId] = useState<string | null>(null);
  const [menuName, setMenuName] = useState(page.name);
  const [tenantIds, setTenantIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getPublishOptions(page.id)
      .then((data) => {
        if (cancelled) {
          return;
        }
        setOptions(data);
        setParentId(data.defaultParentId);
        setMenuName(data.defaultMenuName);
        setTenantIds(data.defaultTenantIds);
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "发布选项加载失败");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [page.id]);

  const selectedTenants = options?.tenants.filter((tenant) => tenantIds.includes(tenant.tenantId)) ?? [];
  const destination = `${directoryPath(options?.directories ?? [], parentId)} / ${menuName.trim() || page.name}`;
  const nextVersion = page.publishedVersion === page.version ? page.version : page.version;

  const toggleTenant = (tenantId: string) => {
    setTenantIds((current) => (current.includes(tenantId) ? current.filter((id) => id !== tenantId) : [...current, tenantId]));
  };

  const submit = () => {
    const name = menuName.trim();
    if (!name) {
      setError("先写菜单名称");
      return;
    }
    if (tenantIds.length === 0) {
      setError("至少选择一个租户");
      return;
    }
    setPublishing(true);
    setError("");
    return publishPage(page.id, { parentId, menuName: name, tenantIds })
      .then(onPublished)
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "发布失败");
        setPublishing(false);
      });
  };

  return (
    <Dialog
      title="发布到管理端"
      width={760}
      onClose={publishing ? () => undefined : onClose}
      footer={
        <>
          <DialogButton disabled={publishing} onClick={onClose}>
            取消
          </DialogButton>
          <DialogButton primary disabled={loading || publishing || !options} onClick={() => void submit()}>
            {publishing ? "正在发布" : options?.binding ? "更新发布" : "发布到管理端"}
          </DialogButton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-md border border-[#f0f0f0] bg-[#fafafa] px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-[#262626]">{page.name}</div>
              <div className="mt-1 truncate text-xs text-[#8c8c8c]">
                {page.key} · 当前 V{page.version}
                {page.publishedVersion != null ? ` · 已发布 V${page.publishedVersion}` : " · 尚未发布"}
              </div>
            </div>
            <div className="shrink-0 rounded bg-white px-2 py-1 text-xs text-[#1677ff]">
              {page.publishedVersion === page.version ? `保持 V${nextVersion}` : `发布 V${page.version}`}
            </div>
          </div>
          <p className="mt-2 text-xs leading-5 text-[#595959]">
            发布后会把页面挂到管理端菜单，并只让勾选的租户看到。未勾选的租户会从套餐和角色里拿掉这个菜单。
          </p>
        </div>

        {loading ? <p className="text-sm text-[#8c8c8c]">正在读取目录和租户</p> : null}

        {options ? (
          <div className="grid grid-cols-[240px_minmax(0,1fr)] gap-4">
            <div>
              <div className="mb-2 text-xs text-[#8c8c8c]">挂到目录</div>
              <DirectoryTree directories={options.directories} value={parentId} onChange={setParentId} />
            </div>
            <div className="flex min-w-0 flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs text-[#8c8c8c]">菜单名称</span>
                <input
                  className="h-8 rounded border border-[#d9d9d9] px-2 text-sm outline-none focus:border-[#1677ff]"
                  value={menuName}
                  maxLength={255}
                  onChange={(event) => setMenuName(event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-[#8c8c8c]">访问地址</span>
                <input
                  className="h-8 rounded border border-[#f0f0f0] bg-[#fafafa] px-2 text-sm text-[#595959]"
                  value={options.route}
                  readOnly
                />
              </label>
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs text-[#8c8c8c]">可见租户</span>
                  <span className="text-xs text-[#8c8c8c]">已选 {tenantIds.length} 个</span>
                </div>
                <div className="flex max-h-[168px] flex-col gap-2 overflow-auto">
                  {options.tenants.length === 0 ? (
                    <p className="rounded border border-dashed border-[#d9d9d9] px-3 py-4 text-xs text-[#8c8c8c]">
                      还没有绑定套餐的租户，先在管理端给租户开通套餐
                    </p>
                  ) : (
                    options.tenants.map((tenant) => {
                      const checked = tenantIds.includes(tenant.tenantId);
                      const disabled = tenant.packageStatus !== "active";
                      return (
                        <button
                          key={tenant.tenantId}
                          type="button"
                          disabled={disabled}
                          className={`flex items-start gap-3 rounded-md border px-3 py-2 text-left ${
                            checked ? "border-[#1677ff] bg-[#e6f4ff]" : "border-[#f0f0f0] bg-white hover:border-[#91caff]"
                          } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
                          onClick={() => toggleTenant(tenant.tenantId)}
                        >
                          <span
                            className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] ${
                              checked ? "border-[#1677ff] bg-[#1677ff] text-white" : "border-[#d9d9d9] bg-white text-transparent"
                            }`}
                          >
                            ✓
                          </span>
                          <span className="min-w-0">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-sm text-[#262626]">{tenant.name}</span>
                              {tenant.defaultTenant ? (
                                <span className="rounded bg-[#f6ffed] px-1.5 py-0.5 text-[11px] text-[#389e0d]">默认</span>
                              ) : null}
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-[#8c8c8c]">
                              套餐 {tenant.packageName}
                              {disabled ? " · 已停用" : ""}
                            </span>
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {options ? (
          <div className="rounded-md bg-[#f6ffed] px-3 py-2 text-xs leading-5 text-[#389e0d]">
            将出现在 {destination}
            {selectedTenants.length ? `，${selectedTenants.map((tenant) => tenant.name).join("、")} 可见` : ""}
          </div>
        ) : null}

        {error ? <p className="text-xs text-[#cf1322]">{error}</p> : null}
      </div>
    </Dialog>
  );
}
