import { useDraggable } from "@dnd-kit/core";
import { componentCatalog, type ComponentType } from "@ai-admin/page-schema";
import { useState } from "react";
import { MaterialIcon, materialLabel } from "./materials";

export function Palette({
  dragMoved,
  onAdd,
}: {
  dragMoved: { current: boolean };
  onAdd: (type: ComponentType) => void;
}) {
  const [query, setQuery] = useState("");
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const keyword = query.trim();
  const groups = [
    {
      title: "布局",
      items: componentCatalog.filter((item) => item.grain === "layout" && item.type !== "Tab"),
    },
    {
      title: "数据",
      items: componentCatalog.filter((item) => item.grain === "data"),
    },
    {
      title: "内容",
      items: componentCatalog.filter((item) => item.grain === "block"),
    },
  ]
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => materialLabel[item.type].includes(keyword)),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <aside className="flex min-h-0 flex-col border-r border-[#f0f0f0] bg-white">
      <div className="flex h-10 items-center border-b border-[#f0f0f0] px-3 text-[13px] font-medium">组件</div>
      <div className="px-3 py-2">
        <input
          className="h-8 w-full rounded border border-[#d9d9d9] bg-white px-2 text-xs outline-none focus:border-[#1677ff]"
          placeholder="输入关键字查询组件"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-auto pb-3">
        {groups.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-[#8c8c8c]">没有匹配的组件</p>
        ) : (
          groups.map((group) => {
            const open = keyword.length > 0 || !closed[group.title];
            return (
              <section key={group.title}>
                <button
                  type="button"
                  className="flex h-8 w-full items-center justify-between px-3 text-left text-xs text-[#8c8c8c]"
                  onClick={() => setClosed((current) => ({ ...current, [group.title]: open }))}
                >
                  {group.title}
                  <span>{open ? "▴" : "▾"}</span>
                </button>
                {open ? (
                  <div className="grid grid-cols-2 gap-2 px-3 pb-2">
                    {group.items.map((item) => (
                      <PaletteItem
                        key={item.type}
                        type={item.type}
                        description={item.description}
                        dragMoved={dragMoved}
                        onAdd={onAdd}
                      />
                    ))}
                  </div>
                ) : null}
              </section>
            );
          })
        )}
      </div>
    </aside>
  );
}

function PaletteItem({
  type,
  description,
  dragMoved,
  onAdd,
}: {
  type: ComponentType;
  description: string;
  dragMoved: { current: boolean };
  onAdd: (type: ComponentType) => void;
}) {
  const drag = useDraggable({
    id: `palette:${type}`,
    data: { kind: "palette", type },
  });

  return (
    <div
      ref={drag.setNodeRef}
      {...drag.attributes}
      {...drag.listeners}
      title={description}
      onClick={() => {
        if (dragMoved.current) {
          return;
        }
        onAdd(type);
      }}
      className={`flex h-8 cursor-grab items-center gap-1.5 rounded border border-[#f0f0f0] bg-white px-2 text-[#262626] hover:border-[#1677ff] hover:text-[#1677ff] active:cursor-grabbing ${
        drag.isDragging ? "opacity-40" : ""
      }`}
    >
      <span className="text-[#8c8c8c]">
        <MaterialIcon type={type} size={14} />
      </span>
      <span className="truncate text-xs leading-none">{materialLabel[type]}</span>
    </div>
  );
}
