import type { TemplateCategory } from "../api/templates";

function Bar({ className }: { className: string }) {
  return <div className={`rounded-sm bg-[#e8e8e8] ${className}`} />;
}

export function TemplateCover({ category }: { category: TemplateCategory | "blank" }) {
  return (
    <div className="flex h-full flex-col gap-1.5 p-3">
      <Bar className="h-2 w-16 bg-[#d9d9d9]" />
      {category === "blank" ? (
        <div className="flex flex-1 items-center justify-center rounded-sm border border-dashed border-[#d9d9d9] text-[11px] text-[#bfbfbf]">
          自由搭建
        </div>
      ) : null}
      {category === "list" ? (
        <>
          <div className="flex gap-1.5">
            <Bar className="h-3 flex-1" />
            <Bar className="h-3 flex-1" />
            <Bar className="h-3 w-8 bg-[#91caff]" />
          </div>
          <div className="flex flex-1 flex-col gap-1 rounded-sm border border-[#f0f0f0] bg-white p-1.5">
            <Bar className="h-2 w-full bg-[#f0f0f0]" />
            <Bar className="h-2 w-full" />
            <Bar className="h-2 w-full" />
            <Bar className="h-2 w-3/4" />
          </div>
        </>
      ) : null}
      {category === "form" ? (
        <div className="flex flex-1 flex-col gap-1.5 rounded-sm border border-[#f0f0f0] bg-white p-1.5">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-1.5">
              <Bar className="h-2 w-8" />
              <Bar className="h-3 flex-1 bg-[#f0f0f0]" />
            </div>
          ))}
          <div className="mt-auto flex justify-end gap-1">
            <Bar className="h-3 w-8" />
            <Bar className="h-3 w-8 bg-[#91caff]" />
          </div>
        </div>
      ) : null}
      {category === "detail" ? (
        <>
          <div className="flex gap-2">
            <Bar className="h-2 w-10 bg-[#91caff]" />
            <Bar className="h-2 w-10" />
          </div>
          <div className="grid flex-1 grid-cols-2 gap-1 rounded-sm border border-[#f0f0f0] bg-white p-1.5">
            {[0, 1, 2, 3, 4, 5].map((cell) => (
              <Bar key={cell} className={`h-2 ${cell % 2 ? "w-full" : "w-2/3"}`} />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
