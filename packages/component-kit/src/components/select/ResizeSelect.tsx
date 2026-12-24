import type { FieldOption, RemoteSource } from "@ai-admin/page-schema";
import { Button, Dropdown, Empty, Form, Input, Spin } from "antd";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type UIEvent } from "react";
import { requiredRules } from "../form/field-rules";
import { usePagedRemoteOptions, type RemoteOptionSearch } from "./remote-options";

type PagedOptions = ReturnType<typeof usePagedRemoteOptions>;

function useDebouncedSearch(label: string, description: string, delay = 300): RemoteOptionSearch {
  const [search, setSearch] = useState<RemoteOptionSearch>({ label, description });
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch((current) =>
        current.label === label && current.description === description ? current : { label, description },
      );
    }, delay);
    return () => window.clearTimeout(timer);
  }, [delay, description, label]);
  return search;
}

export function ResizeSelectControl({
  value,
  onChange,
  options = [],
  optionsSource,
  remote,
  onSearchChange,
  loading = false,
  multiple,
  placeholder = "请选择",
  disabled,
  defaultOpen = false,
  borderless = false,
  width,
  onOpenChange,
}: {
  value?: string | string[];
  onChange?: (value: string | string[] | undefined) => void;
  options?: FieldOption[];
  optionsSource?: RemoteSource;
  remote?: PagedOptions;
  onSearchChange?: (search: RemoteOptionSearch) => void;
  onOpenChange?: (open: boolean) => void;
  loading?: boolean;
  multiple?: boolean;
  placeholder?: string;
  disabled?: boolean;
  defaultOpen?: boolean;
  borderless?: boolean;
  width?: number | string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const closing = useRef(false);
  const [labelKeyword, setLabelKeyword] = useState("");
  const [descriptionKeyword, setDescriptionKeyword] = useState("");
  const search = useDebouncedSearch(labelKeyword, descriptionKeyword);
  useEffect(() => {
    onSearchChange?.(search);
  }, [onSearchChange, search]);
  useEffect(() => {
    onOpenChange?.(open);
  }, [onOpenChange, open]);
  const owned = usePagedRemoteOptions(
    remote ? undefined : optionsSource,
    remote ? [] : options,
    search,
    !remote && open,
  );
  const [hovered, setHovered] = useState<string | null>(null);
  const [size, setSize] = useState(() => ({
    width: 420,
    height: Math.min(320, Math.max(176, 108 + Math.min(options.length, 8) * 32)),
  }));
  const active = remote ?? owned;
  const resolved = active.options;
  const remoteEnabled = Boolean(optionsSource?.url?.trim() || remote);
  const listRef = useRef<HTMLDivElement>(null);
  const selectedValues = Array.isArray(value) ? value : value ? [value] : [];
  const selectedText = selectedValues
    .map((item) => resolved.find((option) => option.value === item)?.label ?? item)
    .join("、");
  const filtered = useMemo(() => {
    if (remoteEnabled) {
      return resolved;
    }
    return resolved.filter((option) => {
      const label = option.label.toLowerCase();
      const description = (option.description ?? "").toLowerCase();
      return (
        label.includes(labelKeyword.trim().toLowerCase()) &&
        description.includes(descriptionKeyword.trim().toLowerCase())
      );
    });
  }, [descriptionKeyword, labelKeyword, remoteEnabled, resolved]);
  const loadMoreIfNeeded = (el: HTMLDivElement | null) => {
    if (!el || !active.hasMore || loading || active.loading || active.loadingMore) {
      return;
    }
    if (el.scrollHeight - el.scrollTop - el.clientHeight <= 24) {
      active.loadMore();
    }
  };
  useLayoutEffect(() => {
    if (!open || labelKeyword || descriptionKeyword) {
      return;
    }
    loadMoreIfNeeded(listRef.current);
  }, [active.hasMore, active.loading, active.loadingMore, descriptionKeyword, filtered.length, labelKeyword, loading, open, size.height]);
  const onListScroll = (event: UIEvent<HTMLDivElement>) => {
    loadMoreIfNeeded(event.currentTarget);
  };
  const clear = () => {
    closing.current = true;
    onChange?.(multiple ? [] : undefined);
    setOpen(false);
    requestAnimationFrame(() => {
      closing.current = false;
    });
  };

  return (
    <Dropdown
      open={open}
      destroyOnHidden
      trigger={["click"]}
      disabled={disabled}
      onOpenChange={(next) => {
        if (closing.current) {
          setOpen(false);
          onOpenChange?.(false);
          return;
        }
        setOpen(next);
        onOpenChange?.(next);
      }}
      popupRender={() => (
        <div
          style={{
            width: size.width,
            height: size.height,
            display: "flex",
            flexDirection: "column",
            background: "#fff",
            border: "1px solid #f0f0f0",
            borderRadius: 8,
            boxShadow: "0 6px 16px rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12)",
            overflow: "hidden",
            position: "relative",
          }}
        >
          <div style={{ display: "flex", gap: 8, alignItems: "center", padding: 8 }}>
            <Input
              allowClear
              size="small"
              prefix={<SearchIcon />}
              placeholder="搜索名称"
              value={labelKeyword}
              onMouseDown={(event) => event.stopPropagation()}
              onChange={(event) => setLabelKeyword(event.target.value)}
            />
            <Input
              allowClear
              size="small"
              prefix={<SearchIcon />}
              placeholder="搜索描述"
              value={descriptionKeyword}
              onMouseDown={(event) => event.stopPropagation()}
              onChange={(event) => setDescriptionKeyword(event.target.value)}
            />
            <Button
              size="small"
              type="link"
              disabled={selectedValues.length === 0}
              aria-label="清空"
              style={{ paddingInline: 4, flex: "none" }}
              onMouseDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
                if (selectedValues.length === 0) {
                  return;
                }
                clear();
              }}
            >
              清空
            </Button>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) 16px",
              gap: 8,
              padding: "6px 12px",
              background: "#fafafa",
              borderTop: "1px solid #f0f0f0",
              borderBottom: "1px solid #f0f0f0",
              color: "rgba(0, 0, 0, 0.45)",
              fontSize: 12,
            }}
          >
            <span>名称</span>
            <span>描述</span>
          </div>
          <div
            ref={listRef}
            style={{ flex: 1, overflow: "auto" }}
            onMouseLeave={() => setHovered(null)}
            onScroll={onListScroll}
          >
            {loading || active.loading ? (
              <div style={{ display: "flex", justifyContent: "center", padding: "32px 0" }}>
                <Spin size="small" />
              </div>
            ) : filtered.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={active.error || "暂无数据"}
                style={{ margin: "24px 0" }}
              />
            ) : (
              filtered.map((option) => {
                const selected = selectedValues.includes(option.value);
                const choose = () => {
                  if (multiple) {
                    const next = selected
                      ? selectedValues.filter((item) => item !== option.value)
                      : [...selectedValues, option.value];
                    onChange?.(next);
                    return;
                  }
                  closing.current = true;
                  onChange?.(option.value);
                  setOpen(false);
                  requestAnimationFrame(() => {
                    closing.current = false;
                  });
                };
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-selected={selected}
                    onMouseEnter={() => setHovered(option.value)}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      choose();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        choose();
                      }
                    }}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                    }}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) 16px",
                      gap: 8,
                      alignItems: "center",
                      width: "100%",
                      padding: "7px 12px",
                      border: 0,
                      borderBottom: "1px solid #f5f5f5",
                      background: selected ? "#e6f4ff" : hovered === option.value ? "#fafafa" : "transparent",
                      color: selected ? "#1677ff" : "rgba(0, 0, 0, 0.88)",
                      textAlign: "left",
                      cursor: "pointer",
                      fontSize: 13,
                    }}
                  >
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{option.label}</span>
                    <span
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        color: selected ? "#69b1ff" : "rgba(0, 0, 0, 0.45)",
                      }}
                    >
                      {option.description}
                    </span>
                    {selected ? <CheckIcon /> : <span />}
                  </button>
                );
              })
            )}
            {active.loadingMore ? (
              <div style={{ display: "flex", justifyContent: "center", padding: "8px 0" }}>
                <Spin size="small" />
              </div>
            ) : null}
            {active.error && filtered.length > 0 ? (
              <div style={{ padding: "6px 12px", color: "#cf1322", fontSize: 12 }}>{active.error}</div>
            ) : null}
          </div>
          <div
            role="separator"
            aria-label="调整面板大小"
            onMouseDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              const startX = event.clientX;
              const startY = event.clientY;
              const startWidth = size.width;
              const startHeight = size.height;
              const move = (moveEvent: MouseEvent) => {
                setSize({
                  width: Math.min(720, Math.max(320, startWidth + moveEvent.clientX - startX)),
                  height: Math.min(480, Math.max(160, startHeight + moveEvent.clientY - startY)),
                });
              };
              const up = () => {
                window.removeEventListener("mousemove", move);
                window.removeEventListener("mouseup", up);
              };
              window.addEventListener("mousemove", move);
              window.addEventListener("mouseup", up);
            }}
            style={{
              position: "absolute",
              right: 2,
              bottom: 2,
              width: 16,
              height: 16,
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "flex-end",
              cursor: "nwse-resize",
              color: "rgba(0, 0, 0, 0.25)",
            }}
          >
            <ResizeGrip />
          </div>
        </div>
      )}
    >
      <Input
        readOnly
        disabled={disabled}
        variant={borderless ? "borderless" : "outlined"}
        placeholder={placeholder}
        value={selectedText}
        style={{ width: width ?? "100%", cursor: disabled ? "not-allowed" : "pointer" }}
        suffix={
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "rgba(0, 0, 0, 0.25)" }}>
            {selectedValues.length > 0 && !disabled ? (
              <button
                type="button"
                aria-label="清空"
                title="清空"
                onMouseDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  closing.current = true;
                  setOpen(false);
                }}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  clear();
                }}
                style={{
                  display: "inline-flex",
                  border: 0,
                  padding: 0,
                  background: "transparent",
                  color: "inherit",
                  cursor: "pointer",
                }}
              >
                <ClearIcon />
              </button>
            ) : null}
            <Chevron open={open} />
          </span>
        }
      />
    </Dropdown>
  );
}

function SearchIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style={{ display: "block" }}>
      <circle cx="5" cy="5" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M7.4 7.4 L10 10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function ClearIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style={{ display: "block" }}>
      <circle cx="7" cy="7" r="6" fill="currentColor" />
      <path d="M4.8 4.8 L9.2 9.2 M9.2 4.8 L4.8 9.2" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      aria-hidden="true"
      style={{ display: "block", transform: open ? "rotate(180deg)" : undefined, transition: "transform 0.2s" }}
    >
      <path d="M2.2 4.3 L6 8 L9.8 4.3" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style={{ display: "block", color: "#1677ff" }}>
      <path d="M2.2 6.2 L4.8 8.8 L9.8 3.4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ResizeGrip() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style={{ display: "block" }}>
      <path d="M9 3 L3 9 M9 6.5 L6.5 9" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function ResizeSelect({
  name,
  label,
  options = [],
  optionsSource,
  multiple,
  disabled,
  required,
  placeholder,
  width,
}: {
  name: string;
  label: string;
  options?: FieldOption[];
  optionsSource?: RemoteSource;
  multiple?: boolean;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  width?: number;
}) {
  const [search, setSearch] = useState<RemoteOptionSearch>({ label: "", description: "" });
  const [open, setOpen] = useState(false);
  const remote = usePagedRemoteOptions(optionsSource, options, search, open);
  return (
    <Form.Item
      name={name}
      label={label}
      rules={requiredRules(label, required, "请选择")}
      style={{ marginBottom: 0 }}
      help={remote.error || undefined}
    >
      <ResizeSelectControl
        options={options}
        optionsSource={optionsSource}
        remote={remote}
        onSearchChange={setSearch}
        onOpenChange={setOpen}
        multiple={multiple}
        disabled={disabled}
        placeholder={placeholder}
        width={width}
      />
    </Form.Item>
  );
}
