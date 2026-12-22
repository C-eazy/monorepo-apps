import type { Spec as JsonRenderSpec } from "@json-render/core";
import type { Spec } from "@ai-admin/page-schema";

/** 把现行页面 Spec 转成 json-render 的扁平元素树，并把节点 id 写入 props。 */
export function toJsonRenderSpec(spec: Spec): JsonRenderSpec {
  return {
    root: spec.root,
    state: spec.state,
    elements: Object.fromEntries(
      Object.entries(spec.elements).map(([id, element]) => [
        id,
        {
          type: element.type,
          props: { ...element.props, id },
          children: element.type === "Tabs" ? [] : (element.children ?? []),
        },
      ]),
    ),
  };
}
