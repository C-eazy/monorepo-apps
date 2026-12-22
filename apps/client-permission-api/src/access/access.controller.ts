import { Body, Controller, Delete, Get, Param, Post, Put, Query } from "@nestjs/common";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { AccessService } from "./access.service";
import {
  AccessQuerySchema,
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

@Controller()
export class AccessController {
  constructor(private readonly access: AccessService) {}

  @Post("checks")
  check(@Body(checkPipe) body: ReturnType<typeof CheckSchema.parse>) {
    return this.access.check(body);
  }

  @Get("me/access")
  currentAccess(@Query("sub") sub?: string, @Query("tenantId") tenantId?: string) {
    const parsed = new ZodValidationPipe(AccessQuerySchema).transform({ sub, tenantId });
    return this.access.currentAccess(parsed as ReturnType<typeof AccessQuerySchema.parse>);
  }

  @Get("subjects")
  listSubjects() {
    return this.access.listSubjects();
  }

  @Put("subjects/:sub")
  upsertSubject(
    @Param("sub", subPipe) sub: string,
    @Body(upsertSubjectPipe) body: ReturnType<typeof UpsertSubjectSchema.parse>,
  ) {
    return this.access.upsertSubject(sub, body);
  }

  @Get("subjects/:sub/tenants")
  listSubjectTenants(@Param("sub", subPipe) sub: string) {
    return this.access.listSubjectTenants(sub);
  }

  @Get("subjects/:sub")
  getSubject(@Param("sub", subPipe) sub: string) {
    return this.access.getSubject(sub);
  }

  @Get("permissions")
  listPermissions() {
    return this.access.listPermissions();
  }

  @Post("permissions")
  createPermission(@Body(permissionPipe) body: ReturnType<typeof PermissionSchema.parse>) {
    return this.access.createPermission(body);
  }

  @Put("permissions/:id")
  updatePermission(
    @Param("id", idPipe) id: string,
    @Body(permissionPipe) body: ReturnType<typeof PermissionSchema.parse>,
  ) {
    return this.access.updatePermission(id, body);
  }

  @Delete("permissions/:id")
  deletePermission(@Param("id", idPipe) id: string) {
    return this.access.deletePermission(id);
  }

  @Get("menus")
  listMenus() {
    return this.access.listMenus();
  }

  @Post("menus")
  createMenu(@Body(menuPipe) body: ReturnType<typeof MenuSchema.parse>) {
    return this.access.createMenu(body);
  }

  @Put("menus/:id")
  updateMenu(@Param("id", idPipe) id: string, @Body(menuPipe) body: ReturnType<typeof MenuSchema.parse>) {
    return this.access.updateMenu(id, body);
  }

  @Delete("menus/:id")
  deleteMenu(@Param("id", idPipe) id: string) {
    return this.access.deleteMenu(id);
  }

  @Get("packages")
  listPackages() {
    return this.access.listPackages();
  }

  @Post("packages")
  createPackage(@Body(packagePipe) body: ReturnType<typeof PackageSchema.parse>) {
    return this.access.createPackage(body);
  }

  @Put("packages/:id")
  updatePackage(@Param("id", idPipe) id: string, @Body(packagePipe) body: ReturnType<typeof PackageSchema.parse>) {
    return this.access.updatePackage(id, body);
  }

  @Get("packages/:id/menus")
  getPackageMenus(@Param("id", idPipe) id: string) {
    return this.access.getPackageMenus(id);
  }

  @Put("packages/:id/menus")
  setPackageMenus(@Param("id", idPipe) id: string, @Body(menuIdsPipe) body: ReturnType<typeof MenuIdsSchema.parse>) {
    return this.access.setPackageMenus(id, body);
  }

  @Delete("packages/:id")
  deletePackage(@Param("id", idPipe) id: string) {
    return this.access.deletePackage(id);
  }

  @Get("tenants/:tenantId/package")
  getTenantPackage(@Param("tenantId", tenantPipe) tenantId: string) {
    return this.access.getTenantPackage(tenantId);
  }

  @Put("tenants/:tenantId/package")
  bindTenantPackage(
    @Param("tenantId", tenantPipe) tenantId: string,
    @Body(bindPackagePipe) body: ReturnType<typeof BindPackageSchema.parse>,
  ) {
    return this.access.bindTenantPackage(tenantId, body);
  }

  @Get("roles")
  listRoles(@Query("tenantId") tenantId?: string) {
    return this.access.listRoles(tenantPipe.transform(tenantId) as string);
  }

  @Post("roles")
  createRole(@Body(rolePipe) body: ReturnType<typeof RoleSchema.parse>) {
    return this.access.createRole(body);
  }

  @Put("roles/:id")
  updateRole(@Param("id", idPipe) id: string, @Body(roleUpdatePipe) body: ReturnType<typeof RoleUpdateSchema.parse>) {
    return this.access.updateRole(id, body);
  }

  @Put("roles/:id/menus")
  setRoleMenus(@Param("id", idPipe) id: string, @Body(menuIdsPipe) body: ReturnType<typeof MenuIdsSchema.parse>) {
    return this.access.setRoleMenus(id, body);
  }

  @Delete("roles/:id")
  deleteRole(@Param("id", idPipe) id: string) {
    return this.access.deleteRole(id);
  }

  @Get("user-roles")
  listUserRoles(@Query("tenantId") tenantId?: string, @Query("sub") sub?: string) {
    const parsedTenantId = tenantPipe.transform(tenantId) as string;
    const parsedSub = sub?.trim() ? (subPipe.transform(sub.trim()) as string) : undefined;
    return this.access.listUserRoles(parsedTenantId, parsedSub);
  }

  @Post("user-roles")
  createUserRole(@Body(userRolePipe) body: ReturnType<typeof UserRoleSchema.parse>) {
    return this.access.createUserRole(body);
  }

  @Delete("user-roles/:id")
  deleteUserRole(@Param("id", idPipe) id: string) {
    return this.access.deleteUserRole(id);
  }
}
