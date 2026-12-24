import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class PageSpecDto {
  @ApiProperty({ description: "页面根节点 ID" })
  root!: string;

  @ApiProperty({
    description: "组件树。键是节点 ID，值是组件类型和属性。",
    type: "object",
    additionalProperties: true,
  })
  elements!: Record<string, unknown>;
}

export class CreatePageDto {
  @ApiPropertyOptional({ description: "页面标识。不传时由服务生成。" })
  key?: string;

  @ApiProperty({ description: "页面规格", type: PageSpecDto })
  schema!: PageSpecDto;

  @ApiPropertyOptional({ description: "来源模板 ID" })
  templateId?: string;

  @ApiPropertyOptional({
    description: "模板插槽取值。外层是插槽标识，内层是节点属性。",
    type: "object",
    additionalProperties: true,
  })
  slots?: Record<string, Record<string, unknown>>;
}

export class TemplateCreateDto {
  @ApiPropertyOptional({ description: "模板标识。不传时由服务生成。" })
  key?: string;

  @ApiProperty({ description: "模板名称" })
  name!: string;

  @ApiPropertyOptional({ description: "模板说明" })
  description?: string;

  @ApiProperty({ description: "模板分类", enum: ["list", "form", "detail"] })
  category!: "list" | "form" | "detail";

  @ApiPropertyOptional({ description: "初始页面规格", type: PageSpecDto })
  schema?: PageSpecDto;
}

export class TemplateMetaDto {
  @ApiProperty({ description: "模板名称" })
  name!: string;

  @ApiProperty({ description: "模板说明" })
  description!: string;

  @ApiProperty({ description: "模板分类", enum: ["list", "form", "detail"] })
  category!: "list" | "form" | "detail";
}

export class TemplateSlotDto {
  @ApiProperty({ description: "插槽标识" })
  key!: string;

  @ApiProperty({ description: "对应的组件节点 ID" })
  nodeId!: string;

  @ApiProperty({ description: "插槽显示名" })
  label!: string;
}

export class UpdateTemplateDto {
  @ApiProperty({ description: "页面规格", type: PageSpecDto })
  schema!: PageSpecDto;

  @ApiPropertyOptional({ description: "模板插槽", type: [TemplateSlotDto] })
  slots?: TemplateSlotDto[];
}

export class PublishPageDto {
  @ApiProperty({ description: "发布到的目录菜单 ID，根目录传 null", nullable: true })
  parentId!: string | null;

  @ApiProperty({ description: "发布后的菜单名称" })
  menuName!: string;

  @ApiProperty({ description: "可见租户 ID 列表", type: [String] })
  tenantIds!: string[];
}
