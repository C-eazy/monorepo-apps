import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { BATCH_WRITE_LIMIT } from "../../common/batch-write";

export class SupplyCenterWriteDto {
  @ApiProperty({ description: "供应中心编号", example: "Global" })
  supplyCenterCode!: string;

  @ApiProperty({ description: "供应中心名称" })
  supplyCenterName!: string;

  @ApiPropertyOptional({ description: "供应中心描述", nullable: true })
  supplyCenterDesc?: string | null;

  @ApiPropertyOptional({ description: "上级供应中心编号。为空表示根节点", nullable: true })
  parentSupplyCenterCode?: string | null;

  @ApiPropertyOptional({ description: "生效日期，YYYY-MM-DD", nullable: true, example: "2025-01-01" })
  effectiveStartDate?: string | null;

  @ApiPropertyOptional({ description: "失效日期，YYYY-MM-DD", nullable: true, example: "2026-06-25" })
  effectiveEndDate?: string | null;
}

export class SupplyCenterPatchDto {
  @ApiProperty({ description: "供应中心 ID" })
  id!: number;

  @ApiPropertyOptional({ description: "供应中心编号" })
  supplyCenterCode?: string;

  @ApiPropertyOptional({ description: "供应中心名称" })
  supplyCenterName?: string;

  @ApiPropertyOptional({ description: "供应中心描述", nullable: true })
  supplyCenterDesc?: string | null;

  @ApiPropertyOptional({ description: "上级供应中心编号。为空表示根节点", nullable: true })
  parentSupplyCenterCode?: string | null;

  @ApiPropertyOptional({ description: "生效日期，YYYY-MM-DD", nullable: true })
  effectiveStartDate?: string | null;

  @ApiPropertyOptional({ description: "失效日期，YYYY-MM-DD", nullable: true })
  effectiveEndDate?: string | null;
}

export class SupplyCenterBatchWriteDto {
  @ApiProperty({
    type: [SupplyCenterWriteDto],
    minItems: 1,
    maxItems: BATCH_WRITE_LIMIT,
    description: "要新增的供应中心，一条也放在 list 里",
  })
  list!: SupplyCenterWriteDto[];
}

export class SupplyCenterBatchPatchDto {
  @ApiProperty({
    type: [SupplyCenterPatchDto],
    minItems: 1,
    maxItems: BATCH_WRITE_LIMIT,
    description: "要修改的供应中心，每条必须带 id",
  })
  list!: SupplyCenterPatchDto[];
}

export class SupplyCenterBatchDeleteDto {
  @ApiProperty({ type: [Number], minItems: 1, maxItems: BATCH_WRITE_LIMIT, description: "要删除的供应中心 ID", example: [1, 2] })
  list!: number[];
}
