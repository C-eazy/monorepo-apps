import { Body, Controller, Delete, Get, Param, Post, Put, Query } from "@nestjs/common";
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiTags } from "@nestjs/swagger";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { AccessService } from "./access.service";
import {
  BindPackageSchema,
  CheckSchema,
  IdParamSchema,
  MenuIdsSchema,
  MenuSchema,
  PackageSchema,
  PermissionSchema,
  RoleSchema,
  RoleUpdateSchema,
  SubParamSchema,
  TenantIdSchema,
  UpsertSubjectSchema,
  UserRoleSchema,
} from "./access.schemas";
import {
  BindPackageDto,
  CheckDto,
  MenuDto,
  MenuIdsDto,
  PackageDto,
  PermissionDto,
  RoleDto,
  RoleUpdateDto,
  UpsertSubjectDto,
  UserRoleDto,
} from "./access.swagger";

const upsertSubjectPipe = new ZodValidationPipe(UpsertSubjectSchema);
const permissionPipe = new ZodValidationPipe(PermissionSchema);
const menuPipe = new ZodValidationPipe(MenuSchema);
const packagePipe = new ZodValidationPipe(PackageSchema);
const menuIdsPipe = new ZodValidationPipe(MenuIdsSchema);
const bindPackagePipe = new ZodValidationPipe(BindPackageSchema);
const rolePipe = new ZodValidationPipe(RoleSchema);
const roleUpdatePipe = new ZodValidationPipe(RoleUpdateSchema);
const userRolePipe = new ZodValidationPipe(UserRoleSchema);
const checkPipe = new ZodValidationPipe(CheckSchema);
const subPipe = new ZodValidationPipe(SubParamSchema);
const idPipe = new ZodValidationPipe(IdParamSchema);
const tenantPipe = new ZodValidationPipe(TenantIdSchema);

@ApiTags("业务权限")
@Controller()
export class AccessController {
  constructor(private readonly access: AccessService) {}

  @Post("checks")
  @ApiOperation({ summary: "检查权限", description: "按权限点编码或接口地址检查。code 和 url 至少传一个。" })
  @ApiBody({ type: CheckDto })
  check(@Body(checkPipe) body: ReturnType<typeof CheckSchema.parse>) {
    return this.access.check(body);
  }

  @Get("subjects")
  @ApiOperation({ summary: "成员列表", description: "带 page 或 pageSize 时分页返回。账号、昵称按模糊匹配。" })
  @ApiQuery({ name: "page", required: false, description: "页码，从 1 开始", example: 1 })
  @ApiQuery({ name: "pageSize", required: false, description: "每页条数，最大 100", example: 10 })
  @ApiQuery({ name: "sub", required: false, description: "用户账号" })
  @ApiQuery({ name: "displayName", required: false, description: "用户昵称" })
  listSubjects(@Query() query: Record<string, unknown>) {
    return this.access.listSubjects(query);
  }

  @Put("subjects/:sub")
  @ApiOperation({ summary: "登记或更新成员" })
  @ApiParam({ name: "sub", description: "用户 subject" })
  @ApiBody({ type: UpsertSubjectDto })
  upsertSubject(
    @Param("sub", subPipe) sub: string,
    @Body(upsertSubjectPipe) body: ReturnType<typeof UpsertSubjectSchema.parse>,
  ) {
    return this.access.upsertSubject(sub, body);
  }

  @Get("subjects/:sub/tenants")
  @ApiOperation({ summary: "成员所属租户" })
  @ApiParam({ name: "sub", description: "用户 subject" })
  listSubjectTenants(@Param("sub", subPipe) sub: string) {
    return this.access.listSubjectTenants(sub);
  }

  @Get("subjects/:sub")
  @ApiOperation({ summary: "成员详情" })
  @ApiParam({ name: "sub", description: "用户 subject" })
  getSubject(@Param("sub", subPipe) sub: string) {
    return this.access.getSubject(sub);
  }

  @Get("permissions")
  @ApiOperation({ summary: "权限点列表", description: "带 page 或 pageSize 时分页返回。名称、编码、url 按模糊匹配。" })
  @ApiQuery({ name: "page", required: false, description: "页码，从 1 开始", example: 1 })
  @ApiQuery({ name: "pageSize", required: false, description: "每页条数，最大 100", example: 10 })
  @ApiQuery({ name: "name", required: false, description: "权限点名称" })
  @ApiQuery({ name: "code", required: false, description: "权限点编码" })
  @ApiQuery({ name: "url", required: false, description: "接口地址" })
  listPermissions(@Query() query: Record<string, unknown>) {
    return this.access.listPermissions(query);
  }

