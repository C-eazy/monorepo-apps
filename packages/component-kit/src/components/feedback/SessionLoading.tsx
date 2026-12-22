import { Spin } from "antd";

/** 确认登录时的整页等待。失败时只显示原因，不再转圈。 */
export function SessionLoading({ error }: { error?: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-[#f3f4f6] font-[Segoe_UI,PingFang_SC,Microsoft_YaHei,sans-serif] text-[#5c6570]">
      {error ? (
        <p className="m-0 text-[15px]">{error}</p>
      ) : (
        <div className="grid justify-items-center gap-4">
          <Spin size="large" />
          <p className="m-0 text-sm">正在确认登录</p>
        </div>
      )}
    </div>
  );
}
