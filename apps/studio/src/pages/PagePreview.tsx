import { Button, SchemaPage } from "@ai-admin/component-kit";
import { specHasSplit, type ButtonProps } from "@ai-admin/page-schema";
import { useEffect, useState } from "react";
import { getPublishedPage, type PageRecord } from "../api/pages";
import { draftKey, readDraft, type Draft } from "../editor/draft-store";
import { openPageEditor, openTemplateEditor } from "../navigation/route";

function buttonProps(title: string, action: string): ButtonProps {
  return { title, description: "", action };
}

export function PagePreview({ pageId }: { pageId: string }) {
  const [page, setPage] = useState<PageRecord | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setPage(null);
    setError("");
    getPublishedPage(pageId)
      .then((record) => {
        if (!cancelled) {
          setPage(record);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "预览加载失败");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [pageId]);

  return (
    <div className="flex h-screen flex-col bg-[#f5f5f5]">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-[#f0f0f0] bg-white px-4">
        <div className="min-w-0">
          <div className="truncate text-sm text-[#262626]">{page ? `预览：${page.name}` : "预览"}</div>
          <div className="truncate text-[11px] text-[#8c8c8c]">
            {page ? `已发布 V${page.version} · 接口按真实地址请求` : "只展示已发布版本"}
          </div>
        </div>
        <div className="ml-auto">
          <Button variant="default" props={buttonProps("去编辑", "edit")} onAction={() => openPageEditor(pageId)} />
        </div>
      </header>
      <main className={`min-h-0 flex-1 p-4 ${page && specHasSplit(page.schema) ? "overflow-hidden" : "overflow-auto"}`}>
        {page ? (
          <div className={`mx-auto max-w-[1200px] rounded-md bg-white p-4 ${specHasSplit(page.schema) ? "flex h-full min-h-0 flex-col" : ""}`}>
            <SchemaPage spec={page.schema} />
          </div>
        ) : (
          <p className="pt-16 text-center text-sm text-[#595959]">
            {error ? (error === "页面尚未发布" ? "这个页面还没有发布，发布后才能预览。" : error) : "正在打开预览"}
          </p>
        )}
      </main>
    </div>
  );
}

export function DraftPreview({ documentId }: { documentId: string }) {
  const [draft, setDraft] = useState<Draft | null>(() => readDraft(documentId));

  useEffect(() => {
    setDraft(readDraft(documentId));
    const sync = (event: StorageEvent) => {
      if (event.key === draftKey(documentId)) {
        setDraft(readDraft(documentId));
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [documentId]);

  const kindText = draft?.kind === "template" ? "模板" : "页面";
  const savedText = draft ? new Date(draft.savedAt).toLocaleTimeString() : "";

  return (
    <div className="flex h-screen flex-col bg-[#f5f5f5]">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-[#f0f0f0] bg-white px-4">
        <div className="min-w-0">
          <div className="truncate text-sm text-[#262626]">{draft ? `草稿预览：${draft.name}` : "草稿预览"}</div>
          <div className="truncate text-[11px] text-[#8c8c8c]">
            {draft
              ? `${kindText} V${draft.version}${draft.dirty ? " 加未保存的修改" : ""} · 编辑器改动会自动同步 · ${savedText}`
              : "从编辑器点「预览」打开"}
          </div>
        </div>
        <div className="ml-auto">
          <Button
            variant="default"
            props={buttonProps("去编辑", "edit")}
            onAction={() => (draft?.kind === "template" ? openTemplateEditor(documentId) : openPageEditor(documentId))}
          />
        </div>
      </header>
      <main className={`min-h-0 flex-1 p-4 ${draft && specHasSplit(draft.spec) ? "overflow-hidden" : "overflow-auto"}`}>
        {draft ? (
          <div className={`mx-auto max-w-[1200px] rounded-md bg-white p-4 ${specHasSplit(draft.spec) ? "flex h-full min-h-0 flex-col" : ""}`}>
            <SchemaPage key={draft.savedAt} spec={draft.spec} />
          </div>
        ) : (
          <p className="pt-16 text-center text-sm text-[#595959]">没有找到草稿，回到编辑器重新点「预览」。</p>
        )}
      </main>
    </div>
  );
}
