import { useDndContext, useDraggable, useDroppable } from "@dnd-kit/core";
import {
  Button,
  Card,
  Dialog,
  Column,
  Grid,
  Heading,
  Row,
  SearchBar,
  Split,
  SplitDesignProvider,
  Stack,
  Tab,
  Tabs,
  useSplitPaneFill,
  PageDataProvider,
  PageForm,
  PageRuntime,
  Gantt,
  reloadScopedTables,
  useEventRunner,
  useSourceRegistry,
  sampleGanttLinks,
  sampleGanttRecords,
  sampleTreeRecords,
  nestTreeRecords,
  Table,
  Toolbar,
  usePageDataContext,
} from "@ai-admin/component-kit";
import { readChildren, specHasSplit, type Spec, type SpecElement } from "@ai-admin/page-schema";
import { isSplitPane } from "../spec/page-state";
import { useEffect, useState, type ReactNode } from "react";
import { MaterialIcon, materialLabel } from "./materials";

export function Canvas({
  spec,
  selectedId,
  crumbs,
  onSelect,
  onRemove,
}: {
  spec: Spec;
  selectedId: string | null;
  crumbs: { id: string; label: string }[];
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const [specOpen, setSpecOpen] = useState(false);

  return (
    <main
      className="min-h-0 overflow-auto"
      style={{
        backgroundColor: "#f3f4f6",
        backgroundImage: "radial-gradient(#d4d4d8 1px, transparent 1px)",
        backgroundSize: "18px 18px",
      }}
    >
      <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[#f0f0f0] bg-white px-4 py-2">
        <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto text-xs text-muted-foreground">
          {crumbs.map((crumb, index) => (
            <span key={crumb.id} className="flex shrink-0 items-center gap-1">
              {index > 0 ? <span className="text-[#d9d9d9]">&gt;</span> : null}
              <button
                type="button"
                className={`shrink-0 hover:text-[#1677ff] ${crumb.id === selectedId ? "text-[#1677ff]" : ""}`}
                onClick={() => onSelect(crumb.id)}
              >
                {crumb.label}
              </button>
            </span>
          ))}
        </nav>
        <button
          type="button"
          className="shrink-0 rounded-md border border-[#d9d9d9] bg-white px-2.5 py-1 text-xs text-foreground hover:border-[#1677ff] hover:text-[#1677ff]"
          onClick={() => setSpecOpen(true)}
        >
          查看 JSON
        </button>
      </div>
      {specOpen ? <SpecDialog spec={spec} onClose={() => setSpecOpen(false)} /> : null}
      <PageRuntime spec={spec} design>
        <PageDataProvider id="page" source={spec.source}>
          <SplitDesignProvider design>
            <CanvasSheet
              spec={spec}
              selectedId={selectedId}
              onSelect={onSelect}
              onRemove={onRemove}
            />
          </SplitDesignProvider>
        </PageDataProvider>
      </PageRuntime>
    </main>
  );
}

function CanvasSheet({
  spec,
  selectedId,
  onSelect,
  onRemove,
}: {
  spec: Spec;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const root = spec.elements[spec.root];
  const children = readChildren(root) ?? [];
  const { over } = useDndContext();
  const intoId = `into:${spec.root}`;
  const into = useDroppable({
    id: intoId,
    disabled: readChildren(root) === null,
    data: { parentId: spec.root, index: children.length, depth: 0 },
  });
  const highlighted = over?.id === intoId;
  const pageData = usePageDataContext();

  return (
    <div className="px-6 py-4 pb-12">
      <div
        ref={into.setNodeRef}
        onClick={() => onSelect(spec.root)}
        className={`relative mx-auto min-h-[680px] w-full min-w-[760px] max-w-[920px] rounded-lg border border-[#ececec] bg-white p-8 shadow-[0_8px_30px_rgba(0,0,0,0.06)] ${
          highlighted ? "bg-[#f0f7ff]" : ""
        } ${specHasSplit(spec) ? "flex flex-col" : ""}`}
      >
        {selectedId === spec.root ? (
          <span className="absolute -top-2.5 left-4 z-10 rounded bg-[#1677ff] px-1.5 py-0.5 text-[11px] leading-none text-white">
            页面
          </span>
        ) : null}
        {pageData.error ? (
          <p className="mb-3 text-xs text-[#cf1322]">{pageData.error}</p>
        ) : null}
        {root && readChildren(root) ? (
          children.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-md border border-dashed border-[#d9d9d9] text-sm text-muted-foreground">
              把左侧物料拖到这里
            </div>
          ) : (
            <LayoutBody element={root}>
              {children.map((childId, index) => (
                <CanvasNode
                  key={childId}
                  spec={spec}
                  id={childId}
                  parentId={spec.root}
                  index={index}
                  depth={1}
                  selectedId={selectedId}
                  onSelect={onSelect}
                  onRemove={onRemove}
                />
              ))}
            </LayoutBody>
          )
        ) : (
          <p className="text-sm text-muted-foreground">根节点必须是布局组件。</p>
        )}
      </div>
    </div>
  );
}

function CanvasNode({
  spec,
  id,
  parentId,
  index,
  depth,
  selectedId,
  onSelect,
  onRemove,
}: {
  spec: Spec;
  id: string;
  parentId: string;
  index: number;
  depth: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const element = spec.elements[id];
  const childIds = readChildren(element);
  const isLayout = childIds !== null;
  const { over } = useDndContext();
  const beforeId = `before:${parentId}:${index}:${id}`;
  const intoId = `into:${id}`;
  const before = useDroppable({
    id: beforeId,
    data: { parentId, index, depth: depth * 2 - 1, nodeId: id },
  });
  const into = useDroppable({
    id: intoId,
    disabled: !isLayout,
    data: { parentId: id, index: childIds?.length ?? 0, depth: depth * 2 },
  });
  const drag = useDraggable({
    id: `node:${id}`,
    data: element ? { kind: "node", id, type: element.type } : undefined,
    disabled: !element || spec.elements[parentId]?.type === "Split",
  });

  if (!element) {
    return null;
  }

  const selected = selectedId === id;
  const parent = spec.elements[parentId] ?? null;
  const fill = fillsWidth(element, parent);
  const pane = parent?.type === "Split";
  const overBefore = over?.id === beforeId;
  const overInto = over?.id === intoId;
  const isTable = element.type === "Table" || element.type === "TreeTable";

  const showFrame =
    childIds !== null && !isTable && (childIds.length === 0 || selected || overInto);

  return (
    <div
      ref={before.setNodeRef}
      data-node
      data-selected={selected ? "true" : "false"}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(id);
      }}
      className={`canvas-node relative rounded-md ${fill ? "w-full" : "w-fit max-w-full"} ${
        selected ? "z-10" : ""
      } ${pane ? "flex h-full min-h-0 flex-col" : ""}`}
      style={{ opacity: drag.isDragging ? 0.35 : 1 }}
    >
      {overBefore ? (
        <span className="absolute inset-x-1 top-0 z-10 h-0.5 rounded bg-[#1677ff]" />
      ) : null}
      <div
        className="canvas-toolbar absolute left-0 top-0 z-20 flex items-center gap-1 whitespace-nowrap rounded bg-white px-1.5 py-0.5 text-[11px] text-[#595959] shadow-sm ring-1 ring-[#d9d9d9]"
        style={{ transform: "translateY(calc(-100% - 4px))" }}
      >
        <div
          ref={drag.setNodeRef}
          {...drag.listeners}
          {...drag.attributes}
          className={`flex cursor-grab items-center gap-1 active:cursor-grabbing ${
            selected ? "text-[#1677ff]" : ""
          }`}
        >
          <Grip />
          <MaterialIcon type={element.type} size={12} />
          <span>{materialLabel[element.type]}</span>
        </div>
        {selected && !isSplitPane(spec, id) ? (
          <button
            type="button"
            className="text-[#8c8c8c] hover:text-[#cf1322]"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onRemove(id);
            }}
          >
            删除
          </button>
        ) : null}
      </div>
      {isTable && childIds ? (
        <div
          ref={into.setNodeRef}
          className={`rounded-md ${overInto ? "ring-2 ring-[#1677ff]" : ""} ${pane ? "min-h-0 flex-1" : ""}`}
        >
          {element.type === "Table" ? (
            <PageDataProvider id={element.id} source={element.props.source} role="table">
              <TableLeaf
                id={element.id}
                props={element.props}
                toolbar={tableToolbar(childIds, selected, overInto, spec, id, depth, selectedId, onSelect, onRemove)}
              />
            </PageDataProvider>
          ) : (
            <PageDataProvider id={element.id} source={element.props.source} role="table" listMode="all">
              <TreeTableLeaf
                id={element.id}
                props={element.props}
                toolbar={tableToolbar(childIds, selected, overInto, spec, id, depth, selectedId, onSelect, onRemove)}
              />
            </PageDataProvider>
          )}
        </div>
      ) : isLayout && childIds ? (
        <div
          ref={into.setNodeRef}
          className={`rounded-md ${showFrame ? "border border-dashed px-3 py-3" : ""} ${
            overInto
              ? "border-[#1677ff] bg-[#e6f4ff]"
              : selected
                ? "border-[#91caff]"
                : "border-[#e5e5e5]"
          } ${childIds.length === 0 ? "min-h-16" : ""} ${pane || element.type === "Split" ? "flex min-h-0 flex-1 flex-col" : ""}`}
        >
          {element.type === "Tabs" ? (
            <>
              <Tabs
                props={element.props}
                panes={childIds.map((childId, childIndex) => {
                  const child = spec.elements[childId];
                  return {
                    key: childId,
                    title: child?.type === "Tab" ? child.props.title : child ? materialLabel[child.type] : "页签",
                    content: (
                      <CanvasNode
                        spec={spec}
                        id={childId}
                        parentId={id}
                        index={childIndex}
                        depth={depth + 1}
                        selectedId={selectedId}
                        onSelect={onSelect}
                        onRemove={onRemove}
                      />
                    ),
                  };
                })}
              />
              {childIds.length === 0 ? (
                <p className="px-1 py-3 text-xs text-muted-foreground">拖入页签</p>
              ) : null}
            </>
          ) : (
            <LayoutBody element={element}>
              {childIds.length === 0 ? (
                <p className="px-1 py-3 text-xs text-muted-foreground">拖入组件</p>
              ) : (
                childIds.map((childId, childIndex) => (
                  <CanvasNode
                    key={childId}
                    spec={spec}
                    id={childId}
                    parentId={id}
                    index={childIndex}
                    depth={depth + 1}
                    selectedId={selectedId}
                    onSelect={onSelect}
                    onRemove={onRemove}
                  />
                ))
              )}
            </LayoutBody>
          )}
        </div>
      ) : (
        <Leaf spec={spec} element={element} />
      )}
    </div>
  );
}

