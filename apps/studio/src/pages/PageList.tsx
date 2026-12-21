import { Button, DialogView, InfoCard, InputField, SelectField } from "@ai-admin/component-kit";
import type { ButtonProps } from "@ai-admin/page-schema";
import { useEffect, useState } from "react";
import { getPublishedTemplate, listTemplates, type TemplateRecord, type TemplateSummary } from "../api/templates";
import { createBlankPage } from "../spec/blank-page";
import {
  createPage,
  deletePage,
  formatPageTime,
  listPages,
  pageStatusText,
  publishPage,
  type PageSummary,
} from "../api/pages";
import { openPageEditor, openPagePreview } from "../navigation/route";
import { ManagementHeader } from "./ManagementHeader";
import { statusColor, templateCategoryText } from "./template-labels";
import { TemplateCover } from "./TemplateCover";
import { checkSlotDrafts, slotDrafts, slotValues, TemplateSlotsForm, type SlotDraft } from "./TemplateSlots";
import { VersionHistory } from "./VersionHistory";

function buttonProps(title: string, action: string): ButtonProps {
  return { title, description: "", action };
}

function coverCategory(category: string | null) {
  return category === "list" || category === "form" || category === "detail" ? category : "blank";
}

const keyPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/;

export function PageList() {
  const [pages, setPages] = useState<PageSummary[] | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const load = () => {
    setError("");
    return listPages()
      .then(setPages)
      .catch((reason: unknown) => {
        setPages([]);
        setError(reason instanceof Error ? reason.message : "页面列表加载失败");
      });
  };

  useEffect(() => {
    void load();
  }, []);

  const publish = async (page: PageSummary) => {
    if (page.publishedVersion === page.version) {
      setNotice(`当前已是发布版本 V${page.version}`);
      setError("");
      return;
    }
    setPublishingId(page.id);
    setError("");
    setNotice("");
    try {
      const updated = await publishPage(page.id);
      setPages((current) => current?.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)) ?? current);
      setNotice(`已发布 V${updated.version}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "发布失败");
    } finally {
      setPublishingId(null);
    }
  };

  const preview = (page: PageSummary) => {
    if (page.publishedVersion == null) {
      setNotice("");
      setError(`「${page.name}」还没有发布，发布后才能预览`);
      return;
    }
    openPagePreview(page.id);
  };

  const historyPage = pages?.find((page) => page.id === historyId) ?? null;
  const deletingPage = pages?.find((page) => page.id === deletingId) ?? null;

  return (
    <div className="flex h-screen flex-col bg-[#f5f5f5] text-foreground">
      <ManagementHeader
        title="页面管理"
        current="pages"
        action={<Button props={buttonProps("新建页面", "create")} onAction={() => setCreating(true)} />}
      />
      <main className="min-h-0 flex-1 overflow-auto p-4">
        {notice ? <p className="mb-3 text-sm text-[#262626]">{notice}</p> : null}
        {error ? <p className="mb-3 text-xs text-[#cf1322]">{error}</p> : null}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
          {pages === null
            ? [0, 1, 2].map((index) => <InfoCard key={index} title="" loading />)
            : pages.map((page) => (
                <InfoCard
                  key={page.id}
                  title={page.name}
                  description={page.templateName ? `由模板「${page.templateName}」V${page.templateVersion ?? "?"} 生成` : "从空白页创建"}
                  cover={<TemplateCover category={coverCategory(page.templateCategory)} />}
                  tags={[
                    { label: pageStatusText(page), color: statusColor(page) },
                    ...(page.templateName ? [{ label: templateCategoryText(page.templateCategory ?? ""), color: "blue" as const }] : []),
                  ]}
                  meta={[
                    { label: "标识", value: page.key },
                    {
                      label: "版本",
                      value: `V${page.version}${page.publishedVersion != null ? ` / 已发布 V${page.publishedVersion}` : ""}`,
                    },
                    { label: "更新", value: formatPageTime(page.updatedAt) },
                  ]}
                  actions={[
                    { key: "edit", label: "编辑" },
                    { key: "preview", label: "预览" },
                    { key: "publish", label: "发布", loading: publishingId === page.id },
                    { key: "history", label: "历史" },
                    { key: "delete", label: "删除", danger: true },
                  ]}
                  onOpen={() => openPageEditor(page.id)}
                  onAction={(key) => {
                    if (key === "edit") {
                      openPageEditor(page.id);
                    }
                    if (key === "preview") {
                      preview(page);
                    }
                    if (key === "publish" && publishingId !== page.id) {
                      void publish(page);
                    }
                    if (key === "history") {
                      setHistoryId(page.id);
                    }
                    if (key === "delete") {
                      setDeletingId(page.id);
                    }
                  }}
                />
              ))}
        </div>
        {pages?.length === 0 && !error ? (
          <p className="pt-12 text-center text-sm text-[#8c8c8c]">还没有页面，点右上角「新建页面」开始</p>
        ) : null}
      </main>
      {creating ? (
        <CreatePageDialog
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            openPageEditor(id);
          }}
        />
      ) : null}
      {historyPage ? (
        <VersionHistory
          pageId={historyPage.id}
          currentVersion={historyPage.version}
          onClose={() => setHistoryId(null)}
          onRestored={() => {
            setHistoryId(null);
            load();
          }}
        />
      ) : null}
      {deletingPage ? (
        <DeletePageDialog
          page={deletingPage}
          onClose={() => setDeletingId(null)}
          onDeleted={() => {
            setDeletingId(null);
            setNotice(`已删除「${deletingPage.name}」`);
            setPages((current) => current?.filter((item) => item.id !== deletingPage.id) ?? current);
          }}
        />
      ) : null}
    </div>
  );
}

function DeletePageDialog({
  page,
  onClose,
  onDeleted,
}: {
  page: PageSummary;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const confirm = () => {
    setDeleting(true);
    setError("");
    return deletePage(page.id)
      .then(onDeleted)
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "删除失败");
        setDeleting(false);
      });
  };

  return (
    <DialogView
      id="delete-page"
      props={{ title: "删除页面", width: 420 }}
      open
      onClose={onClose}
      footer={
        <>
          <Button variant="default" disabled={deleting} props={buttonProps("取消", "cancel")} onAction={onClose} />
          <Button disabled={deleting} loading={deleting} props={buttonProps("删除", "delete")} onAction={() => confirm()} />
        </>
      }
    >
      <p className="text-sm text-[#262626]">确定删除「{page.name}」？</p>
      <p className="text-xs text-[#8c8c8c]">
        页面和它的全部历史版本会一起删除，无法恢复。
        {page.publishedVersion != null ? "这个页面已经发布过，删除后访问方会拿不到页面。" : ""}
      </p>
      {error ? <p className="text-xs text-[#cf1322]">{error}</p> : null}
    </DialogView>
  );
}

function CreatePageDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [name, setName] = useState("未命名页面");
  const [key, setKey] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [template, setTemplate] = useState<TemplateRecord | null>(null);
  const [drafts, setDrafts] = useState<SlotDraft[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void listTemplates()
      .then((items) => setTemplates(items.filter((item) => item.publishedVersion != null)))
      .catch(() => setTemplates([]));
  }, []);

  useEffect(() => {
    setTemplate(null);
    setDrafts([]);
    if (!templateId) {
      return;
    }
    let cancelled = false;
    getPublishedTemplate(templateId)
      .then((record) => {
        if (!cancelled) {
          setTemplate(record);
          setDrafts(slotDrafts(record));
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "模板加载失败");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [templateId]);

  const submit = () => {
    const title = name.trim();
    const pageKey = key.trim();
    if (!title) {
      setError("先写页面名称");
      return;
    }
    if (pageKey && (pageKey.length > 64 || !keyPattern.test(pageKey))) {
      setError("标识只能包含字母、数字、下划线和中划线，最长 64 位");
      return;
    }
    if (templateId && !template) {
      setError("模板还在加载，稍等一下");
      return;
    }
    const slotError = checkSlotDrafts(drafts);
    if (slotError) {
      setError(slotError);
      return;
    }
    setSaving(true);
    setError("");
    return createPage(
      createBlankPage(title),
      pageKey || undefined,
      templateId || undefined,
      template ? slotValues(template, drafts) : undefined,
    )
      .then((page) => onCreated(page.id))
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "创建失败");
        setSaving(false);
      });
  };

  return (
    <DialogView
      id="create-page"
      props={{ title: "新建页面", width: drafts.length ? 640 : 480 }}
      open
      onClose={onClose}
      footer={
        <>
          <Button variant="default" disabled={saving} props={buttonProps("取消", "cancel")} onAction={onClose} />
          <Button disabled={saving} loading={saving} props={buttonProps("创建", "create")} onAction={() => submit()} />
        </>
      }
    >
      <InputField name="name" label="名称" value={name} maxLength={255} onChange={setName} />
      <InputField
        name="key"
        label="标识"
        placeholder="留空则自动生成"
        value={key}
        maxLength={64}
        onChange={setKey}
      />
      <SelectField
        name="template"
        label="模板"
        placeholder="空白页"
        value={templateId}
        onChange={(value) => {
          setError("");
          setTemplateId(value);
        }}
        options={templates.map((item) => ({
          value: item.id,
          label: item.name,
          description: item.description || undefined,
        }))}
      />
      {templateId && !template && !error ? <p className="text-xs text-[#8c8c8c]">正在读取模板</p> : null}
      {drafts.length ? (
        <div className="max-h-[46vh] overflow-auto pr-1">
          <TemplateSlotsForm drafts={drafts} onChange={setDrafts} />
        </div>
      ) : null}
      <p className="text-xs text-[#8c8c8c]">
        {template
          ? `按「${template.name}」已发布的 V${template.version} 生成。上面填的查询条件、列和接口会直接写进页面，之后在编辑器里还能改。`
          : "名称会写成页面标题。选了模板后，页面按该模板的已发布版本生成，之后互不影响。"}
      </p>
      {error ? <p className="text-xs text-[#cf1322]">{error}</p> : null}
    </DialogView>
  );
}