  @Post("permissions")
  @ApiOperation({ summary: "新增权限点" })
  @ApiBody({ type: PermissionDto })
  createPermission(@Body(permissionPipe) body: ReturnType<typeof PermissionSchema.parse>) {
    return this.access.createPermission(body);
  }

  @Put("permissions/:id")
  @ApiOperation({ summary: "修改权限点" })
  @ApiParam({ name: "id", description: "权限点 ID" })
  @ApiBody({ type: PermissionDto })
  updatePermission(
    @Param("id", idPipe) id: string,
    @Body(permissionPipe) body: ReturnType<typeof PermissionSchema.parse>,
  ) {
    return this.access.updatePermission(id, body);
  }

  @Delete("permissions/:id")
  @ApiOperation({ summary: "删除权限点" })
  @ApiParam({ name: "id", description: "权限点 ID" })
  deletePermission(@Param("id", idPipe) id: string) {
    return this.access.deletePermission(id);
  }

  @Get("menus")
  @ApiOperation({ summary: "菜单列表" })
  listMenus() {
    return this.access.listMenus();
  }

  @Post("menus")
  @ApiOperation({ summary: "新增菜单" })
  @ApiBody({ type: MenuDto })
  createMenu(@Body(menuPipe) body: ReturnType<typeof MenuSchema.parse>) {
    return this.access.createMenu(body);
  }

  @Put("menus/:id")
  @ApiOperation({ summary: "修改菜单" })
  @ApiParam({ name: "id", description: "菜单 ID" })
  @ApiBody({ type: MenuDto })
  updateMenu(@Param("id", idPipe) id: string, @Body(menuPipe) body: ReturnType<typeof MenuSchema.parse>) {
    return this.access.updateMenu(id, body);
  }

  @Delete("menus/:id")
  @ApiOperation({ summary: "删除菜单" })
  @ApiParam({ name: "id", description: "菜单 ID" })
  deleteMenu(@Param("id", idPipe) id: string) {
    return this.access.deleteMenu(id);
  }

  @Get("packages")
  @ApiOperation({ summary: "权限包列表", description: "带 page 或 pageSize 时分页返回。名称按模糊匹配。" })
  @ApiQuery({ name: "page", required: false, description: "页码，从 1 开始", example: 1 })
  @ApiQuery({ name: "pageSize", required: false, description: "每页条数，最大 100", example: 10 })
  @ApiQuery({ name: "name", required: false, description: "套餐名称" })
  @ApiQuery({ name: "status", required: false, description: "状态", enum: ["active", "disabled"] })
  listPackages(@Query() query: Record<string, unknown>) {
    return this.access.listPackages(query);
  }

  @Post("packages")
  @ApiOperation({ summary: "新增权限包" })
  @ApiBody({ type: PackageDto })
  createPackage(@Body(packagePipe) body: ReturnType<typeof PackageSchema.parse>) {
    return this.access.createPackage(body);
  }

  @Put("packages/:id")
  @ApiOperation({ summary: "修改权限包" })
  @ApiParam({ name: "id", description: "权限包 ID" })
  @ApiBody({ type: PackageDto })
  updatePackage(@Param("id", idPipe) id: string, @Body(packagePipe) body: ReturnType<typeof PackageSchema.parse>) {
    return this.access.updatePackage(id, body);
  }

  @Get("packages/:id/menus")
  @ApiOperation({ summary: "权限包菜单" })
  @ApiParam({ name: "id", description: "权限包 ID" })
  getPackageMenus(@Param("id", idPipe) id: string) {
    return this.access.getPackageMenus(id);
  }

  @Put("packages/:id/menus")
  @ApiOperation({ summary: "设置权限包菜单" })
  @ApiParam({ name: "id", description: "权限包 ID" })
  @ApiBody({ type: MenuIdsDto })
  setPackageMenus(@Param("id", idPipe) id: string, @Body(menuIdsPipe) body: ReturnType<typeof MenuIdsSchema.parse>) {
    return this.access.setPackageMenus(id, body);
  }