function tableToolbar(
  childIds: string[],
  selected: boolean,
  overInto: boolean,
  spec: Spec,
  parentId: string,
  depth: number,
  selectedId: string | null,
  onSelect: (id: string) => void,
  onRemove: (id: string) => void,
) {
  if (childIds.length === 0) {
    return selected || overInto ? <span className="text-xs text-muted-foreground">拖入工具栏</span> : null;
  }
  return childIds.map((childId, childIndex) => (
    <CanvasNode
      key={childId}
      spec={spec}
      id={childId}
      parentId={parentId}
      index={childIndex}
      depth={depth + 1}
      selectedId={selectedId}
      onSelect={onSelect}
      onRemove={onRemove}
    />
  ));
}

function TableLeaf({
  id,
  props,
  toolbar,
}: {
  id: string;
  props: Extract<SpecElement, { type: "Table" }>["props"];
  toolbar?: ReactNode;
}) {
  const data = usePageDataContext();
  const runner = useEventRunner();
  const paneFill = useSplitPaneFill();
  return (
    <div className={paneFill ? "flex min-h-0 flex-1 flex-col" : undefined}>
      {data.error ? <p className="mb-2 text-xs text-[#cf1322]">{data.error}</p> : null}
      <Table
        id={id}
        props={props}
        records={data.active || data.filled ? data.records : []}
        total={data.active || data.filled ? data.total : undefined}
        loading={data.loading}
        filled={data.filled}
        toolbar={toolbar}
        onPageChange={data.active ? data.changePage : undefined}
        onRefresh={data.active ? () => void data.reload() : undefined}
        onCellClick={(cell) => {
          if (runner.has(id, "cellClick")) {
            void runner.run(id, "cellClick", cell, data.sourceId, cell.record);
          }
        }}
        onCellChange={(cell) => {
          if (runner.has(id, "change")) {
            void runner.run(id, "change", cell, data.sourceId, cell.record);
          }
        }}
      />
    </div>
  );
}

