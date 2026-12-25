import { SpecSchema, specHasSplit, type Spec } from "@ai-admin/page-schema";
import { JSONUIProvider, Renderer, type ComponentRenderProps } from "@json-render/react";
import { Alert, Spin } from "antd";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PageFillProvider } from "../components/layout/Layout";
import { PageDataProvider, usePageDataContext } from "../components/page/page-data";
import { PageRuntime, useEventRunner } from "../components/page/page-runtime";
import { JsonRenderPageContext } from "./context";
import { registry } from "./registry";
import { toJsonRenderSpec } from "./to-spec";

function PageLoadGate({ rootId, children }: { rootId: string; children: ReactNode }) {
  const runner = useEventRunner();
  const data = usePageDataContext();
  const needsLoad = runner.has(rootId, "load");
  const [ready, setReady] = useState(!needsLoad);
  const started = useRef(false);

  useEffect(() => {
    if (!needsLoad || started.current) {
      return;
    }
    started.current = true;
    void runner.run(rootId, "load", {}, data.sourceId).finally(() => setReady(true));
  }, [data.sourceId, needsLoad, rootId, runner]);

  if (!ready) {
    return (
      <div className="admin-page-gate">
        <Spin tip="正在准备页面数据">
          <div style={{ minHeight: 160 }} />
        </Spin>
      </div>
    );
  }
  return (
    <div className="admin-page-gate is-ready">
      {needsLoad && data.error ? (
        <Alert type="error" message={`页面加载失败：${data.error}`} style={{ marginBottom: 12 }} />
      ) : null}
      {children}
    </div>
  );
}

function UnknownNode({ element }: ComponentRenderProps) {
  return <Alert type="error" message={`不支持的组件类型：${element.type}`} />;
}

/** 接受现行页面 Spec，用 json-render 画出整页。 */
export function JsonRenderPage({ spec }: { spec: Spec }) {
  const parsed = useMemo(() => SpecSchema.safeParse(spec), [spec]);
  const pageSpec = parsed.success ? parsed.data : null;
  const renderSpec = useMemo(() => (pageSpec ? toJsonRenderSpec(pageSpec) : null), [pageSpec]);
  const fill = pageSpec ? specHasSplit(pageSpec) : false;

  if (!pageSpec || !renderSpec) {
    return <Alert type="error" message="页面规格无效，无法渲染" />;
  }

  return (
    <JsonRenderPageContext.Provider value={{ spec: pageSpec, renderSpec }}>
      <PageFillProvider fill={fill}>
        <div
          className={fill ? "page-fill" : undefined}
          style={fill ? { height: "100%", minHeight: 0, flex: 1, display: "flex", flexDirection: "column" } : undefined}
        >
          <PageRuntime spec={pageSpec}>
            <PageDataProvider id="page" source={pageSpec.source}>
              <PageLoadGate rootId={pageSpec.root}>
                <JSONUIProvider registry={registry} initialState={pageSpec.state ?? {}}>
                  <Renderer spec={renderSpec} registry={registry} fallback={UnknownNode} />
                </JSONUIProvider>
              </PageLoadGate>
            </PageDataProvider>
          </PageRuntime>
        </div>
      </PageFillProvider>
    </JsonRenderPageContext.Provider>
  );
}
