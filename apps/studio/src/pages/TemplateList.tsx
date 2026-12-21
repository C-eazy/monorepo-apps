import { Button, DialogView, InfoCard, InputField, SelectField } from "@ai-admin/component-kit";
import type { ButtonProps } from "@ai-admin/page-schema";
import { useEffect, useState } from "react";
import {
  createTemplate,
  deleteTemplate,
  listTemplateVersions,
  listTemplates,
  publishTemplate,
  restoreTemplateVersion,
  type TemplateCategory,
  type TemplateSummary,
} from "../api/templates";
import { formatPageTime, pageStatusText } from "../api/pages";
import { openTemplateEditor } from "../navigation/route";
import { ManagementHeader } from "./ManagementHeader";
import { TemplateCover } from "./TemplateCover";
import { statusColor, templateCategories, templateCategoryText } from "./template-labels";
import { VersionHistory } from "./VersionHistory";

function buttonProps(title: string, action: string): ButtonProps {
  return { title, description: "", action };
}

const keyPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/;

export function TemplateList() {
  const [templates, setTemplates] = useState<TemplateSummary[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [creating, setCreating] = useState(false);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<TemplateSummary | null>(null);

  const load = () => {
    setError("");
    return listTemplates()
      .then(setTemplates)
      .catch((reason: unknown) => {
        setTemplates([]);
        setError(reason instanceof Error ? reason.message : "模板列表加载失败");
      });
  };

  useEffect(() => {
    void load();
  }, []);

  const publish = async (template: TemplateSummary) => {
    if (template.publishedVersion === template.version) {
      setNotice(`当前已是发布版本 V${template.version}`);
      setError("");
      return;
    }
    setPublishingId(template.id);
    setError("");
    setNotice("");
    try {
      const updated = await publishTemplate(template.id);
      setTemplates((current) => current?.map((item) => (item.id === updated.id ? updated : item)) ?? current);
      setNotice(`已发布 V${updated.version}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "发布失败");
    } finally {
      setPublishingId(null);
    }
  };

  const remove = async (template: TemplateSummary) => {
    setError("");
    setNotice("");
    try {
      await deleteTemplate(template.id);
      setTemplates((current) => current?.filter((item) => item.id !== template.id) ?? current);
      setNotice(template.builtin ? "已删除。内置模板会在服务重启后重新写入" : "已删除");
      setDeleting(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "删除失败");
      setDeleting(null);
    }
  };

  const historyTemplate = templates?.find((item) => item.id === historyId) ?? null;

  return (
    <div className="flex h-screen flex-col bg-[#f5f5f5] text-foreground">
      <ManagementHeader
        title="模板管理"
        current="templates"
        action={<Button props={buttonProps("新建模板", "create")} onAction={() => setCreating(true)} />}
      />
      <main className="min-h-0 flex-1 overflow-auto p-4">
        {notice ? <p className="mb-3 text-sm text-[#262626]">{notice}</p> : null}
        {error ? <p className="mb-3 text-xs text-[#cf1322]">{error}</p> : null}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
          {templates === null
            ? [0, 1, 2].map((index) => <InfoCard key={index} title="" loading />)
            : templates.map((item) => (
                <InfoCard
                  key={item.id}
                  title={item.name}
                  description={item.description}
                  cover={<TemplateCover category={item.category} />}
                  tags={[
                    { label: templateCategoryText(item.category), color: "blue" },
                    { label: pageStatusText(item), color: statusColor(item) },
                    ...(item.builtin ? [{ label: "内置" }] : []),
                  ]}
                  meta={[
                    { label: "标识", value: item.key },
                    {
                      label: "版本",
                      value: `V${item.version}${item.publishedVersion != null ? ` / 已发布 V${item.publishedVersion}` : ""}`,
                    },
                    { label: "更新", value: formatPageTime(item.updatedAt) },
                  ]}
                  actions={[
                    { key: "edit", label: "编辑" },
                    { key: "publish", label: "发布", loading: publishingId === item.id },
                    { key: "history", label: "历史" },
                    { key: "delete", label: "删除", danger: true },
                  ]}
                  onOpen={() => openTemplateEditor(item.id)}
                  onAction={(key) => {
                    if (key === "edit") {
                      openTemplateEditor(item.id);
                    }
                    if (key === "publish" && publishingId !== item.id) {
                      void publish(item);
                    }
                    if (key === "history") {
                      setHistoryId(item.id);
                    }
                    if (key === "delete") {
                      setDeleting(item);
                    }
                  }}
                />
              ))}
        </div>
        {templates?.length === 0 && !error ? (
          <p className="pt-12 text-center text-sm text-[#8c8c8c]">还没有模板，点右上角「新建模板」开始</p>
        ) : null}
      </main>
      {creating ? (
        <CreateTemplateDialog
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            openTemplateEditor(id);
          }}
        />
      ) : null}
      {historyTemplate ? (
        <VersionHistory
          pageId={historyTemplate.id}
          currentVersion={historyTemplate.version}
          listVersions={listTemplateVersions}
          restoreVersion={restoreTemplateVersion}
          onClose={() => setHistoryId(null)}
          onRestored={() => {
            setHistoryId(null);
            void load();
          }}
        />
      ) : null}
      {deleting ? (
        <DialogView
          id="delete-template"
          props={{ title: "删除模板", width: 420 }}
          open
          onClose={() => setDeleting(null)}
          footer={
            <>
              <Button variant="default" props={buttonProps("取消", "cancel")} onAction={() => setDeleting(null)} />
              <Button props={buttonProps("删除", "delete")} onAction={() => remove(deleting)} />
            </>
          }
        >
          <p className="text-sm text-[#262626]">
            删除「{deleting.name}」？已经套用它的页面会保留，只是不再记录来源。
            {deleting.builtin ? "这是内置模板，服务重启后会重新写入。" : ""}
          </p>
        </DialogView>
      ) : null}
    </div>
  );
}

function CreateTemplateDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [name, setName] = useState("未命名模板");
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TemplateCategory>("list");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = () => {
    const title = name.trim();
    const templateKey = key.trim();
    if (!title) {
      setError("先写模板名称");
      return;
    }
    if (templateKey && (templateKey.length > 64 || !keyPattern.test(templateKey))) {
      setError("标识只能包含字母、数字、下划线和中划线，最长 64 位");
      return;
    }
    setSaving(true);
    setError("");
    return createTemplate({
      name: title,
      description: description.trim(),
      category,
      ...(templateKey ? { key: templateKey } : {}),
    })
      .then((template) => onCreated(template.id))
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "创建失败");
        setSaving(false);
      });
  };

  return (
    <DialogView
      id="create-template"
      props={{ title: "新建模板", width: 480 }}
      open
      onClose={onClose}
      footer={
        <>
          <Button variant="default" disabled={saving} props={buttonProps("取消", "cancel")} onAction={onClose} />
          <Button disabled={saving} loading={saving} props={buttonProps("创建", "create")} onAction={() => submit()} />
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <InputField name="name" label="名称" value={name} maxLength={255} onChange={setName} />
        <InputField
          name="key"
          label="标识"
          placeholder="留空则自动生成"
          value={key}
          maxLength={64}
          onChange={setKey}
        />
        <InputField name="description" label="说明" value={description} maxLength={2000} onChange={setDescription} />
        <SelectField
          name="category"
          label="分类"
          value={category}
          onChange={(value) => {
            if (value === "list" || value === "form" || value === "detail") {
              setCategory(value);
            }
          }}
          options={templateCategories.map((item) => ({ value: item.value, label: item.label }))}
        />
        {error ? <p className="text-xs text-[#cf1322]">{error}</p> : null}
      </div>
    </DialogView>
  );
}
