import { Button, Dialog, Input, Select } from "@ai-admin/component-kit";
import { type ButtonProps, type ComponentType, type Spec } from "@ai-admin/page-schema";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useEffect, useRef, useState } from "react";
import { getPage, pageStatusText, updatePage, type PageRecord, type PageStatus } from "../api/pages";
import {
  getTemplate,
  listTemplateVersions,
  publishTemplate,
  restoreTemplateVersion,
  updateTemplate,
  updateTemplateMeta,
  type TemplateCategory,
  type TemplateSlot,
} from "../api/templates";
import { openDraftPreview, openPageList, openTemplateList } from "../navigation/route";
import { templateCategories } from "../pages/template-labels";
import { PublishPageDialog } from "../pages/PublishPageDialog";
import { VersionHistory } from "../pages/VersionHistory";
import { createCollisionDetection, readDrag, readDrop, type DragPayload } from "../spec/dnd";
import { containsElement, insertionPoint, isSplitPane, parentKeyOf, relocateElement, removeElement } from "../spec/page-state";
import { copyFragment, isStudioFragment, pasteFragment, type StudioFragment } from "../spec/fragment";
import { StudioSourceContext } from "../spec/source-context";
import { Canvas } from "./Canvas";
import { writeDraft, type DraftKind } from "./draft-store";
import { hasTextSelection, isEditingText, isModKey, useEditorHistory } from "./history";
import { Inspector } from "./Inspector";
import { materialLabel, MaterialIcon } from "./materials";
import { Palette } from "./Palette";
import { placeMaterial } from "./place-material";

function buttonProps(title: string, action: string): ButtonProps {
  return { title, description: "", action };
}

function ancestry(spec: Spec, selectedId: string | null) {
  const crumbs: { id: string; label: string }[] = [];
  let current = selectedId;
  while (current) {
    const element = spec.elements[current];
    if (!element) {
      break;
    }
    crumbs.unshift({
      id: current,
      label: current === spec.root ? "页面" : materialLabel[element.type],
    });
    current = parentKeyOf(spec, current);
  }
  return crumbs;
}

type EditorMeta = {
  id: string;
  key: string;
  name: string;
  status: PageStatus;
  version: number;
  publishedVersion: number | null;
  schema: Spec;
  description?: string;
  category?: string;
  builtin?: boolean;
  slots?: TemplateSlot[];
};

function liveSlots(spec: Spec, slots: TemplateSlot[] | undefined) {
  return slots?.filter((slot) => spec.elements[slot.nodeId]);
}

function snapshotText(spec: Spec, slots: TemplateSlot[] | undefined) {
  return JSON.stringify({ spec, slots: liveSlots(spec, slots) });
}

