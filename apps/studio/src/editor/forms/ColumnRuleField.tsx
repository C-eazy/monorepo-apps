import { conditionOpLabels, conditionOps, type Condition } from "@ai-admin/page-schema";

const fieldClass =
  "h-7 w-full min-w-0 rounded border border-[#d9d9d9] bg-white px-2 text-xs outline-none focus:border-[#1677ff]";

const functionFallback = "(row, page) => true";

type RuleMode = "switch" | "condition" | "function";

function isCondition(value: unknown): value is Condition {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return typeof record.path === "string" && typeof record.op === "string";
}

function readMode(value: unknown): RuleMode {
  if (typeof value === "string" && value.trim() !== "true" && value.trim() !== "false") {
    return "function";
  }
  if (isCondition(value) || (Array.isArray(value) && value.some(isCondition))) {
    return "condition";
  }
  return "switch";
}

function switchOn(value: unknown, editable: boolean) {
  if (value === true || value === "true") {
    return true;
  }
  if (value === false || value === "false") {
    return false;
  }
  return editable;
}

function readConditions(value: unknown): Condition[] {
  if (Array.isArray(value)) {
    const list = value.filter(isCondition);
    return list.length > 0 ? list : [{ path: "", op: "present" }];
  }
  if (isCondition(value)) {
    return [value];
  }
  return [{ path: "", op: "present" }];
}

function writeConditions(list: Condition[]): Condition | Condition[] {
  return list.length === 1 ? list[0] : list;
}

function emptyCondition(): Condition {
  return { path: "", op: "eq", value: "" };
}

export function ColumnRuleField({
  label,
  name,
  value,
  onChange,
}: {
  label: string;
  name: "required" | "editable";
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const editable = name === "editable";
  const mode = readMode(value);
  const conditions = readConditions(value);

  const setMode = (next: RuleMode) => {
    if (next === mode) {
      return;
    }
    if (next === "switch") {
      onChange(editable);
      return;
    }
    if (next === "condition") {
      onChange(editable ? { path: "$isNew", op: "eq", value: "true" } : emptyCondition());
      return;
    }
    onChange(typeof value === "string" && value.trim() ? value : functionFallback);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-[#595959]">{label}</span>
        <div className="flex items-center gap-1">
          {(
            [
              ["switch", "开关"],
              ["condition", "条件"],
              ["function", "函数"],
            ] as const
          ).map(([key, text]) => (
            <button
              key={key}
              type="button"
              className={`h-6 rounded px-1.5 text-[11px] ${
                mode === key ? "bg-[#e6f4ff] text-[#1677ff]" : "text-[#8c8c8c] hover:text-[#1677ff]"
              }`}
              onClick={() => setMode(key)}
            >
              {text}
            </button>
          ))}
        </div>
      </div>
      {mode === "switch" ? (
        <label className="flex h-8 items-center justify-between gap-2 text-xs text-[#595959]">
          <span>{switchOn(value, editable) ? "始终" : "关闭"}</span>
          <span className="relative inline-flex h-4 w-7 shrink-0 items-center">
            <input
              className="peer sr-only"
              type="checkbox"
              checked={switchOn(value, editable)}
              onChange={(event) => onChange(event.target.checked)}
            />
            <span className="h-4 w-7 rounded-full bg-[#d9d9d9] peer-checked:bg-[#1677ff]" />
            <span className="absolute left-0.5 h-3 w-3 rounded-full bg-white transition-transform peer-checked:translate-x-3" />
          </span>
        </label>
      ) : null}
      {mode === "condition" ? (
        <div className="flex flex-col gap-1.5 rounded border border-[#f0f0f0] p-2">
          {editable ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="text-[11px] text-[#1677ff]"
                onClick={() => onChange({ path: "$isNew", op: "eq", value: "true" })}
              >
                仅新增行
              </button>
              <button
                type="button"
                className="text-[11px] text-[#1677ff]"
                onClick={() => onChange({ path: "$isNew", op: "eq", value: "false" })}
              >
                仅已有行
              </button>
            </div>
          ) : null}
          {conditions.map((condition, index) => (
            <div key={index} className="grid grid-cols-[minmax(0,1.2fr)_5.5rem_minmax(0,1fr)_auto] gap-1">
              <input
                className={fieldClass}
                aria-label={`${label}路径`}
                placeholder="字段、$isNew 或 page.state.xxx"
                value={condition.path}
                onChange={(event) => {
                  const next = conditions.map((item, current) =>
                    current === index ? { ...item, path: event.target.value } : item,
                  );
                  onChange(writeConditions(next));
                }}
              />
              <select
                className={fieldClass}
                aria-label={`${label}判断`}
                value={condition.op}
                onChange={(event) => {
                  const op = event.target.value as Condition["op"];
                  const next = conditions.map((item, current) =>
                    current === index
                      ? { path: item.path, op, ...(op === "eq" || op === "neq" ? { value: item.value ?? "" } : {}) }
                      : item,
                  );
                  onChange(writeConditions(next));
                }}
              >
                {conditionOps.map((op) => (
                  <option key={op} value={op}>
                    {conditionOpLabels[op]}
                  </option>
                ))}
              </select>
              {condition.op === "eq" || condition.op === "neq" ? (
                <input
                  className={fieldClass}
                  aria-label={`${label}值`}
                  placeholder="值"
                  value={condition.value ?? ""}
                  onChange={(event) => {
                    const next = conditions.map((item, current) =>
                      current === index ? { ...item, value: event.target.value } : item,
                    );
                    onChange(writeConditions(next));
                  }}
                />
              ) : (
                <span />
              )}
              <button
                type="button"
                className="px-1 text-xs text-[#8c8c8c] hover:text-[#cf1322]"
                disabled={conditions.length === 1}
                onClick={() => onChange(writeConditions(conditions.filter((_, current) => current !== index)))}
              >
                删除
              </button>
            </div>
          ))}
          <button
            type="button"
            className="self-start text-[11px] text-[#1677ff]"
            onClick={() => onChange(writeConditions([...conditions, emptyCondition()]))}
          >
            + 添加条件
          </button>
          <p className="text-[11px] leading-4 text-[#8c8c8c]">多条条件要全部满足。路径可以是行字段、$isNew，或 page.state 下的页面状态。</p>
        </div>
      ) : null}
      {mode === "function" ? (
        <div className="flex flex-col gap-1">
          <textarea
            className="min-h-14 w-full resize-y rounded border border-[#d9d9d9] px-2 py-1 font-mono text-xs outline-none focus:border-[#1677ff]"
            spellCheck={false}
            aria-label={`${label}函数`}
            value={typeof value === "string" ? value : functionFallback}
            onChange={(event) => onChange(event.target.value)}
          />
          <p className="text-[11px] leading-4 text-[#8c8c8c]">
            写成 (row, page) =&gt; boolean。page.state 是页面状态，page.records 是当前列表。
          </p>
        </div>
      ) : null}
    </div>
  );
}
