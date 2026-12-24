import { z } from "zod";
import { BatchIdSchema, batchBodySchema } from "../../common/batch-write";

const materialCode = z
  .string()
  .trim()
  .min(1, "物料编码不能为空")
  .max(60)
  .regex(/^MAT-[A-Z0-9-]+$/i, "物料编码要以 MAT- 开头，后面只能是字母、数字和中划线");

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

export const MaterialIdSchema = z.string().trim().regex(/^\d+$/, "物料编号不合法");

export const MaterialWriteSchema = z.object({
  material: materialCode,
  materialDesc: z.string().trim().min(1, "物料描述不能为空").max(300),
  materialDescEn: optionalText(600),
  supplyUnitCode: z.string().trim().min(1, "计划单元不能为空").max(30),
  materialType: z.enum(["raw", "semi", "aux"], { error: "物料类型只能是 raw、semi 或 aux" }),
  planningMethod: z.enum(["mrp", "reorder"], { error: "计划方法只能是 mrp 或 reorder" }),
  buyerId: optionalText(60),
  plannerCode: optionalText(20),
  mpsPlannerCode: optionalText(20),
  sourcingCode: z.union([z.literal(1), z.literal(2), z.literal(3), z.enum(["1", "2", "3"])]).optional(),
  status: z.enum(["正常", "停产"], { error: "状态只能是正常或停产" }).optional(),
  materialGroupCode: optionalText(100),
  materialCategoryLv1: optionalText(50),
  materialCategoryLv2: optionalText(50),
  materialCategoryLv3: optionalText(50),
  materialCategoryLv4: optionalText(50),
  productType: optionalText(50),
  baseUnitOfMeasure: optionalText(100),
  attributeCode: optionalText(200),
  criticalFlag: z.boolean().optional(),
  abcClass: optionalText(50),
  plantMaterialStatus: optionalText(20),
});

export const MaterialPatchSchema = MaterialWriteSchema.partial();

export const MaterialBatchWriteSchema = batchBodySchema(MaterialWriteSchema);
export const MaterialBatchPatchSchema = batchBodySchema(MaterialPatchSchema.extend({ id: BatchIdSchema }));
export const MaterialBatchDeleteSchema = batchBodySchema(BatchIdSchema);

export const DuplicateMaterialSchema = z.object({
  material: materialCode,
  materialDesc: z.string().trim().min(1).max(300).optional(),
});

export type MaterialWrite = z.infer<typeof MaterialWriteSchema>;
export type MaterialPatch = z.infer<typeof MaterialPatchSchema>;
export type MaterialBatchWrite = z.infer<typeof MaterialBatchWriteSchema>;
export type MaterialBatchPatch = z.infer<typeof MaterialBatchPatchSchema>;
export type MaterialBatchDelete = z.infer<typeof MaterialBatchDeleteSchema>;
export type DuplicateMaterial = z.infer<typeof DuplicateMaterialSchema>;
