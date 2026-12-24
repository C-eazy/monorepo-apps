import { z } from "zod";
import { BatchIdSchema, batchBodySchema } from "../../common/batch-write";

const centerCode = z
  .string()
  .trim()
  .min(1, "供应中心编号不能为空")
  .max(20)
  .regex(/^[A-Za-z0-9_-]+$/, "供应中心编号只能是字母、数字、下划线和中划线");

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

const optionalDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "日期格式应为 YYYY-MM-DD")
  .nullable()
  .optional();

export const SupplyCenterIdSchema = z.string().trim().regex(/^\d+$/, "供应中心编号不合法");

const supplyCenterFields = z.object({
  supplyCenterCode: centerCode,
  supplyCenterName: z.string().trim().min(1, "供应中心名称不能为空").max(100),
  supplyCenterDesc: optionalText(1000),
  parentSupplyCenterCode: optionalText(20),
  effectiveStartDate: optionalDate,
  effectiveEndDate: optionalDate,
});

function refineSupplyCenter(
  value: {
    supplyCenterCode?: string;
    parentSupplyCenterCode?: string | null;
    effectiveStartDate?: string | null;
    effectiveEndDate?: string | null;
  },
  ctx: z.RefinementCtx,
) {
  if (value.effectiveStartDate && value.effectiveEndDate && value.effectiveStartDate > value.effectiveEndDate) {
    ctx.addIssue({ code: "custom", message: "失效日期不能早于生效日期", path: ["effectiveEndDate"] });
  }
  if (value.parentSupplyCenterCode && value.supplyCenterCode && value.parentSupplyCenterCode === value.supplyCenterCode) {
    ctx.addIssue({ code: "custom", message: "上级供应中心不能是自己", path: ["parentSupplyCenterCode"] });
  }
}

export const SupplyCenterWriteSchema = supplyCenterFields.superRefine(refineSupplyCenter);

export const SupplyCenterPatchSchema = supplyCenterFields.partial().superRefine(refineSupplyCenter);

export const SupplyCenterBatchWriteSchema = batchBodySchema(SupplyCenterWriteSchema);
export const SupplyCenterBatchPatchSchema = batchBodySchema(SupplyCenterPatchSchema.extend({ id: BatchIdSchema }));
export const SupplyCenterBatchDeleteSchema = batchBodySchema(BatchIdSchema);

export type SupplyCenterWrite = z.infer<typeof SupplyCenterWriteSchema>;
export type SupplyCenterPatch = z.infer<typeof SupplyCenterPatchSchema>;
export type SupplyCenterBatchWrite = z.infer<typeof SupplyCenterBatchWriteSchema>;
export type SupplyCenterBatchPatch = z.infer<typeof SupplyCenterBatchPatchSchema>;
export type SupplyCenterBatchDelete = z.infer<typeof SupplyCenterBatchDeleteSchema>;
