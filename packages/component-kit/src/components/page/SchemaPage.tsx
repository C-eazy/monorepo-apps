import type { Spec } from "@ai-admin/page-schema";
import { JsonRenderPage } from "../../json-render/JsonRenderPage";

export function SchemaPage({ spec }: { spec: Spec }) {
  return <JsonRenderPage spec={spec} />;
}
