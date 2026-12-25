import type { ParentLink, Spec } from "@ai-admin/page-schema";

function tableChoices(spec: Spec, selfId: string) {
  return Object.values(spec.elements)
    .flatMap((element) => {
      if ((element.type !== "Table" && element.type !== "TreeTable") || element.id === selfId) {
        return [];
      }
      return [
        {
          id: element.id,
          title: element.props.title?.trim() || (element.type === "TreeTable" ? "树表" : "列表"),
        },
      ];
    });
}

export function ParentLinkForm({
  spec,
  tableId,
  value,
  onChange,
}: {
  spec: Spec;
  tableId: string;
  value: ParentLink | undefined;
  onChange: (value: ParentLink | undefined) => void;
}) {
  const choices = tableChoices(spec, tableId);
  const filters = value?.filters?.length ? value.filters : [{ field: "" }];
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[11px] leading-4 text-[#8c8c8c]">
        选一张上级表格后，这张表等上级当前行确定再查询。过滤条件把父表字段写到子表请求参数上。一张上级表可以带多张子表。
      </p>
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2">
        <span className="text-xs text-[#595959]">上级表格</span>
        <select
          className="h-7 rounded border border-[#d9d9d9] bg-white px-2 text-xs text-[#262626]"
          value={value?.table ?? ""}
          onChange={(event) => {
            const table = event.target.value;
            if (!table) {
              onChange(undefined);
              return;
            }
            onChange({ table, filters: value?.filters?.length ? value.filters : [{ field: "" }] });
          }}
        >
          <option value="">不关联</option>
          {choices.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
      </div>
      {value?.table ? (
        <div className="flex flex-col gap-2">
          {filters.map((filter, index) => (
            <div key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_28px] items-center gap-2">
              <input
                className="h-7 rounded border border-[#d9d9d9] px-2 text-xs"
                placeholder="子表参数"
                value={filter.param ?? ""}
                onChange={(event) => {
                  const next = filters.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, param: event.target.value } : item,
                  );
                  onChange({ table: value.table, filters: next });
                }}
              />
              <input
                className="h-7 rounded border border-[#d9d9d9] px-2 text-xs"
                placeholder="父表字段"
                value={filter.field}
                onChange={(event) => {
                  const next = filters.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, field: event.target.value } : item,
                  );
                  onChange({ table: value.table, filters: next });
                }}
              />
              <button
                type="button"
                className="text-xs text-[#8c8c8c] hover:text-[#cf1322]"
                onClick={() => {
                  const next = filters.filter((_, itemIndex) => itemIndex !== index);
                  onChange({ table: value.table, filters: next.length > 0 ? next : [{ field: "" }] });
                }}
              >
                删
              </button>
            </div>
          ))}
          <button
            type="button"
            className="self-start text-xs text-[#1677ff]"
            onClick={() => onChange({ table: value.table, filters: [...filters, { field: "" }] })}
          >
            添加过滤条件
          </button>
        </div>
      ) : null}
    </div>
  );
}
