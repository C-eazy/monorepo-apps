import { SpecSchema, type Spec } from "@ai-admin/page-schema";

export type DraftKind = "page" | "template";

export type Draft = {
  kind: DraftKind;
  name: string;
  version: number;
  dirty: boolean;
  savedAt: number;
  spec: Spec;
};

export function draftKey(id: string) {
  return `studio-preview:${id}`;
}

export function writeDraft(id: string, draft: Omit<Draft, "savedAt">) {
  try {
    window.localStorage.setItem(draftKey(id), JSON.stringify({ ...draft, savedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

export function readDraft(id: string): Draft | null {
  const text = window.localStorage.getItem(draftKey(id));
  if (!text) {
    return null;
  }
  try {
    const value = JSON.parse(text) as Partial<Draft>;
    const spec = SpecSchema.safeParse(value.spec);
    if (!spec.success) {
      return null;
    }
    return {
      kind: value.kind === "template" ? "template" : "page",
      name: typeof value.name === "string" ? value.name : "",
      version: typeof value.version === "number" ? value.version : 0,
      dirty: value.dirty === true,
      savedAt: typeof value.savedAt === "number" ? value.savedAt : 0,
      spec: spec.data,
    };
  } catch {
    return null;
  }
}
