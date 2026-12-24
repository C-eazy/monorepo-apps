import { useState, type DragEvent, type ReactNode } from "react";

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) {
    return items;
  }
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function useRowDrag(onMove: (from: string, to: string) => void) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const start = (id: string) => (event: DragEvent) => {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
    setDragging(id);
  };

  const end = () => {
    setDragging(null);
    setOver(null);
  };

  const overRow = (id: string) => (event: DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (over !== id) {
      setOver(id);
    }
  };

  const drop = (id: string) => (event: DragEvent) => {
    event.preventDefault();
    const from = event.dataTransfer.getData("text/plain") || dragging;
    if (from) {
      onMove(from, id);
    }
    end();
  };

  return { dragging, over, start, end, overRow, drop };
}

export function DragHandle({
  label,
  onDragStart,
  onDragEnd,
}: {
  label: string;
  onDragStart: (event: DragEvent<HTMLButtonElement>) => void;
  onDragEnd: () => void;
}) {
  return (
    <button
      type="button"
      draggable
      aria-label={label}
      title="拖动调整顺序"
      className="flex h-7 w-5 shrink-0 cursor-grab items-center justify-center text-[#bfbfbf] active:cursor-grabbing"
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <Grip />
    </button>
  );
}

export function dragRowClass(active: boolean, over: boolean) {
  if (active) {
    return "bg-[#e6f4ff]";
  }
  if (over) {
    return "bg-[#f5f5f5]";
  }
  return "";
}

function Grip(): ReactNode {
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