function TreeTableLeaf({
  id,
  props,
  toolbar,
}: {
  id: string;
  props: Extract<SpecElement, { type: "TreeTable" }>["props"];
  toolbar?: ReactNode;
}) {
  const data = usePageDataContext();
  const runner = useEventRunner();
  const sourceRecords = data.active || data.filled ? data.records : sampleTreeRecords;
  const records = nestTreeRecords(sourceRecords, props);
  const paneFill = useSplitPaneFill();
  return (
    <div className={paneFill ? "flex min-h-0 flex-1 flex-col" : undefined}>
      {data.error ? <p className="mb-2 text-xs text-[#cf1322]">{data.error}</p> : null}
      <Table
        id={id}
        props={props}
        treeField={props.treeField}
        rowKey={props.rowKey ?? props.nodeKey}
        parentField={props.parentField}
        childrenKey={props.childrenKey}
        records={records}
        total={records.length}
        loading={data.loading}
        filled={data.filled}
        toolbar={toolbar}
        onRefresh={data.active ? () => void data.reload() : undefined}
        onCellClick={(cell) => {
          if (runner.has(id, "cellClick")) {
            void runner.run(id, "cellClick", cell, data.sourceId, cell.record);
          }
        }}
        onCellChange={(cell) => {
          if (runner.has(id, "change")) {
            void runner.run(id, "change", cell, data.sourceId, cell.record);
          }
        }}
      />
    </div>
  );
}

