import { JsonRenderPage } from "@ai-admin/component-kit";
import type { Spec } from "@ai-admin/page-schema";
import { useEffect, useState } from "react";
import { getPublishedPage } from "../api/pages";

function PageSkeleton() {
  return (
    <div className="admin-page-skeleton" aria-busy="true" aria-live="polite">
      <div className="admin-page-skeleton-title" />
      <div className="admin-page-skeleton-desc" />
      <div className="admin-page-skeleton-block" />
      <div className="admin-page-skeleton-block is-short" />
      <span className="sr-only">正在加载页面</span>
    </div>
  );
}

export function PublishedPage({ pageId }: { pageId: string }) {
  const [spec, setSpec] = useState<Spec | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setSpec(null);
    setError("");
    getPublishedPage(pageId)
      .then((page) => {
        if (!cancelled) {
          setSpec(page.schema);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "页面加载失败");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [pageId]);

  return (
    <div className="rounded-lg bg-white p-6">
      {error ? <div className="admin-page-enter text-admin-muted">{error}</div> : null}
      {!error && !spec ? <PageSkeleton /> : null}
      {spec ? (
        <div className="admin-page-enter">
          <JsonRenderPage spec={spec} />
        </div>
      ) : null}
    </div>
  );
}