  @Delete("packages/:id")
  @ApiOperation({ summary: "删除权限包" })
  @ApiParam({ name: "id", description: "权限包 ID" })
  deletePackage(@Param("id", idPipe) id: string) {
    return this.access.deletePackage(id);
  }

  @Get("tenants")
  @ApiOperation({ summary: "租户列表" })
  listTenants() {
    return this.access.listTenants();
  }

  @Get("tenants/:tenantId/package")
  @ApiOperation({ summary: "租户当前权限包" })
  @ApiParam({ name: "tenantId", description: "租户 ID" })
  getTenantPackage(@Param("tenantId", tenantPipe) tenantId: string) {
    return this.access.getTenantPackage(tenantId);
  }

  @Put("tenants/:tenantId/package")
  @ApiOperation({ summary: "绑定租户权限包" })
  @ApiParam({ name: "tenantId", description: "租户 ID" })
  @ApiBody({ type: BindPackageDto })
  bindTenantPackage(
    @Param("tenantId", tenantPipe) tenantId: string,
    @Body(bindPackagePipe) body: ReturnType<typeof BindPackageSchema.parse>,
  ) {
    return this.access.bindTenantPackage(tenantId, body);
  }

  @Get("roles")
  @ApiOperation({ summary: "角色列表", description: "带 page 或 pageSize 时分页返回。名称按模糊匹配。" })
  @ApiQuery({ name: "tenantId", required: true, description: "租户 ID" })
  @ApiQuery({ name: "page", required: false, description: "页码，从 1 开始", example: 1 })
  @ApiQuery({ name: "pageSize", required: false, description: "每页条数，最大 100", example: 10 })
  @ApiQuery({ name: "name", required: false, description: "角色名称" })
  @ApiQuery({ name: "status", required: false, description: "状态", enum: ["active", "disabled"] })
  listRoles(@Query() query: Record<string, unknown>) {
    return this.access.listRoles(tenantPipe.transform(query.tenantId) as string, query);
  }

  @Post("roles")
  @ApiOperation({ summary: "新增角色" })
  @ApiBody({ type: RoleDto })
  createRole(@Body(rolePipe) body: ReturnType<typeof RoleSchema.parse>) {
    return this.access.createRole(body);
  }

  @Put("roles/:id")
  @ApiOperation({ summary: "修改角色" })
  @ApiParam({ name: "id", description: "角色 ID" })
  @ApiBody({ type: RoleUpdateDto })
  updateRole(@Param("id", idPipe) id: string, @Body(roleUpdatePipe) body: ReturnType<typeof RoleUpdateSchema.parse>) {
    return this.access.updateRole(id, body);
  }

  @Put("roles/:id/menus")
  @ApiOperation({ summary: "设置角色菜单" })
  @ApiParam({ name: "id", description: "角色 ID" })
  @ApiBody({ type: MenuIdsDto })
  setRoleMenus(@Param("id", idPipe) id: string, @Body(menuIdsPipe) body: ReturnType<typeof MenuIdsSchema.parse>) {
    return this.access.setRoleMenus(id, body);
  }

  @Delete("roles/:id")
  @ApiOperation({ summary: "删除角色" })
  @ApiParam({ name: "id", description: "角色 ID" })
  deleteRole(@Param("id", idPipe) id: string) {
    return this.access.deleteRole(id);
  }

  @Get("userRoles")
  @ApiOperation({ summary: "用户角色列表" })
  @ApiQuery({ name: "tenantId", required: true, description: "租户 ID" })
  @ApiQuery({ name: "sub", required: false, description: "按用户 subject 过滤" })
  listUserRoles(@Query("tenantId") tenantId?: string, @Query("sub") sub?: string) {
    const parsedTenantId = tenantPipe.transform(tenantId) as string;
    const parsedSub = sub?.trim() ? (subPipe.transform(sub.trim()) as string) : undefined;
    return this.access.listUserRoles(parsedTenantId, parsedSub);
  }

  @Post("userRoles")
  @ApiOperation({ summary: "分配角色" })
  @ApiBody({ type: UserRoleDto })
  createUserRole(@Body(userRolePipe) body: ReturnType<typeof UserRoleSchema.parse>) {
    return this.access.createUserRole(body);
  }

  @Delete("userRoles/:id")
  @ApiOperation({ summary: "取消角色分配" })
  @ApiParam({ name: "id", description: "分配记录 ID" })
  deleteUserRole(@Param("id", idPipe) id: string) {
    return this.access.deleteUserRole(id);
  }
}
