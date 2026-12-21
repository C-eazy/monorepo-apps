import type { HeadingProps } from "@ai-admin/page-schema";
import { Typography } from "antd";

export function HeadingView({ props }: { props: HeadingProps }) {
  return (
    <div>
      <Typography.Title level={3} style={{ marginBottom: 4 }}>
        {props.title}
      </Typography.Title>
      {props.description ? (
        <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
          {props.description}
        </Typography.Paragraph>
      ) : null}
    </div>
  );
}
