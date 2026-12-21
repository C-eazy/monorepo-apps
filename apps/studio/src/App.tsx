import { Studio } from "./editor/Studio";
import { useStudioRoute } from "./navigation/route";
import { PageList } from "./pages/PageList";
import { DraftPreview, PagePreview } from "./pages/PagePreview";
import { TemplateList } from "./pages/TemplateList";

export default function App() {
  const route = useStudioRoute();
  if (route.kind === "preview") {
    return <PagePreview pageId={route.id} />;
  }
  if (route.kind === "draft") {
    return <DraftPreview documentId={route.id} />;
  }
  if (route.kind === "page") {
    return <Studio documentId={route.id} kind="page" />;
  }
  if (route.kind === "template") {
    return <Studio documentId={route.id} kind="template" />;
  }
  if (route.kind === "templates") {
    return <TemplateList />;
  }
  return <PageList />;
}