function StudioEditor({
  page,
  kind,
  saveDocument,
  publishDocument,
  listVersions,
  restoreVersion,
  backTo,
  saveMeta,
}: {
  page: EditorMeta;
  kind: DraftKind;
  saveDocument: (id: string, schema: Spec, slots?: TemplateSlot[]) => Promise<EditorMeta>;
  publishDocument: (id: string) => Promise<EditorMeta>;
  listVersions?: (id: string) => Promise<{ id: string; version: number; createdAt: string }[]>;
  restoreVersion?: (id: string, version: number) => Promise<EditorMeta>;
  backTo: () => void;
  saveMeta?: (input: { name: string; description: string; category: TemplateCategory }) => Promise<EditorMeta>;
}) {
  const [spec, setSpec] = useState<Spec>(page.schema);
  const [slots, setSlots] = useState(page.slots);
  const [meta, setMeta] = useState(page);
  const [savedText, setSavedText] = useState(() => snapshotText(page.schema, page.slots));
  const [selectedId, setSelectedId] = useState<string | null>(page.schema.root);
  const [busy, setBusy] = useState<"" | "save" | "publish">("");
  const [notice, setNotice] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [metaOpen, setMetaOpen] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const dirty = snapshotText(spec, slots) !== savedText;
  const [dragItem, setDragItem] = useState<DragPayload | null>(null);
  const dragMoved = useRef(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  const crumbs = ancestry(spec, selectedId);
  const history = useEditorHistory();
  const clipboard = useRef<StudioFragment | null>(null);

  const snapshot = () => ({ spec, slots, selectedId });

  const applySnapshot = (next: { spec: Spec; slots?: TemplateSlot[]; selectedId: string | null }) => {
    setSpec(next.spec);
    setSlots(next.slots);
    setSelectedId(next.selectedId);
  };

  const commitSpec = (next: Spec, nextSelected = selectedId, coalesce = false) => {
    if (next === spec) {
      return;
    }
    history.record(snapshot(), coalesce);
    setSpec(next);
    setSelectedId(nextSelected);
  };

  const addComponent = (type: ComponentType) => {
    const target = insertionPoint(spec, selectedId);
    const placed = placeMaterial(spec, target.parentId, target.index, type);
    if (!placed.id) {
      return;
    }
    commitSpec(placed.spec, placed.id);
  };

  const remove = (id: string) => {
    if (id === spec.root) {
      return;
    }
    const next = removeElement(spec, id);
    if (next === spec) {
      return;
    }
    const nextSelected = selectedId && containsElement(spec, id, selectedId) ? spec.root : selectedId;
    commitSpec(next, nextSelected);
  };

  const copySelected = async () => {
    if (!selectedId) {
      return false;
    }
    const fragment = copyFragment(spec, selectedId);
    if (!fragment) {
      setNotice("页面不能复制");
      return false;
    }
    clipboard.current = fragment;
    try {
      await navigator.clipboard.writeText(JSON.stringify(fragment));
    } catch {
      // 系统剪贴板不可用时仍保留编辑器内的复制结果。
    }
    setNotice("已复制");
    return true;
  };

  const readClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const parsed = JSON.parse(text) as unknown;
      if (isStudioFragment(parsed)) {
        clipboard.current = parsed;
        return parsed;
      }
    } catch {
      // 读不到系统剪贴板时用编辑器内的复制结果。
    }
    return clipboard.current;
  };

  const pasteClipboard = async () => {
    const fragment = await readClipboard();
    if (!fragment) {
      return;
    }
    const pasted = pasteFragment(spec, selectedId, fragment);
    if (!pasted.id) {
      setNotice("这里放不下复制的组件");
      return;
    }
    commitSpec(pasted.spec, pasted.id);
    setNotice("已粘贴");
  };

  const cutSelected = async () => {
    if (!selectedId || selectedId === spec.root || isSplitPane(spec, selectedId)) {
      return;
    }
    const copied = await copySelected();
    if (copied) {
      remove(selectedId);
    }
  };

  const undo = () => {
    const previous = history.undo(snapshot());
    if (previous) {
      applySnapshot(previous);
    }
  };

  const redo = () => {
    const next = history.redo(snapshot());
    if (next) {
      applySnapshot(next);
    }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector("[data-studio-flow]")) {
        return;
      }
      if (isEditingText(event) || hasTextSelection()) {
        return;
      }
      if (event.key === "Delete") {
        if (!selectedId || selectedId === spec.root) {
          return;
        }
        event.preventDefault();
        remove(selectedId);
        return;
      }
      if (!isModKey(event)) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "z" && event.shiftKey) {
        event.preventDefault();
        redo();
        return;
      }
      if (key === "z") {
        event.preventDefault();
        undo();
        return;
      }
      if (key === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (key === "c") {
        event.preventDefault();
        void copySelected();
        return;
      }
      if (key === "v") {
        event.preventDefault();
        void pasteClipboard();
        return;
      }
      if (key === "x") {
        event.preventDefault();
        void cutSelected();
        return;
      }
      if (key === "d") {
        event.preventDefault();
        void copySelected().then((copied) => {
          if (copied) {
            void pasteClipboard();
          }
        });
        return;
      }
      if (key === "s") {
        event.preventDefault();
        if (busy === "" && dirty) {
          void save();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (!previewing) {
      return;
    }
    const timer = window.setTimeout(() => {
      writeDraft(meta.id, { kind, name: meta.name, version: meta.version, dirty, spec });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [previewing, spec, dirty, kind, meta.id, meta.name, meta.version]);

  const openPreview = () => {
    if (!writeDraft(meta.id, { kind, name: meta.name, version: meta.version, dirty, spec })) {
      setNotice("浏览器存储已满，打不开草稿预览");
      return;
    }
    setPreviewing(true);
    openDraftPreview(meta.id);
  };

  const remember = (record: EditorMeta) => {
    history.reset();
    setSpec(record.schema);
    setSlots(record.slots);
    setMeta(record);
    setSavedText(snapshotText(record.schema, record.slots));
  };

  const save = async () => {
    setBusy("save");
    setNotice("");
    try {
      const record = await saveDocument(
        meta.id,
        spec,
        liveSlots(spec, slots)?.map((slot) => ({ ...slot, label: slot.label.trim() || "未命名插槽" })),
      );
      remember(record);
      setNotice("已保存");
      return record;
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : "保存失败");
      return null;
    } finally {
      setBusy("");
    }
  };

  const publish = async () => {
    if (kind === "page") {
      setNotice("");
      const current = dirty ? await save() : meta;
      if (!current) {
        return;
      }
      setPublishOpen(true);
      return;
    }
    if (!dirty && meta.publishedVersion === meta.version) {
      setNotice(`当前已是发布版本 V${meta.version}`);
      return;
    }
    setNotice("");
    const current = dirty ? await save() : meta;
    if (!current) {
      return;
    }
    setBusy("publish");
    try {
      const record = await publishDocument(current.id);
      remember(record);
      setNotice("已发布");
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : "发布失败");
    } finally {
      setBusy("");
    }
  };

  const publishedToAdmin = (record: PageRecord) => {
    remember({ ...meta, ...record });
    setPublishOpen(false);
    setNotice(`已发布到管理端 V${record.version}`);
  };

  const back = () => {
    if (dirty && !window.confirm("有未保存的修改，确定返回？")) {
      return;
    }
    backTo();
  };

  const finishDrag = () => {
    setDragItem(null);
    window.setTimeout(() => {
      dragMoved.current = false;
    }, 0);
  };

  const onDragStart = (event: DragStartEvent) => {
    dragMoved.current = true;
    setDragItem(readDrag(event.active.data.current));
  };

  const onDragEnd = (event: DragEndEvent) => {
    const drag = readDrag(event.active.data.current);
    const drop = event.over ? readDrop(event.over.data.current) : null;
    finishDrag();
    if (!drag || !drop || !event.over) {
      return;
    }
    let index = drop.index;
    const activator = event.activatorEvent;
    const pointerY =
      activator && "clientY" in activator && typeof activator.clientY === "number"
        ? activator.clientY + event.delta.y
        : null;
    if (
      drop.nodeId &&
      pointerY != null &&
      pointerY > event.over.rect.top + event.over.rect.height / 2
    ) {
      index += 1;
    }
    if (drag.kind === "palette") {
      const placed = placeMaterial(spec, drop.parentId, index, drag.type);
      if (placed.id) {
        commitSpec(placed.spec, placed.id);
      }
      return;
    }
    if (
      drag.id === drop.parentId ||
      drop.nodeId === drag.id ||
      containsElement(spec, drag.id, drop.parentId)
    ) {
      return;
    }
    const moved = relocateElement(spec, drag.id, drop.parentId, index);
    if (moved !== spec) {
      commitSpec(moved);
    }
  };

  return (
    <div className="flex h-screen flex-col">
    <header className="flex h-12 shrink-0 items-center gap-3 border-b border-[#f0f0f0] bg-white px-3">
      <Button variant="link" props={buttonProps("返回", "back")} onAction={back} />
      <div className="min-w-0">
        <div className="truncate text-sm text-[#262626]">{meta.name}</div>
        <div className="truncate text-[11px] text-[#8c8c8c]">
          {meta.key} · {pageStatusText(meta)} · V{meta.version}
          {meta.publishedVersion != null ? ` · 已发布 V${meta.publishedVersion}` : ""}
        </div>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {notice ? <span className="text-xs text-[#8c8c8c]">{notice}</span> : null}
        {saveMeta ? (
          <Button variant="default" props={buttonProps("资料", "meta")} onAction={() => setMetaOpen(true)} />
        ) : null}
        <Button variant="default" props={buttonProps("历史", "history")} onAction={() => setHistoryOpen(true)} />
        <Button variant="default" props={buttonProps("预览", "preview")} onAction={openPreview} />
        <Button
          variant="default"
          disabled={busy !== ""}
          loading={busy === "publish"}
          props={buttonProps("发布", "publish")}
          onAction={() => {
            if (kind !== "page" && !dirty && meta.publishedVersion === meta.version) {
              setNotice(`当前已是发布版本 V${meta.version}`);
              return;
            }
            return publish();
          }}
        />
        <Button
          disabled={busy !== "" || !dirty}
          loading={busy === "save"}
          props={buttonProps("保存", "save")}
          onAction={() => save()}
        />
      </div>
    </header>
    <div className="min-h-0 flex-1">
    <DndContext
      sensors={sensors}
      collisionDetection={createCollisionDetection(spec)}
      onDragStart={onDragStart}
      onDragCancel={finishDrag}
      onDragEnd={onDragEnd}
    >
      <StudioSourceContext.Provider value={spec.source}>
      <div className="grid h-full grid-cols-[260px_minmax(0,1fr)_320px] overflow-hidden bg-background text-foreground">
        <Palette dragMoved={dragMoved} onAdd={addComponent} />
        <Canvas
          spec={spec}
          selectedId={selectedId}
          crumbs={crumbs}
          onSelect={setSelectedId}
          onRemove={remove}
        />
        <Inspector
          spec={spec}
          selectedId={selectedId}
          onChange={(next) => commitSpec(next, selectedId, true)}
          onRemove={remove}
          slots={liveSlots(spec, slots)}
          onSlotsChange={
            kind === "template"
              ? (next) => {
                  history.record(snapshot(), true);
                  setSlots(next);
                }
              : undefined
          }
        />
      </div>
      </StudioSourceContext.Provider>
      <DragOverlay dropAnimation={null}>
        {dragItem ? (
          <div className="flex items-center gap-2 rounded-md bg-white px-3 py-2 text-sm shadow-lg outline outline-1 outline-[#e5e5e5]">
            <MaterialIcon type={dragItem.type} size={16} />
            {materialLabel[dragItem.type]}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
    </div>
    {historyOpen ? (
      <VersionHistory
        pageId={meta.id}
        currentVersion={meta.version}
        listVersions={listVersions}
        restoreVersion={restoreVersion}
        onClose={() => setHistoryOpen(false)}
        onRestored={(record) => {
          remember(record);
          setSelectedId(record.schema.root);
          setHistoryOpen(false);
          setNotice(`已恢复，当前 V${record.version}`);
        }}
      />
    ) : null}
    {metaOpen && saveMeta ? (
      <TemplateMetaDialog
        name={meta.name}
        description={meta.description ?? ""}
        category={meta.category === "form" || meta.category === "detail" ? meta.category : "list"}
        onClose={() => setMetaOpen(false)}
        onSave={async (input) => {
          const updated = await saveMeta(input);
          setMeta(updated);
          setMetaOpen(false);
          setNotice("资料已保存");
        }}
      />
    ) : null}
    {publishOpen ? (
      <PublishPageDialog
        page={meta}
        onClose={() => setPublishOpen(false)}
        onPublished={publishedToAdmin}
      />
    ) : null}
    </div>
  );
}

function TemplateMetaDialog({
  name,
  description,
  category,
  onClose,
  onSave,
}: {
  name: string;
  description: string;
  category: TemplateCategory;
  onClose: () => void;
  onSave: (input: { name: string; description: string; category: TemplateCategory }) => Promise<void>;
}) {
  const [title, setTitle] = useState(name);
  const [detail, setDetail] = useState(description);
  const [kind, setKind] = useState<TemplateCategory>(category);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = () => {
    const nextName = title.trim();
    if (!nextName) {
      setError("先写模板名称");
      return;
    }
    setSaving(true);
    setError("");
    return onSave({ name: nextName, description: detail.trim(), category: kind }).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : "保存失败");
      setSaving(false);
    });
  };

  return (
    <Dialog
      id="template-meta"
      props={{ title: "模板资料", width: 480 }}
      open
      onClose={onClose}
      footer={
        <>
          <Button variant="default" disabled={saving} props={buttonProps("取消", "cancel")} onAction={onClose} />
          <Button disabled={saving} loading={saving} props={buttonProps("保存", "save")} onAction={() => submit()} />
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Input name="name" label="名称" value={title} maxLength={255} onChange={setTitle} />
        <Input name="description" label="说明" value={detail} maxLength={2000} onChange={setDetail} />
        <Select
          name="category"
          label="分类"
          value={kind}
          onChange={(value) => {
            if (value === "list" || value === "form" || value === "detail") {
              setKind(value);
            }
          }}
          options={templateCategories.map((item) => ({ value: item.value, label: item.label }))}
        />
        {error ? <p className="text-xs text-[#cf1322]">{error}</p> : null}
      </div>
    </Dialog>
  );
}

export function Studio({ documentId, kind }: { documentId: string; kind: "page" | "template" }) {
  const [page, setPage] = useState<EditorMeta | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setPage(null);
    setError("");
    const load = kind === "page" ? getPage(documentId) : getTemplate(documentId);
    load
      .then((record) => {
        if (!cancelled) {
          setPage(record);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : kind === "page" ? "页面加载失败" : "模板加载失败");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [documentId, kind]);

  if (!page) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-white">
        <p className="text-sm text-[#595959]">{error || (kind === "page" ? "正在打开页面" : "正在打开模板")}</p>
        {error ? (
          <Button
            variant="link"
            props={buttonProps(kind === "page" ? "返回页面管理" : "返回模板管理", "back")}
            onAction={kind === "page" ? openPageList : openTemplateList}
          />
        ) : null}
      </div>
    );
  }

  return (
    <StudioEditor
      key={page.id}
      page={page}
      kind={kind}
      saveDocument={kind === "page" ? updatePage : updateTemplate}
      publishDocument={publishTemplate}
      listVersions={kind === "template" ? listTemplateVersions : undefined}
      restoreVersion={kind === "template" ? restoreTemplateVersion : undefined}
      backTo={kind === "page" ? openPageList : openTemplateList}
      saveMeta={
        kind === "template"
          ? (input) => updateTemplateMeta(page.id, input)
          : undefined
      }
    />
  );
}
