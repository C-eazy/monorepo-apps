import { z } from "zod";

const materialCode = z
  .string()
  .trim()
  .min(1, "物料编码不能为空")
  .max(60)
  .regex(/^MAT-[A-Z0-9-]+$/i, "物料编码要以 MAT- 开头，后面只能是字母、数字和中划线");

export const MaterialIdSchema = z.string().trim().regex(/^\d+$/, "物料编号不合法");

export const MaterialWriteSchema = z.object({
  material: materialCode,
  materialDesc: z.string().trim().min(1, "物料描述不能为空").max(300),
  supplyUnitCode: z.string().trim().min(1, "计划单元不能为空").max(30),
  materialType: z.enum(["raw", "semi", "aux"], { error: "物料类型只能是 raw、semi 或 aux" }),
  planningMethod: z.enum(["mrp", "reorder"], { error: "计划方法只能是 mrp 或 reorder" }),
  buyerId: z.string().trim().max(60).nullable().optional(),
});

export const MaterialPatchSchema = MaterialWriteSchema.partial();

export const DuplicateMaterialSchema = z.object({
  material: materialCode,
  materialDesc: z.string().trim().min(1).max(300).optional(),
});

export type MaterialWrite = z.infer<typeof MaterialWriteSchema>;
export type MaterialPatch = z.infer<typeof MaterialPatchSchema>;
export type DuplicateMaterial = z.infer<typeof DuplicateMaterialSchema>;
