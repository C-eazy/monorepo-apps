import { Button, Card, Tag, Typography } from "antd";
import type { ReactNode } from "react";

export type InfoCardTag = {
  label: string;
  color?: "default" | "success" | "processing" | "warning" | "error" | "blue" | "purple" | "cyan" | "gold";
};

export type InfoCardMeta = {
  label: string;
  value: string;
};

export type InfoCardAction = {
  key: string;
  label: string;
  danger?: boolean;
  disabled?: boolean;
  loading?: boolean;
};

export function InfoCard({
  title,
  description,
  emptyDescription = "暂无说明",
  tags = [],
  meta = [],
  actions = [],
  cover,
  loading = false,
  onOpen,
  onAction,
}: {
  title: string;
  description?: string;
  emptyDescription?: string;
  tags?: InfoCardTag[];
  meta?: InfoCardMeta[];
  actions?: InfoCardAction[];
  cover?: ReactNode;
  loading?: boolean;
  onOpen?: () => void;
  onAction?: (key: string) => void;
}) {
  return (
    <Card
      size="small"
      hoverable={Boolean(onOpen) && !loading}
      loading={loading}
      cover={
        cover ? (
          <div
            onClick={onOpen}
            style={{ height: 112, background: "#fafafa", borderBottom: "1px solid #f0f0f0", cursor: onOpen ? "pointer" : undefined }}
          >
            {cover}
          </div>
        ) : undefined
      }
      actions={actions.map((action) => (
        <Button
          key={action.key}
          type="link"
          size="small"
          danger={action.danger}
          disabled={action.disabled}
          loading={action.loading}
          onClick={(event) => {
            event.stopPropagation();
            onAction?.(action.key);
          }}
        >
          {action.label}
        </Button>
      ))}
      styles={{ body: { padding: 12 } }}
    >
      <div onClick={onOpen} style={{ cursor: onOpen ? "pointer" : undefined, display: "flex", flexDirection: "column", gap: 8 }}>
        <Typography.Text strong ellipsis={{ tooltip: title }} style={{ fontSize: 14 }}>
          {title}
        </Typography.Text>
        {tags.length ? (
          <div style={{ display: "flex", flexWrap: "wrap", rowGap: 4 }}>
            {tags.map((tag) => (
              <Tag key={tag.label} color={tag.color} bordered={false}>
                {tag.label}
              </Tag>
            ))}
          </div>
        ) : null}
        <Typography.Paragraph
          type="secondary"
          ellipsis={{ rows: 2, tooltip: description || undefined }}
          style={{ marginBottom: 0, fontSize: 12, minHeight: 40 }}
        >
          {description || emptyDescription}
        </Typography.Paragraph>
        {meta.length ? (
          <div style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: 8, rowGap: 2, fontSize: 12 }}>
            {meta.map((item) => (
              <div key={item.label} style={{ display: "contents" }}>
                <span style={{ color: "#8c8c8c" }}>{item.label}</span>
                <Typography.Text ellipsis={{ tooltip: item.value }} style={{ fontSize: 12 }}>
                  {item.value}
                </Typography.Text>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
