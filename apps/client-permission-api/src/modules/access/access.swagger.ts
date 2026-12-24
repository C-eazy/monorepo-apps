import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class UpsertSubjectDto {
  @ApiPropertyOptional({ description: "显示名" })
  displayName?: string;

  @ApiPropertyOptional({ description: "邮箱", nullable: true })
  email?: string | null;
}

export class PermissionDto {
  @ApiProperty({ description: "权限点编码" })
  code!: string;

  @ApiProperty({ description: "权限点名称" })
  name!: string;

  @ApiPropertyOptional({ description: "关联接口地址", nullable: true })
  url?: string | null;

  @ApiPropertyOptional({ description: "所属服务" })
  service?: string;

  @ApiPropertyOptional({ description: "说明" })
  description?: string;

  @ApiPropertyOptional({ description: "创建人 subject" })
  createdBySub?: string;
}

export class MenuDto {
  @ApiPropertyOptional({ description: "父菜单 ID", nullable: true })
  parentId?: string | null;

  @ApiProperty({ description: "菜单类型", enum: ["directory", "page", "button"] })
  type!: "directory" | "page" | "button";

  @ApiProperty({ description: "菜单名称" })
  name!: string;

  @ApiPropertyOptional({ description: "图标" })
  icon?: string;

  @ApiPropertyOptional({ description: "排序" })
  sort?: number;

  @ApiPropertyOptional({ description: "是否可见" })
  visible?: boolean;

  @ApiPropertyOptional({ description: "前端路由", nullable: true })
  route?: string | null;

  @ApiPropertyOptional({ description: "绑定的已发布页面 ID", nullable: true })
  pageId?: string | null;

  @ApiPropertyOptional({ description: "绑定的权限点 ID", nullable: true })
  permissionId?: string | null;

  @ApiPropertyOptional({ description: "创建人 subject" })
  createdBySub?: string;
}

export class PackageDto {
  @ApiProperty({ description: "权限包编码" })
  code!: string;

  @ApiProperty({ description: "权限包名称" })
  name!: string;

  @ApiPropertyOptional({ description: "说明" })
  description?: string;

  @ApiPropertyOptional({ description: "状态", enum: ["active", "disabled"] })
  status?: "active" | "disabled";

  @ApiPropertyOptional({ description: "创建人 subject" })
  createdBySub?: string;
}

export class MenuIdsDto {
  @ApiProperty({ description: "菜单 ID 列表", type: [String] })
  menuIds!: string[];
}

export class BindPackageDto {
  @ApiProperty({ description: "权限包 ID" })
  packageId!: string;
}

export class RoleDto {
  @ApiProperty({ description: "租户 ID" })
  tenantId!: string;

  @ApiProperty({ description: "角色编码" })
  code!: string;

  @ApiProperty({ description: "角色名称" })
  name!: string;

  @ApiPropertyOptional({ description: "是否内置角色" })
  builtin?: boolean;

  @ApiPropertyOptional({ description: "排序" })
  sort?: number;

  @ApiPropertyOptional({ description: "说明" })
  description?: string;

  @ApiPropertyOptional({ description: "状态", enum: ["active", "disabled"] })
  status?: "active" | "disabled";

  @ApiPropertyOptional({ description: "创建人 subject" })
  createdBySub?: string;
}

export class RoleUpdateDto {
  @ApiProperty({ description: "角色编码" })
  code!: string;

  @ApiProperty({ description: "角色名称" })
  name!: string;

  @ApiPropertyOptional({ description: "是否内置角色" })
  builtin?: boolean;

  @ApiPropertyOptional({ description: "排序" })
  sort?: number;

  @ApiPropertyOptional({ description: "说明" })
  description?: string;

  @ApiPropertyOptional({ description: "状态", enum: ["active", "disabled"] })
  status?: "active" | "disabled";

  @ApiPropertyOptional({ description: "更新人 subject" })
  updatedBySub?: string;
}

export class UserRoleDto {
  @ApiProperty({ description: "租户 ID" })
  tenantId!: string;

  @ApiProperty({ description: "用户 subject" })
  sub!: string;

  @ApiProperty({ description: "角色 ID" })
  roleId!: string;

  @ApiPropertyOptional({ description: "创建人 subject" })
  createdBySub?: string;
}

export class CheckDto {
  @ApiProperty({ description: "用户 subject" })
  sub!: string;

  @ApiProperty({ description: "租户 ID" })
  tenantId!: string;

  @ApiPropertyOptional({ description: "权限点编码。与 url 至少传一个" })
  code?: string;

  @ApiPropertyOptional({ description: "接口地址。与 code 至少传一个" })
  url?: string;
}
