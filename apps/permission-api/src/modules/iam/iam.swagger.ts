import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class CheckDto {
  @ApiProperty({ description: "用户 subject" })
  sub!: string;

  @ApiProperty({ description: "权限动作，例如 page.read" })
  action!: string;

  @ApiPropertyOptional({ description: "资源类型", enum: ["platform", "page", "template"] })
  resourceType?: "platform" | "page" | "template";

  @ApiPropertyOptional({ description: "资源 ID", nullable: true })
  resourceId?: string | null;
}

export class CheckBatchItemDto {
  @ApiProperty({ description: "权限动作" })
  action!: string;

  @ApiPropertyOptional({ description: "资源类型", enum: ["platform", "page", "template"] })
  resourceType?: "platform" | "page" | "template";

  @ApiPropertyOptional({ description: "资源 ID", nullable: true })
  resourceId?: string | null;
}

export class CheckBatchDto {
  @ApiProperty({ description: "用户 subject" })
  sub!: string;

  @ApiProperty({ description: "待检查项，最多 500 条", type: [CheckBatchItemDto] })
  items!: CheckBatchItemDto[];
}

export class UpsertSubjectDto {
  @ApiPropertyOptional({ description: "显示名" })
  displayName?: string;

  @ApiPropertyOptional({ description: "邮箱", nullable: true })
  email?: string | null;
}

export class UpdateSubjectStatusDto {
  @ApiProperty({ description: "成员状态", enum: ["active", "disabled"] })
  status!: "active" | "disabled";
}

export class CreateGrantDto {
  @ApiProperty({ description: "被授权用户 subject" })
  sub!: string;

  @ApiProperty({ description: "角色标识" })
  roleKey!: string;

  @ApiProperty({ description: "资源类型", enum: ["platform", "page", "template"] })
  resourceType!: "platform" | "page" | "template";

  @ApiPropertyOptional({ description: "资源 ID。平台级授权可为空", nullable: true })
  resourceId?: string | null;

  @ApiPropertyOptional({ description: "授权人 subject" })
  createdBySub?: string;
}
