import { Button, HeadingView } from "@ai-admin/component-kit";
import type { ButtonProps } from "@ai-admin/page-schema";
import type { ReactNode } from "react";
import { openPageList, openTemplateList } from "../navigation/route";

function buttonProps(title: string, action: string): ButtonProps {
  return { title, description: "", action };
}

export function ManagementHeader({
  title,
  current,
  action,
}: {
  title: string;
  current: "pages" | "templates";
  action: ReactNode;
}) {
  return (
    <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#f0f0f0] bg-white px-4 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <HeadingView props={{ title, description: "" }} />
        <div className="flex items-center gap-2">
          <Button
            variant={current === "pages" ? "primary" : "default"}
            props={buttonProps("页面", "pages")}
            onAction={openPageList}
          />
          <Button
            variant={current === "templates" ? "primary" : "default"}
            props={buttonProps("模板", "templates")}
            onAction={openTemplateList}
          />
        </div>
      </div>
      {action}
    </header>
  );
}
