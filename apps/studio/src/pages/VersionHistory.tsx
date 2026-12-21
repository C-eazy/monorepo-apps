import { Button, DialogView } from "@ai-admin/component-kit";
import type { ButtonProps, Spec } from "@ai-admin/page-schema";
import { useEffect, useState } from "react";
import {
  formatPageTime,
  listPageVersions,
  restorePageVersion,
  type PageRecord,
} from "../api/pages";

function buttonProps(title: string, action: string): ButtonProps {
  return { title, description: "", action };
}

export function VersionHistory<T extends { version: number; schema: Spec } = PageRecord>({
  pageId,
  currentVersion,
  onClose,
  onRestored,
  listVersions = listPageVersions,
  restoreVersion = restorePageVersion as unknown as (id: string, version: number) => Promise<T>,
}: {
  pageId: string;
  currentVersion: number;
  onClose: () => void;
  onRestored: (page: T) => void;
  listVersions?: (id: string) => Promise<{ id: string; version: number; createdAt: string }[]>;
  restoreVersion?: (id: string, version: number) => Promise<T>;
}) {
  const [versions, setVersions] = useState<{ id: string; version: number; createdAt: string }[] | null>(null);
  const [error, setError] = useState("");
  const [busyVersion, setBusyVersion] = useState<number | null>(null);
  const [pendingVersion, setPendingVersion] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    listVersions(pageId)
      .then((items) => {
        if (!cancelled) {
          setVersions(items);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "历史版本加载失败");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [listVersions, pageId]);

  const restore = async (version: number) => {
    setBusyVersion(version);
    setError("");
    try {
      const page = await restoreVersion(pageId, version);
      onRestored(page);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "恢复失败");
      setBusyVersion(null);
    }
  };

  return (
    <>
      <DialogView
        id={`history-${pageId}`}
        props={{ title: "历史版本", width: 560 }}
        open
        onClose={onClose}
        footer={<Button variant="default" props={buttonProps("关闭", "close")} onAction={onClose} />}
      >
        {error ? <p className="text-xs text-[#cf1322]">{error}</p> : null}
        {versions === null && !error ? <p className="text-xs text-[#8c8c8c]">正在加载历史版本</p> : null}
        {versions?.length === 0 ? <p className="text-xs text-[#8c8c8c]">还没有历史版本</p> : null}
        <div className="flex flex-col gap-2">
          {versions?.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 rounded border border-[#f0f0f0] px-3 py-2">
              <div>
                <div className="text-sm text-[#262626]">V{item.version}</div>
                <div className="text-xs text-[#8c8c8c]">{formatPageTime(item.createdAt)}</div>
              </div>
              {item.version === currentVersion ? (
                <span className="text-xs text-[#1677ff]">当前</span>
              ) : (
                <Button
                  variant="link"
                  disabled={busyVersion !== null}
                  props={buttonProps("恢复", "restore")}
                  onAction={() => setPendingVersion(item.version)}
                />
              )}
            </div>
          ))}
        </div>
      </DialogView>
      {pendingVersion != null ? (
        <DialogView
          id={`restore-${pageId}-${pendingVersion}`}
          props={{ title: "恢复版本", width: 420 }}
          open
          onClose={() => {
            if (busyVersion == null) {
              setPendingVersion(null);
            }
          }}
          footer={
            <>
              <Button
                variant="default"
                disabled={busyVersion != null}
                props={buttonProps("取消", "cancel")}
                onAction={() => setPendingVersion(null)}
              />
              <Button
                disabled={busyVersion != null}
                loading={busyVersion != null}
                props={buttonProps("恢复", "confirm")}
                onAction={() => restore(pendingVersion)}
              />
            </>
          }
        >
          <p className="text-sm text-[#262626]">恢复到 V{pendingVersion}？当前内容会保留为新的历史版本。</p>
        </DialogView>
      ) : null}
    </>
  );
}
