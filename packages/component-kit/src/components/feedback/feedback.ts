import { App } from "antd";
import { useMemo } from "react";

export function useFeedback() {
  const { message, modal } = App.useApp();
  return useMemo(
    () => ({
      success: (content: string) => void message.success(content),
      error: (content: string) => void message.error(content),
      confirm: (title: string, content?: string, danger = false) =>
        new Promise<boolean>((resolve) => {
          modal.confirm({
            title,
            content,
            okText: "确定",
            cancelText: "取消",
            okButtonProps: danger ? { danger: true } : undefined,
            onOk: () => resolve(true),
            onCancel: () => resolve(false),
          });
        }),
    }),
    [message, modal],
  );
}
