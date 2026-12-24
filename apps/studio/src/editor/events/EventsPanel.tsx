import {
  SpecSchema,
  createElementId,
  interactionSlots,
  triggerLabels,
  type BindingTrigger,
  type EventBinding,
  type EventFlow,
  type Spec,
} from "@ai-admin/page-schema";
import { useState } from "react";
import { EventFlowEditor, type FlowTarget } from "./EventFlowEditor";

const fieldClass =
  "h-7 min-w-0 flex-1 rounded border border-[#d9d9d9] bg-white px-2 text-xs outline-none focus:border-[#1677ff]";

function commit(spec: Spec): { spec: Spec; error?: string } {
  const next: Spec = { ...spec };
  if (next.events && Object.keys(next.events).length === 0) {
    delete next.events;
  }
  if (next.bindings && next.bindings.length === 0) {
    delete next.bindings;
  }
  const parsed = SpecSchema.safeParse(next);
  if (!parsed.success) {
    return { spec, error: parsed.error.issues[0]?.message ?? "事件流不合法" };
  }
  return { spec: parsed.data };
}

function bindingOf(spec: Spec, elementId: string, trigger: BindingTrigger) {
  return spec.bindings?.find((item) => item.elementId === elementId && item.trigger === trigger);
}

function replaceBinding(spec: Spec, binding: EventBinding): Spec {
  const bindings = (spec.bindings ?? []).filter(
    (item) => !(item.elementId === binding.elementId && item.trigger === binding.trigger),
  );
  return { ...spec, bindings: [...bindings, binding] };
}

function clearBinding(spec: Spec, elementId: string, trigger: BindingTrigger): Spec {
  return {
    ...spec,
    bindings: (spec.bindings ?? []).filter((item) => !(item.elementId === elementId && item.trigger === trigger)),
  };
}

function nodeCount(flow: EventFlow) {
  return (flow.nodes ?? []).filter((node) => node.kind !== "trigger").length;
}

function flowDialogs(spec: Spec): FlowTarget[] {
  return Object.values(spec.elements).flatMap((element): FlowTarget[] => {
    if (element.type === "Dialog") {
      return [{ id: element.id, label: element.props.title || "弹窗", kind: "dialog" }];
    }
    if (element.type === "Form") {
      return [{ id: element.id, label: element.props.title || "表单", kind: "form" }];
    }
    if (element.type === "Table" || element.type === "TreeTable") {
      return [{ id: element.id, label: element.props.title || "表格", kind: "table" }];
    }
    return [];
  });
}

function flowSources(spec: Spec) {
  const sources = [{ id: "page", label: spec.source?.url?.trim() ? `页面 ${spec.source.url}` : "页面数据源" }];
  for (const element of Object.values(spec.elements)) {
    if (element.type === "Service") {
      const url = element.props.url.trim();
      sources.push({ id: element.id, label: url ? `区域 ${url}` : "区域数据源" });
    }
    if (element.type === "Table" || element.type === "TreeTable") {
      const url = element.props.source?.url.trim() ?? "";
      sources.push({ id: element.id, label: url ? `${element.props.title} ${url}` : element.props.title });
    }
  }
  return sources;
}

export function EventsPanel({
  spec,
  selectedId,
  onChange,
}: {
  spec: Spec;
  selectedId: string;
  onChange: (spec: Spec) => void;
}) {
  const [message, setMessage] = useState("");
  const [editor, setEditor] = useState<
    { kind: "library"; flow: EventFlow } | { kind: "inline"; elementId: string; trigger: BindingTrigger; flow: EventFlow } | null
  >(null);
  const selected = spec.elements[selectedId];
  const events = Object.values(spec.events ?? {});
  const isPage = selectedId === spec.root;

  const save = (next: Spec) => {
    const result = commit(next);
    setMessage(result.error ?? "");
    if (!result.error) {
      onChange(result.spec);
    }
    return result.error;
  };

  const confirm = (flow: EventFlow) => {
    if (!editor) {
      return;
    }
    const next =
      editor.kind === "library"
        ? { ...spec, events: { ...(spec.events ?? {}), [flow.id]: flow } }
        : replaceBinding(spec, {
            id: bindingOf(spec, editor.elementId, editor.trigger)?.id ?? createElementId(),
            elementId: editor.elementId,
            trigger: editor.trigger,
            flow: { ...flow, trigger: editor.trigger },
          });
    if (!save(next)) {
      setEditor(null);
    }
  };

  return (
    <div className="flex flex-col gap-3 px-3 py-3">
      <p className="text-[11px] leading-4 text-[#8c8c8c]">事件保存在当前页面里，和组件一起保存。</p>
      {message ? <p className="text-xs text-[#cf1322]">{message}</p> : null}
      {isPage ? (
        <>
          <ComponentEvents
            spec={spec}
            elementId={spec.root}
            type="Page"
            events={events}
            onChange={save}
            onEditLibrary={(flow) => setEditor({ kind: "library", flow })}
            onEditInline={(elementId, trigger, flow) => setEditor({ kind: "inline", elementId, trigger, flow })}
          />
          <PageEvents
            events={events}
            onCreate={() =>
              setEditor({
                kind: "library",
                flow: { id: createElementId(), name: "新事件", trigger: "click", nodes: [], edges: [] },
              })
            }
            onEdit={(flow) => setEditor({ kind: "library", flow })}
            onDelete={(id) => {
              if ((spec.bindings ?? []).some((item) => item.eventId === id)) {
                setMessage("还有交互在引用这条事件");
                return;
              }
              const next = { ...(spec.events ?? {}) };
              delete next[id];
              save({ ...spec, events: next });
            }}
          />
        </>
      ) : (
        <ComponentEvents
          spec={spec}
          elementId={selectedId}
          type={selected?.type ?? ""}
          events={events}
          onChange={save}
          onEditLibrary={(flow) => setEditor({ kind: "library", flow })}
          onEditInline={(elementId, trigger, flow) => setEditor({ kind: "inline", elementId, trigger, flow })}
        />
      )}
      {editor ? (
        <EventFlowEditor
          flow={editor.flow}
          triggerLocked={editor.kind === "inline"}
          sources={flowSources(spec)}
          dialogs={flowDialogs(spec)}
          events={events}
          onClose={() => setEditor(null)}
          onConfirm={confirm}
        />
      ) : null}
    </div>
  );
}