function fillsWidth(element: SpecElement, parent: SpecElement | null) {
  if (parent?.type === "Grid") {
    return true;
  }
  if (parent?.type === "Toolbar" && element.type === "Button") {
    return false;
  }
  const horizontal =
    parent?.type === "Row" ||
    (parent?.type === "Stack" && parent.props.direction === "horizontal");
  return !(horizontal && element.type === "Button");
}

function LayoutBody({
  element,
  children,
}: {
  element: SpecElement;
  children: ReactNode;
}) {
  switch (element.type) {
    case "Stack":
      return <Stack props={element.props}>{children}</Stack>;
    case "Row":
      return <Row props={element.props}>{children}</Row>;
    case "Column":
      return <Column props={element.props}>{children}</Column>;
    case "Grid":
      return <Grid props={element.props}>{children}</Grid>;
    case "Card":
      return <Card props={element.props}>{children}</Card>;
    case "Split":
      return <Split props={element.props}>{children}</Split>;
    case "Dialog":
      return (
        <Dialog id={element.id} props={element.props} design>
          {children}
        </Dialog>
      );
    case "Tab":
      return <Tab>{children}</Tab>;
    case "Service":
      return (
        <PageDataProvider id={element.id} source={element.props}>
          <CanvasServiceBody>{children}</CanvasServiceBody>
        </PageDataProvider>
      );
    case "Toolbar":
      return <Toolbar props={element.props}>{children}</Toolbar>;
    default:
      return <>{children}</>;
  }
}

function CanvasServiceBody({ children }: { children: ReactNode }) {
  const paneFill = useSplitPaneFill();
  return (
    <div className={`flex flex-col gap-3 ${paneFill ? "min-h-0 flex-1" : ""}`}>{children}</div>
  );
}

function Leaf({ element }: { spec: Spec; element: SpecElement }) {
  const data = usePageDataContext();
  const registry = useSourceRegistry();
  const runner = useEventRunner();
  const runSearch = (trigger: "search" | "reset", values: Record<string, unknown>) => {
    if (runner.has(element.id, trigger)) {
      return runner.run(element.id, trigger, values, data.sourceId);
    }
    return reloadScopedTables(registry, data.sourceId, values);
  };
  switch (element.type) {
    case "Heading":
      return <Heading props={element.props} />;
    case "Button":
      return (
        <Button props={element.props} design />
      );
    case "SearchBar":
      return (
        <div>
          {data.error ? <p className="mb-2 text-xs text-[#cf1322]">{data.error}</p> : null}
          <SearchBar props={element.props} onSearch={(values) => runSearch("search", values)} onReset={() => runSearch("reset", {})} />
        </div>
      );
    case "Form":
      return <PageForm id={element.id} props={element.props} />;
    case "Gantt":
      return (
        <Gantt
          props={element.props}
          records={data.active ? data.records : sampleGanttRecords}
          links={data.active ? [] : sampleGanttLinks}
        />
      );
    default:
      return null;
  }
}

function Grip() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true">
      <circle cx="2" cy="2" r="1" />
      <circle cx="2" cy="5" r="1" />
      <circle cx="2" cy="8" r="1" />
      <circle cx="7" cy="2" r="1" />
      <circle cx="7" cy="5" r="1" />
      <circle cx="7" cy="8" r="1" />
    </svg>
  );
}

function SpecDialog({ spec, onClose }: { spec: Spec; onClose: () => void }) {
  const text = JSON.stringify(spec, null, 2);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[80vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#f0f0f0] px-4 py-3">
          <h2 className="text-sm font-semibold">页面 JSON</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="rounded-md border border-[#d9d9d9] px-2.5 py-1 text-xs hover:border-[#1677ff] hover:text-[#1677ff]"
              onClick={() => void copy()}
            >
              {copied ? "已复制" : "复制"}
            </button>
            <button
              type="button"
              className="rounded-md px-2.5 py-1 text-xs text-[#595959] hover:bg-[#f5f5f5]"
              onClick={onClose}
            >
              关闭
            </button>
          </div>
        </div>
        <pre className="min-h-0 flex-1 overflow-auto p-4 text-xs leading-5 text-[#262626]">{text}</pre>
      </div>
    </div>
  );
}
