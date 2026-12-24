import { applyDecorators, BadRequestException, type Type } from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import { z, type ZodType } from "zod";

/** 单次批量写入上限。一条也走 `{ list }`。 */
export const BATCH_WRITE_LIMIT = 500;

export const BatchIdSchema = z
  .union([z.number().int().positive(), z.string().trim().regex(/^\d+$/, "编号不合法")])
  .transform((value) => String(value));

/** 批量请求体：`{ list: [...] }`，至少 1 条，最多 500 条。 */
export function batchBodySchema<T extends ZodType>(item: T) {
  return z.object({
    list: z
      .array(item)
      .min(1, "至少提交一条")
      .max(BATCH_WRITE_LIMIT, `一次最多 ${BATCH_WRITE_LIMIT} 条`),
  });
}

export function assertDistinctIds(ids: string[]) {
  if (new Set(ids).size !== ids.length) {
    throw new BadRequestException("编号不能重复");
  }
}

/** 声明这个写接口按 `{ list }` 批量提交，并生成对应的请求体文档。 */
export function BatchWrite(type: Type<unknown>) {
  return applyDecorators(ApiBody({ type }));
}