function PageEvents({
  events,
  onCreate,
  onEdit,
  onDelete,
}: {
  events: EventFlow[];
  onCreate: () => void;
  onEdit: (flow: EventFlow) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <button type="button" className="text-left text-xs text-[#1677ff]" onClick={onCreate}>
        新建事件
      </button>
      {events.length === 0 ? <p className="text-xs text-[#8c8c8c]">还没有可引用的事件。</p> : null}
      {events.map((flow) => (
        <div key={flow.id} className="rounded border border-[#f0f0f0] px-2 py-1.5">
          <div className="truncate text-xs text-[#262626]">{flow.name}</div>
          <div className="mt-1 flex items-center gap-2 text-[11px] text-[#8c8c8c]">
            <span>{triggerLabels[flow.trigger]}</span>
            <span>{nodeCount(flow)} 个节点</span>
            <button type="button" className="text-[#1677ff]" onClick={() => onEdit(flow)}>
              编排
            </button>
            <button type="button" className="text-[#cf1322]" onClick={() => onDelete(flow.id)}>
              删除
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function ComponentEvents({
  spec,
  elementId,
  type,
  events,
  onChange,
  onEditLibrary,
  onEditInline,
}: {
  spec: Spec;
  elementId: string;
  type: string;
  events: EventFlow[];
  onChange: (spec: Spec) => void;
  onEditLibrary: (flow: EventFlow) => void;
  onEditInline: (elementId: string, trigger: BindingTrigger, flow: EventFlow) => void;
}) {
  const slots = interactionSlots(type);
  if (slots.length === 0) {
    return <p className="text-xs text-[#8c8c8c]">这个组件没有交互。选中页面可以管理可引用的事件。</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      {type === "Page" ? (
        <p className="text-[11px] leading-4 text-[#8c8c8c]">
          页面加载流程会在打开页面时先跑完，再渲染页面里的组件。前置接口用「请求」节点调，结果用「写入状态」存进页面状态，后面的组件和事件都能读到。
        </p>
      ) : null}
      {slots.map((slot) => {
        const binding = bindingOf(spec, elementId, slot.trigger);
        const value = binding?.eventId ? binding.eventId : binding?.flow ? "inline" : "";
        const referenced = binding?.eventId ? spec.events?.[binding.eventId] : undefined;
        return (
          <div key={slot.trigger} className="rounded border border-[#f0f0f0] p-2">
            <div className="mb-1 text-xs text-[#262626]">{slot.label}</div>
            <div className="flex gap-1">
              <select
                className={fieldClass}
                aria-label={slot.label}
                value={value}
                onChange={(event) => {
                  const next = event.target.value;
                  if (next === "") {
                    onChange(clearBinding(spec, elementId, slot.trigger));
                    return;
                  }
                  if (next === "inline") {
                    const flow = binding?.flow ?? {
                      id: createElementId(),
                      name: slot.label,
                      trigger: slot.trigger,
                      nodes: [],
                      edges: [],
                    };
                    onChange(
                      replaceBinding(spec, {
                        id: binding?.id ?? createElementId(),
                        elementId,
                        trigger: slot.trigger,
                        flow,
                      }),
                    );
                    return;
                  }
                  onChange(
                    replaceBinding(spec, {
                      id: binding?.id ?? createElementId(),
                      elementId,
                      trigger: slot.trigger,
                      eventId: next,
                    }),
                  );
                }}
              >
                <option value="">未配置</option>
                <option value="inline">单独编排</option>
                {events.map((flow) => (
                  <option key={flow.id} value={flow.id}>
                    {flow.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="h-7 shrink-0 px-2 text-xs text-[#1677ff]"
                onClick={() => {
                  if (referenced) {
                    onEditLibrary(referenced);
                    return;
                  }
                  const flow = binding?.flow ?? {
                    id: createElementId(),
                    name: slot.label,
                    trigger: slot.trigger,
                    nodes: [],
                    edges: [],
                  };
                  onEditInline(elementId, slot.trigger, flow);
                }}
              >
                编排
              </button>
            </div>
            <p className="mt-1 text-[11px] text-[#8c8c8c]">
              {referenced ? `引用「${referenced.name}」，改动会作用到所有引用` : binding?.flow ? `单独编排 · ${nodeCount(binding.flow)} 个节点` : "未配置"}
            </p>
          </div>
        );
      })}
    </div>
  );
}
