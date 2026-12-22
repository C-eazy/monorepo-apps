import type { Spec as JsonRenderSpec } from "@json-render/core";
import type { Spec } from "@ai-admin/page-schema";
import { createContext, useContext } from "react";

export type JsonRenderPageContextValue = {
  spec: Spec;
  renderSpec: JsonRenderSpec;
};

export const JsonRenderPageContext = createContext<JsonRenderPageContextValue | null>(null);

export function useJsonRenderPage() {
  const value = useContext(JsonRenderPageContext);
  if (!value) {
    throw new Error("useJsonRenderPage 必须在 JsonRenderPage 里使用");
  }
  return value;
}
