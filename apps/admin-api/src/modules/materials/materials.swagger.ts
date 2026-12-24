import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { BATCH_WRITE_LIMIT } from "../../common/batch-write";

export class MaterialWriteDto {
  @ApiProperty({ description: "物料编码，以 MAT- 开头", example: "MAT-STEEL-001" })
  material!: string;

  @ApiProperty({ description: "物料描述" })
  materialDesc!: string;

  @ApiProperty({ description: "计划单元编码" })
  supplyUnitCode!: string;

  @ApiProperty({ description: "物料类型", enum: ["raw", "semi", "aux"] })
  materialType!: "raw" | "semi" | "aux";

  @ApiProperty({ description: "计划方法", enum: ["mrp", "reorder"] })
  planningMethod!: "mrp" | "reorder";

  @ApiPropertyOptional({ description: "采购员编号", nullable: true })
  buyerId?: string | null;

  @ApiPropertyOptional({ description: "物料英文描述", nullable: true })
  materialDescEn?: string | null;

  @ApiPropertyOptional({ description: "计划员代码", nullable: true })
  plannerCode?: string | null;

  @ApiPropertyOptional({ description: "主计划计划员", nullable: true })
  mpsPlannerCode?: string | null;

  @ApiPropertyOptional({ description: "来源模式。1 生产，2 采购，3 分销", enum: [1, 2, 3] })
  sourcingCode?: 1 | 2 | 3;

  @ApiPropertyOptional({ description: "状态", enum: ["正常", "停产"] })
  status?: "正常" | "停产";

  @ApiPropertyOptional({ description: "物料分组号", nullable: true })
  materialGroupCode?: string | null;

  @ApiPropertyOptional({ description: "物料大类", nullable: true })
  materialCategoryLv1?: string | null;

  @ApiPropertyOptional({ description: "物料中类", nullable: true })
  materialCategoryLv2?: string | null;

  @ApiPropertyOptional({ description: "物料小类", nullable: true })
  materialCategoryLv3?: string | null;

  @ApiPropertyOptional({ description: "物料细类", nullable: true })
  materialCategoryLv4?: string | null;

  @ApiPropertyOptional({ description: "产品类型", nullable: true })
  productType?: string | null;

  @ApiPropertyOptional({ description: "基本计量单位", nullable: true })
  baseUnitOfMeasure?: string | null;

  @ApiPropertyOptional({ description: "属性码", nullable: true })
  attributeCode?: string | null;

  @ApiPropertyOptional({ description: "关键物料标识" })
  criticalFlag?: boolean;

  @ApiPropertyOptional({ description: "ABC 分类", nullable: true })
  abcClass?: string | null;

  @ApiPropertyOptional({ description: "工厂级物料状态", nullable: true })
  plantMaterialStatus?: string | null;
}

export class MaterialPatchDto {
  @ApiProperty({ description: "物料编号" })
  id!: number;

  @ApiPropertyOptional({ description: "物料编码，以 MAT- 开头" })
  material?: string;

  @ApiPropertyOptional({ description: "物料描述" })
  materialDesc?: string;

  @ApiPropertyOptional({ description: "计划单元编码" })
  supplyUnitCode?: string;

  @ApiPropertyOptional({ description: "物料类型", enum: ["raw", "semi", "aux"] })
  materialType?: "raw" | "semi" | "aux";

  @ApiPropertyOptional({ description: "计划方法", enum: ["mrp", "reorder"] })
  planningMethod?: "mrp" | "reorder";

  @ApiPropertyOptional({ description: "采购员编号", nullable: true })
  buyerId?: string | null;

  @ApiPropertyOptional({ description: "物料英文描述", nullable: true })
  materialDescEn?: string | null;

  @ApiPropertyOptional({ description: "计划员代码", nullable: true })
  plannerCode?: string | null;

  @ApiPropertyOptional({ description: "主计划计划员", nullable: true })
  mpsPlannerCode?: string | null;

  @ApiPropertyOptional({ description: "来源模式。1 生产，2 采购，3 分销", enum: [1, 2, 3] })
  sourcingCode?: 1 | 2 | 3;

  @ApiPropertyOptional({ description: "状态", enum: ["正常", "停产"] })
  status?: "正常" | "停产";

  @ApiPropertyOptional({ description: "物料分组号", nullable: true })
  materialGroupCode?: string | null;

  @ApiPropertyOptional({ description: "物料大类", nullable: true })
  materialCategoryLv1?: string | null;

  @ApiPropertyOptional({ description: "物料中类", nullable: true })
  materialCategoryLv2?: string | null;

  @ApiPropertyOptional({ description: "物料小类", nullable: true })
  materialCategoryLv3?: string | null;

  @ApiPropertyOptional({ description: "物料细类", nullable: true })
  materialCategoryLv4?: string | null;

  @ApiPropertyOptional({ description: "产品类型", nullable: true })
  productType?: string | null;

  @ApiPropertyOptional({ description: "基本计量单位", nullable: true })
  baseUnitOfMeasure?: string | null;

  @ApiPropertyOptional({ description: "属性码", nullable: true })
  attributeCode?: string | null;

  @ApiPropertyOptional({ description: "关键物料标识" })
  criticalFlag?: boolean;

  @ApiPropertyOptional({ description: "ABC 分类", nullable: true })
  abcClass?: string | null;

  @ApiPropertyOptional({ description: "工厂级物料状态", nullable: true })
  plantMaterialStatus?: string | null;
}

export class MaterialBatchWriteDto {
  @ApiProperty({ type: [MaterialWriteDto], minItems: 1, maxItems: BATCH_WRITE_LIMIT, description: "要新增的物料，一条也放在 list 里" })
  list!: MaterialWriteDto[];
}

export class MaterialBatchPatchDto {
  @ApiProperty({ type: [MaterialPatchDto], minItems: 1, maxItems: BATCH_WRITE_LIMIT, description: "要修改的物料，每条必须带 id" })
  list!: MaterialPatchDto[];
}

export class MaterialBatchDeleteDto {
  @ApiProperty({ type: [Number], minItems: 1, maxItems: BATCH_WRITE_LIMIT, description: "要删除的物料编号", example: [1, 2] })
  list!: number[];
}

export class DuplicateMaterialDto {
  @ApiProperty({ description: "复制后的新物料编码，以 MAT- 开头" })
  material!: string;

  @ApiPropertyOptional({ description: "复制后的物料描述，缺省沿用原描述" })
  materialDesc?: string;
}
