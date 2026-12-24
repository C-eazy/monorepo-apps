import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { BATCH_WRITE_LIMIT } from "../../common/batch-write";
import { SUPPLY_UNIT_TYPES } from "./supply-units.schemas";

export class SupplyUnitWriteDto {
  @ApiProperty({ description: "计划工厂编号", example: "HX-2000" })
  supplyUnitCode!: string;

  @ApiProperty({ description: "计划工厂名称", example: "青岛工厂" })
  supplyUnitName!: string;

  @ApiPropertyOptional({ description: "计划工厂简称", nullable: true })
  supplyUnitAbbName?: string | null;

  @ApiPropertyOptional({
    description: "计划工厂类型。FGWH 成品仓库，RMCWH 原材料央仓，FGP 整机工厂，SPP 半成品工厂",
    enum: SUPPLY_UNIT_TYPES,
    nullable: true,
  })
  supplyUnitType?: (typeof SUPPLY_UNIT_TYPES)[number] | null;

  @ApiPropertyOptional({ description: "生产日历号", nullable: true, example: "11234677" })
  productionCalendar?: string | null;

  @ApiProperty({ description: "生效日期，YYYY-MM-DD", example: "2025-01-01" })
  effectiveStartDate!: string;

  @ApiPropertyOptional({ description: "失效日期，YYYY-MM-DD", nullable: true })
  effectiveEndDate?: string | null;

  @ApiPropertyOptional({ description: "参考计划工厂编号", nullable: true })
  refUnitCode?: string | null;

  @ApiPropertyOptional({ description: "供应中心编号", nullable: true })
  supplyCenter?: string | null;

  @ApiPropertyOptional({ description: "需求区域", nullable: true })
  demandArea?: string | null;

  @ApiPropertyOptional({ description: "ERP 公司代码", nullable: true })
  erpCompanyCode?: string | null;

  @ApiPropertyOptional({ description: "ERP 工厂代码", nullable: true })
  erpPlantCode?: string | null;

  @ApiPropertyOptional({ description: "ERP 地点代码", nullable: true })
  erpLocationCode?: string | null;

  @ApiPropertyOptional({ description: "主数据单元标识。同一租户最多一个为 true", example: false })
  masterDataFlag?: boolean;

  @ApiPropertyOptional({ description: "逐步中止标识", nullable: true })
  phaseOutFlag?: boolean | null;

  @ApiPropertyOptional({ description: "供应商编码", nullable: true })
  supplierCode?: string | null;

  @ApiPropertyOptional({ description: "供应商名称", nullable: true })
  supplierName?: string | null;

  @ApiPropertyOptional({ description: "供应商地址", nullable: true })
  supplierAddress?: string | null;
}

export class SupplyUnitPatchDto {
  @ApiProperty({ description: "计划工厂 ID" })
  id!: number;

  @ApiPropertyOptional({ description: "计划工厂编号" })
  supplyUnitCode?: string;

  @ApiPropertyOptional({ description: "计划工厂名称" })
  supplyUnitName?: string;

  @ApiPropertyOptional({ description: "计划工厂简称", nullable: true })
  supplyUnitAbbName?: string | null;

  @ApiPropertyOptional({
    description: "计划工厂类型。FGWH 成品仓库，RMCWH 原材料央仓，FGP 整机工厂，SPP 半成品工厂",
    enum: SUPPLY_UNIT_TYPES,
    nullable: true,
  })
  supplyUnitType?: (typeof SUPPLY_UNIT_TYPES)[number] | null;

  @ApiPropertyOptional({ description: "生产日历号", nullable: true })
  productionCalendar?: string | null;

  @ApiPropertyOptional({ description: "生效日期，YYYY-MM-DD" })
  effectiveStartDate?: string;

  @ApiPropertyOptional({ description: "失效日期，YYYY-MM-DD", nullable: true })
  effectiveEndDate?: string | null;

  @ApiPropertyOptional({ description: "参考计划工厂编号", nullable: true })
  refUnitCode?: string | null;

  @ApiPropertyOptional({ description: "供应中心编号", nullable: true })
  supplyCenter?: string | null;

  @ApiPropertyOptional({ description: "需求区域", nullable: true })
  demandArea?: string | null;

  @ApiPropertyOptional({ description: "ERP 公司代码", nullable: true })
  erpCompanyCode?: string | null;

  @ApiPropertyOptional({ description: "ERP 工厂代码", nullable: true })
  erpPlantCode?: string | null;

  @ApiPropertyOptional({ description: "ERP 地点代码", nullable: true })
  erpLocationCode?: string | null;

  @ApiPropertyOptional({ description: "主数据单元标识。同一租户最多一个为 true" })
  masterDataFlag?: boolean;

  @ApiPropertyOptional({ description: "逐步中止标识", nullable: true })
  phaseOutFlag?: boolean | null;

  @ApiPropertyOptional({ description: "供应商编码", nullable: true })
  supplierCode?: string | null;

  @ApiPropertyOptional({ description: "供应商名称", nullable: true })
  supplierName?: string | null;

  @ApiPropertyOptional({ description: "供应商地址", nullable: true })
  supplierAddress?: string | null;
}

export class SupplyUnitBatchWriteDto {
  @ApiProperty({
    type: [SupplyUnitWriteDto],
    minItems: 1,
    maxItems: BATCH_WRITE_LIMIT,
    description: "要新增的计划工厂，一条也放在 list 里",
  })
  list!: SupplyUnitWriteDto[];
}

export class SupplyUnitBatchPatchDto {
  @ApiProperty({
    type: [SupplyUnitPatchDto],
    minItems: 1,
    maxItems: BATCH_WRITE_LIMIT,
    description: "要修改的计划工厂，每条必须带 id",
  })
  list!: SupplyUnitPatchDto[];
}

export class SupplyUnitBatchDeleteDto {
  @ApiProperty({ type: [Number], minItems: 1, maxItems: BATCH_WRITE_LIMIT, description: "要删除的计划工厂 ID", example: [1, 2] })
  list!: number[];
}
