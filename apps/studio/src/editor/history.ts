import type { Spec } from "@ai-admin/page-schema";
import { useRef } from "react";
import type { TemplateSlot } from "../api/templates";

export type EditorSnapshot = {
  spec: Spec;
  slots?: TemplateSlot[];
  selectedId: string | null;
};

export function useEditorHistory() {
  const past = useRef<EditorSnapshot[]>([]);
  const future = useRef<EditorSnapshot[]>([]);
  const coalesceUntil = useRef(0);

  const reset = () => {
    past.current = [];
    future.current = [];
    coalesceUntil.current = 0;
  };

  const record = (current: EditorSnapshot, coalesce = false) => {
    const now = Date.now();
    if (!(coalesce && now < coalesceUntil.current)) {
      past.current.push(current);
      future.current = [];
    }
    coalesceUntil.current = coalesce ? now + 700 : 0;
  };

  const undo = (current: EditorSnapshot) => {
    const previous = past.current.pop();
    if (!previous) {
      return null;
    }
    future.current.push(current);
    coalesceUntil.current = 0;
    return previous;
  };

  const redo = (current: EditorSnapshot) => {
    const next = future.current.pop();
    if (!next) {
      return null;
    }
    past.current.push(current);
    coalesceUntil.current = 0;
    return next;
  };

  return { reset, record, undo, redo };
}

export function isTypingTarget(target: EventTarget | null) {
  const node = target instanceof HTMLElement ? target : document.activeElement;
  return node instanceof HTMLElement && Boolean(node.closest("input, textarea, select, [contenteditable='true']"));
}

export function isEditingText(event: KeyboardEvent) {
  return isTypingTarget(event.target) || isTypingTarget(document.activeElement);
}

export function hasTextSelection() {
  const selection = window.getSelection();
  return Boolean(selection && !selection.isCollapsed && selection.toString());
}

export function isModKey(event: KeyboardEvent) {
  return event.ctrlKey || event.metaKey;
}
