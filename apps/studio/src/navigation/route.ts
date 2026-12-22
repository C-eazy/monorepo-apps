import { useEffect, useState } from "react";

export type StudioRoute =
  | { kind: "pages" }
  | { kind: "page"; id: string }
  | { kind: "templates" }
  | { kind: "template"; id: string }
  | { kind: "access" }
  | { kind: "preview"; id: string }
  | { kind: "draft"; id: string };

const documentId = "([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})";
const pagePath = new RegExp(`^/pages/${documentId}$`, "i");
const templatePath = new RegExp(`^/templates/${documentId}$`, "i");
const previewPath = new RegExp(`^/preview/${documentId}$`, "i");
const draftPath = new RegExp(`^/draft/${documentId}$`, "i");

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const routeChange = "studio:routechange";

function toUrl(path: string) {
  return `${base}${path}`;
}

function currentPath() {
  const path = window.location.pathname.slice(base.length).replace(/\/$/, "");
  return path || "/pages";
}

export function parseStudioPath(path: string): StudioRoute {
  if (path === "/templates") {
    return { kind: "templates" };
  }
  if (path === "/access") {
    return { kind: "access" };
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

// 旧的 #/pages/... 链接转成普通路径，书签和已分享的地址继续可用。
function migrateHashUrl() {
  const hash = window.location.hash;
  if (hash.startsWith("#/")) {
    window.history.replaceState(null, "", toUrl(hash.slice(1)));
  }
}

export function useStudioRoute() {
  const [route, setRoute] = useState<StudioRoute>(() => {
    migrateHashUrl();
    return parseStudioPath(currentPath());
  });
  useEffect(() => {
    const sync = () => setRoute(parseStudioPath(currentPath()));
    window.addEventListener("popstate", sync);
    window.addEventListener(routeChange, sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener(routeChange, sync);
    };
  }, []);
  return route;
}

function navigate(path: string) {
  if (currentPath() === path) {
    return;
  }
  window.history.pushState(null, "", toUrl(path));
  window.dispatchEvent(new Event(routeChange));
}

export function openPageList() {
  navigate("/pages");
}

export function openPageEditor(id: string) {
  navigate(`/pages/${id}`);
}

export function openPagePreview(id: string) {
  window.open(toUrl(`/preview/${id}`), "_blank");
}

export function openDraftPreview(id: string) {
  window.open(toUrl(`/draft/${id}`), `studio-draft-${id}`);
}

export function openTemplateList() {
  navigate("/templates");
}

export function openAccessManagement() {
  navigate("/access");
}

export function openTemplateEditor(id: string) {
  navigate(`/templates/${id}`);
}
