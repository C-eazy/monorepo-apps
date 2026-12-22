import { Spin } from "antd";

/** 确认登录时的整页等待。失败时只显示原因，不再转圈。 */
export function SessionLoading({ error }: { error?: string }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "#f3f4f6",
        color: "#5c6570",
        fontFamily: '"Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
      }}
    >
      {error ? (
        <p style={{ margin: 0, fontSize: 15 }}>{error}</p>
      ) : (
        <div style={{ display: "grid", justifyItems: "center", gap: 16 }}>
          <Spin size="large" />
          <p style={{ margin: 0, fontSize: 14 }}>正在确认登录</p>
        </div>
      )}
    </div>
  );
}
