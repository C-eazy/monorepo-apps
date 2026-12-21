import { createElement, createElementId, type Spec } from "@ai-admin/page-schema";

export function createBlankPage(title: string): Spec {
  const rootId = createElementId();
  const headingId = createElementId();
  const root = createElement("Stack", rootId);
  const heading = createElement("Heading", headingId);
  if (root.type !== "Stack" || heading.type !== "Heading") {
    throw new Error("空白页面创建失败");
  }
  return {
    root: rootId,
    elements: {
      [rootId]: { ...root, children: [headingId] },
      [headingId]: { ...heading, props: { title, description: "" } },
    },
  };
}
