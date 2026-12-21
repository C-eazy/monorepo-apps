import { useEffect, useState } from "react";

export type StudioRoute =
  | { kind: "pages" }
  | { kind: "page"; id: string }
  | { kind: "templates" }
  | { kind: "template"; id: string }
  | { kind: "preview"; id: string }
  | { kind: "draft"; id: string };

const documentId = "([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})";
const pagePath = new RegExp(`^/pages/${documentId}$`, "i");
const templatePath = new RegExp(`^/templates/${documentId}$`, "i");
const previewPath = new RegExp(`^/preview/${documentId}$`, "i");
const draftPath = new RegExp(`^/draft/${documentId}$`, "i");

export function parseStudioHash(hash: string): StudioRoute {
  const path = hash.replace(/^#/, "") || "/pages";
  if (path === "/templates") {
    return { kind: "templates" };
  }
  const preview = previewPath.exec(path);
  if (preview) {
    return { kind: "preview", id: preview[1] };
  }
  const draft = draftPath.exec(path);
  if (draft) {
    return { kind: "draft", id: draft[1] };
  }
  const template = templatePath.exec(path);
  if (template) {
    return { kind: "template", id: template[1] };
  }
  const page = pagePath.exec(path);
  if (page) {
    return { kind: "page", id: page[1] };
  }
  return { kind: "pages" };
}

export function useStudioRoute() {
  const [route, setRoute] = useState<StudioRoute>(() => parseStudioHash(window.location.hash));
  useEffect(() => {
    const sync = () => setRoute(parseStudioHash(window.location.hash));
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return route;
}

export function openPageList() {
  window.location.hash = "#/pages";
}

export function openPageEditor(id: string) {
  window.location.hash = `#/pages/${id}`;
}

export function openPagePreview(id: string) {
  window.open(`${window.location.pathname}${window.location.search}#/preview/${id}`, "_blank");
}

export function openDraftPreview(id: string) {
  window.open(`${window.location.pathname}${window.location.search}#/draft/${id}`, `studio-draft-${id}`);
}

export function openTemplateList() {
  window.location.hash = "#/templates";
}

export function openTemplateEditor(id: string) {
  window.location.hash = `#/templates/${id}`;
}
