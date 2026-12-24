import { z } from "zod";
import { BatchIdSchema, batchBodySchema } from "../../common/batch-write";

export const SUPPLY_UNIT_TYPES = ["FGWH", "RMCWH", "FGP", "SPP"] as const;

const unitCode = z
  .string()
  .trim()
  .min(1, "计划工厂编号不能为空")
  .max(20)
  .regex(/^[A-Za-z0-9_-]+$/, "计划工厂编号只能是字母、数字、下划线和中划线");

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

const requiredDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "日期格式应为 YYYY-MM-DD");

const optionalDate = requiredDate.nullable().optional();

const optionalType = z
  .enum(SUPPLY_UNIT_TYPES, { error: "计划工厂类型只能是 FGWH、RMCWH、FGP 或 SPP" })
  .nullable()
  .optional();

export const SupplyUnitIdSchema = z.string().trim().regex(/^\d+$/, "计划工厂编号不合法");

const supplyUnitFields = z.object({
  supplyUnitCode: unitCode,
  supplyUnitName: z.string().trim().min(1, "计划工厂名称不能为空").max(100),
  supplyUnitAbbName: optionalText(50),
  supplyUnitType: optionalType,
  productionCalendar: optionalText(50),
  effectiveStartDate: requiredDate,
  effectiveEndDate: optionalDate,
  refUnitCode: optionalText(20),
  supplyCenter: optionalText(20),
  demandArea: optionalText(50),
  erpCompanyCode: optionalText(100),
  erpPlantCode: optionalText(100),
  erpLocationCode: optionalText(100),
  masterDataFlag: z.boolean().optional(),
  phaseOutFlag: z.boolean().nullable().optional(),
  supplierCode: optionalText(100),
  supplierName: optionalText(200),
  supplierAddress: optionalText(500),
});

function refineSupplyUnit(
  value: {
    supplyUnitCode?: string;
    refUnitCode?: string | null;
    effectiveStartDate?: string | null;
    effectiveEndDate?: string | null;
  },
  ctx: z.RefinementCtx,
) {
  if (value.effectiveStartDate && value.effectiveEndDate && value.effectiveStartDate > value.effectiveEndDate) {
    ctx.addIssue({ code: "custom", message: "失效日期不能早于生效日期", path: ["effectiveEndDate"] });
  }
  if (value.refUnitCode && value.supplyUnitCode && value.refUnitCode === value.supplyUnitCode) {
    ctx.addIssue({ code: "custom", message: "参考计划工厂不能是自己", path: ["refUnitCode"] });
  }
}

export const SupplyUnitWriteSchema = supplyUnitFields.superRefine(refineSupplyUnit);

export const SupplyUnitPatchSchema = supplyUnitFields.partial().superRefine(refineSupplyUnit);

export const SupplyUnitBatchWriteSchema = batchBodySchema(SupplyUnitWriteSchema);
export const SupplyUnitBatchPatchSchema = batchBodySchema(SupplyUnitPatchSchema.extend({ id: BatchIdSchema }));
export const SupplyUnitBatchDeleteSchema = batchBodySchema(BatchIdSchema);

export type SupplyUnitWrite = z.infer<typeof SupplyUnitWriteSchema>;
export type SupplyUnitPatch = z.infer<typeof SupplyUnitPatchSchema>;
export type SupplyUnitBatchWrite = z.infer<typeof SupplyUnitBatchWriteSchema>;
export type SupplyUnitBatchPatch = z.infer<typeof SupplyUnitBatchPatchSchema>;
export type SupplyUnitBatchDelete = z.infer<typeof SupplyUnitBatchDeleteSchema>;
