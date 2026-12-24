import { Button, Checkbox, Input, Modal, Select } from "antd";
import { useEffect, useMemo, useState } from "react";
import type { ExportColumn, ExportDataScope, ExportDialogValues, ExportFileType } from "./export-file";

const fileTypeOptions = [
  { value: "xlsx", label: "Excel 工作簿(*.xlsx)" },
  { value: "csv", label: "CSV (*.csv)" },
];

export function ExportDialog({
  open,
  defaultFilename,
  fields,
  selectedCount,
  canExportAll,
  exporting = false,
  onCancel,
  onExport,
}: {
  open: boolean;
  defaultFilename: string;
  fields: ExportColumn[];
  selectedCount: number;
  canExportAll: boolean;
  exporting?: boolean;
  onCancel: () => void;
  onExport: (values: ExportDialogValues) => void | Promise<void>;
}) {
  const [filename, setFilename] = useState(defaultFilename);
  const [fileType, setFileType] = useState<ExportFileType>("xlsx");
  const [scope, setScope] = useState<ExportDataScope>(selectedCount > 0 ? "selected" : "page");
  const [checked, setChecked] = useState<string[]>(fields.map((field) => field.field));
  const [formula, setFormula] = useState(false);
  const [merge, setMerge] = useState(true);
  const fieldKey = fields.map((field) => field.field).join("\0");

  useEffect(() => {
    if (!open) {
      return;
    }
    setFilename(defaultFilename);
    setFileType("xlsx");
    setScope(selectedCount > 0 ? "selected" : "page");
    setChecked(fields.map((field) => field.field));
    setFormula(false);
    setMerge(true);
  }, [defaultFilename, fieldKey, open, selectedCount]);

  const scopeOptions = useMemo(() => {
    const options = [
      { value: "selected", label: "勾选数据(当前页勾选的数据)", disabled: selectedCount === 0 },
      { value: "page", label: "当前页数据" },
    ];
    if (canExportAll) {
      options.push({ value: "all", label: "全部数据(当前筛选条件下的全部数据)" });
    }
    return options;
  }, [canExportAll, selectedCount]);

  const allChecked = fields.length > 0 && checked.length === fields.length;
  const partial = checked.length > 0 && checked.length < fields.length;

  return (
    <Modal
      title="导出数据"
      open={open}
      width={640}
      destroyOnHidden
      onCancel={onCancel}
      footer={
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <Button onClick={onCancel}>取消</Button>
          <Button
            type="primary"
            loading={exporting}
            onClick={() => {
              void onExport({
                filename: filename.trim(),
                fileType,
                scope,
                fields: checked,
                formula,
                merge,
              });
            }}
          >
            导出
          </Button>
        </div>
      }
    >
      <div style={{ display: "grid", gridTemplateColumns: "88px 1fr", gap: "12px 12px", alignItems: "center" }}>
        <label style={{ textAlign: "right" }}>
          <span style={{ color: "#ff4d4f", marginRight: 4 }}>*</span>文件名:
        </label>
        <Input value={filename} onChange={(event) => setFilename(event.target.value)} />

        <label style={{ textAlign: "right" }}>保存类型:</label>
        <Select value={fileType} options={fileTypeOptions} onChange={setFileType} />

        <label style={{ textAlign: "right" }}>选择数据:</label>
        <Select value={scope} options={scopeOptions} onChange={setScope} />

        <label style={{ textAlign: "right", alignSelf: "start", paddingTop: 6 }}>选择字段:</label>
        <div style={{ border: "1px solid #f0f0f0", borderRadius: 6, maxHeight: 220, overflow: "auto" }}>
          <div style={{ padding: "8px 12px", borderBottom: "1px solid #f0f0f0", background: "#fafafa" }}>
            <Checkbox
              checked={allChecked}
              indeterminate={partial}
              onChange={(event) => setChecked(event.target.checked ? fields.map((field) => field.field) : [])}
            >
              全部字段
            </Checkbox>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {fields.map((field) => (
              <label
                key={field.field}
                style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", background: "#fff7e6" }}
              >
                <Checkbox
                  checked={checked.includes(field.field)}
                  onChange={(event) =>
                    setChecked((current) =>
                      event.target.checked ? [...current, field.field] : current.filter((item) => item !== field.field),
                    )
                  }
                />
                {field.title}
              </label>
            ))}
          </div>
        </div>

        <label style={{ textAlign: "right" }}>参数设置</label>
        <div style={{ display: "flex", gap: 16 }}>
          <Checkbox checked={formula} onChange={(event) => setFormula(event.target.checked)}>
            公式
          </Checkbox>
          <Checkbox checked={merge} onChange={(event) => setMerge(event.target.checked)}>
            合并
          </Checkbox>
        </div>
      </div>
    </Modal>
  );
}
