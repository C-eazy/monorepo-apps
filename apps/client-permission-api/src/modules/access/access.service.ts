import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, asc, count, eq, ilike, inArray, type SQL } from "drizzle-orm";
import type { z } from "zod";
import { DatabaseService } from "../../database/database.service";
import {
  menus,
  packageMenus,
  packages,
  permissions,
  roleMenus,
  roles,
  subjects,
  tenantPackages,
  userRoles,
} from "../../database/schema";
import type {
  AccessQuerySchema,
  BindPackageSchema,
  CheckSchema,
  MenuIdsSchema,
  MenuSchema,
  PackageSchema,
  PermissionSchema,
  RoleSchema,
  RoleUpdateSchema,
  UpsertSubjectSchema,
  UserRoleSchema,
} from "./access.schemas";

type MenuInput = z.infer<typeof MenuSchema>;
type PermissionInput = z.infer<typeof PermissionSchema>;
type PackageInput = z.infer<typeof PackageSchema>;
type RoleInput = z.infer<typeof RoleSchema>;
type RoleUpdateInput = z.infer<typeof RoleUpdateSchema>;

function pgCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") {
    return undefined;
  }
  if ("code" in error && typeof error.code === "string") {
    return error.code;
  }
  return "cause" in error ? pgCode(error.cause) : undefined;
}

function uniqueIds(ids: string[]) {
  return [...new Set(ids)];
}

function text(value: unknown) {
  return value == null ? "" : String(value).trim();
}

function wantsPage(query: Record<string, unknown>) {
  return text(query.page) !== "" || text(query.pageSize) !== "";
}

function readPage(query: Record<string, unknown>) {
  const page = Math.max(1, Number(query.page ?? 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize ?? 10) || 10));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

function like(value: string) {
  return `%${value}%`;
}

function whereOf(conditions: Array<SQL | undefined>) {
  const filters = conditions.filter((item): item is SQL => Boolean(item));
  return filters.length ? and(...filters) : undefined;
}

@Injectable()
export class AccessService {
  constructor(private readonly database: DatabaseService) {}

  async upsertSubject(sub: string, input: z.infer<typeof UpsertSubjectSchema>) {
    const existing = await this.database.db.query.subjects.findFirst({
      where: eq(subjects.sub, sub),
    });
    if (!existing) {
      const [created] = await this.database.db
        .insert(subjects)
        .values({
          sub,
          displayName: input.displayName ?? "",
          email: input.email ?? null,
        })
        .returning();
      return created;
    }
    const [updated] = await this.database.db
      .update(subjects)
      .set({
        ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        updatedAt: new Date(),
      })
      .where(eq(subjects.id, existing.id))
      .returning();
    return updated;
  }

  async listSubjects(query: Record<string, unknown> = {}) {
    const account = text(query.sub) || text(query.account);
    const name = text(query.displayName) || text(query.name);
    const where = whereOf([
      account ? ilike(subjects.sub, like(account)) : undefined,
      name ? ilike(subjects.displayName, like(name)) : undefined,
    ]);
    const ordered = this.database.db.select().from(subjects).where(where).orderBy(asc(subjects.sub));
    if (!wantsPage(query)) {
      return ordered;
    }
    const { page, pageSize, offset } = readPage(query);
    const [totalRow] = await this.database.db.select({ total: count() }).from(subjects).where(where);
    const items = await ordered.limit(pageSize).offset(offset);
    return { items, total: Number(totalRow?.total ?? 0), page, pageSize };
  }

  async getSubject(sub: string) {
    const subject = await this.database.db.query.subjects.findFirst({
      where: eq(subjects.sub, sub),
    });
    if (!subject) {
      throw new NotFoundException("用户不存在");
    }
    return subject;
  }

  /** 这个人被分配过角色的租户。登录时用它决定进入哪个租户。 */
  async listSubjectTenants(sub: string) {
    const subject = await this.database.db.query.subjects.findFirst({
      where: eq(subjects.sub, sub),
    });
    if (!subject) {
      return { tenantIds: [] as string[] };
    }
    const rows = await this.database.db
      .selectDistinct({ tenantId: userRoles.tenantId })
      .from(userRoles)
      .where(eq(userRoles.subjectId, subject.id))
      .orderBy(asc(userRoles.tenantId));
    return { tenantIds: rows.map((row) => row.tenantId) };
  }

  async listPermissions(query: Record<string, unknown> = {}) {
    const name = text(query.name);
    const code = text(query.code);
    const url = text(query.url);
    const where = whereOf([
      name ? ilike(permissions.name, like(name)) : undefined,
      code ? ilike(permissions.code, like(code)) : undefined,
      url ? ilike(permissions.url, like(url)) : undefined,
    ]);
    const ordered = this.database.db.select().from(permissions).where(where).orderBy(asc(permissions.code));
    if (!wantsPage(query)) {
      return ordered;
    }
    const { page, pageSize, offset } = readPage(query);
    const [totalRow] = await this.database.db.select({ total: count() }).from(permissions).where(where);
    const items = await ordered.limit(pageSize).offset(offset);
    return { items, total: Number(totalRow?.total ?? 0), page, pageSize };
  }

  async createPermission(input: PermissionInput) {
    try {
      const [created] = await this.database.db
        .insert(permissions)
        .values({
          code: input.code,
          name: input.name,
          url: input.url ?? null,
          service: input.service ?? "",
          description: input.description ?? "",
          createdBy: await this.actorId(input.createdBySub),
          updatedBy: await this.actorId(input.createdBySub),
        })
        .returning();
      return created;
    } catch (error) {
      this.rethrow(error, "权限点编码已存在");
    }
  }

  async updatePermission(id: string, input: PermissionInput) {
    try {
      const [updated] = await this.database.db
        .update(permissions)
        .set({
          code: input.code,
          name: input.name,
          url: input.url ?? null,
          service: input.service ?? "",
          description: input.description ?? "",
          updatedAt: new Date(),
          updatedBy: await this.actorId(input.createdBySub),
        })
        .where(eq(permissions.id, id))
        .returning();
      if (!updated) {
        throw new NotFoundException("权限点不存在");
      }
      return updated;
    } catch (error) {
      this.rethrow(error, "权限点编码已存在");
    }
  }

  async deletePermission(id: string) {
    try {
      const [deleted] = await this.database.db.delete(permissions).where(eq(permissions.id, id)).returning({ id: permissions.id });
      if (!deleted) {
        throw new NotFoundException("权限点不存在");
      }
      return deleted;
    } catch (error) {
      this.rethrow(error, "权限点编码已存在", "权限点仍被菜单使用");
    }
  }

  async listMenus() {
    return this.database.db.select().from(menus).orderBy(asc(menus.sort), asc(menus.name));
  }

  async createMenu(input: MenuInput) {
    await this.assertMenuShape(input);
    try {
      const [created] = await this.database.db
        .insert(menus)
        .values({
          parentId: input.parentId ?? null,
          type: input.type,
          name: input.name,
          icon: input.icon ?? "",
          sort: input.sort ?? 0,
          visible: input.visible ?? true,
          route: input.type === "page" ? input.route ?? null : null,
          pageId: input.type === "page" ? input.pageId ?? null : null,
          permissionId: input.type === "directory" ? null : input.permissionId ?? null,
          createdBy: await this.actorId(input.createdBySub),
          updatedBy: await this.actorId(input.createdBySub),
        })
        .returning();
      return created;
    } catch (error) {
      this.rethrow(error, "这个页面已经挂到菜单上", "菜单引用的权限点不存在");
    }
  }

  async updateMenu(id: string, input: MenuInput) {
    const current = await this.database.db.query.menus.findFirst({ where: eq(menus.id, id) });
    if (!current) {
      throw new NotFoundException("菜单不存在");
    }
    if (current.type !== input.type) {
      throw new BadRequestException("不能修改菜单类型");
    }
    await this.assertMenuShape(input, id);
    try {
      const [updated] = await this.database.db
        .update(menus)
        .set({
          parentId: input.parentId ?? null,
          name: input.name,
          icon: input.icon ?? "",
          sort: input.sort ?? 0,
          visible: input.visible ?? true,
          route: input.type === "page" ? input.route ?? null : null,
          pageId: input.type === "page" ? input.pageId ?? null : null,
          permissionId: input.type === "directory" ? null : input.permissionId ?? null,
          updatedAt: new Date(),
          updatedBy: await this.actorId(input.createdBySub),
        })
        .where(eq(menus.id, id))
        .returning();
      return updated;
    } catch (error) {
      this.rethrow(error, "这个页面已经挂到菜单上", "菜单引用的权限点不存在");
    }
  }

  async deleteMenu(id: string) {
    const [deleted] = await this.database.db.delete(menus).where(eq(menus.id, id)).returning({ id: menus.id });
    if (!deleted) {
      throw new NotFoundException("菜单不存在");
    }
    return deleted;
  }

  async listPackages(query: Record<string, unknown> = {}) {
    const name = text(query.name);
    const status = text(query.status);
    const where = whereOf([
      name ? ilike(packages.name, like(name)) : undefined,
      status === "active" || status === "disabled" ? eq(packages.status, status) : undefined,
    ]);
    const ordered = this.database.db.select().from(packages).where(where).orderBy(asc(packages.code));
    if (!wantsPage(query)) {
      return ordered;
    }
    const { page, pageSize, offset } = readPage(query);
    const [totalRow] = await this.database.db.select({ total: count() }).from(packages).where(where);
    const items = await ordered.limit(pageSize).offset(offset);
    return { items, total: Number(totalRow?.total ?? 0), page, pageSize };
  }

  async createPackage(input: PackageInput) {
    try {
      const [created] = await this.database.db
        .insert(packages)
        .values({
          code: input.code,
          name: input.name,
          description: input.description ?? "",
          status: input.status ?? "active",
          createdBy: await this.actorId(input.createdBySub),
          updatedBy: await this.actorId(input.createdBySub),
        })
        .returning();
      return created;
    } catch (error) {
      this.rethrow(error, "套餐编号已存在");
    }
  }

  async updatePackage(id: string, input: PackageInput) {
    try {
      const [updated] = await this.database.db
        .update(packages)
        .set({
          code: input.code,
          name: input.name,
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          updatedAt: new Date(),
          updatedBy: await this.actorId(input.createdBySub),
        })
        .where(eq(packages.id, id))
        .returning();
      if (!updated) {
        throw new NotFoundException("套餐不存在");
      }
      return updated;
    } catch (error) {
      this.rethrow(error, "套餐编号已存在");
    }
  }

  async deletePackage(id: string) {
    try {
      const [deleted] = await this.database.db.delete(packages).where(eq(packages.id, id)).returning({ id: packages.id });
      if (!deleted) {
        throw new NotFoundException("套餐不存在");
      }
      return deleted;
    } catch (error) {
      this.rethrow(error, "套餐编号已存在", "套餐仍被租户使用");
    }
  }

  async getPackageMenus(id: string) {
    await this.requirePackage(id);
    const rows = await this.database.db.select({ menuId: packageMenus.menuId }).from(packageMenus).where(eq(packageMenus.packageId, id));
    return { packageId: id, menuIds: rows.map((row) => row.menuId) };
  }

  async setPackageMenus(id: string, input: z.infer<typeof MenuIdsSchema>) {
    await this.requirePackage(id);
    const menuIds = uniqueIds(input.menuIds);
    await this.requireMenus(menuIds);
    await this.database.db.transaction(async (tx) => {
      await tx.delete(packageMenus).where(eq(packageMenus.packageId, id));
      if (menuIds.length > 0) {
        await tx.insert(packageMenus).values(menuIds.map((menuId) => ({ packageId: id, menuId })));
      }
    });
    return { packageId: id, menuIds };
  }

  async listTenants() {
    return this.database.db
      .select({
        tenantId: tenantPackages.tenantId,
        packageId: packages.id,
        packageCode: packages.code,
        packageName: packages.name,
        packageStatus: packages.status,
      })
      .from(tenantPackages)
      .innerJoin(packages, eq(packages.id, tenantPackages.packageId))
      .orderBy(asc(tenantPackages.tenantId));
  }

  async getTenantPackage(tenantId: string) {
    const binding = await this.database.db.query.tenantPackages.findFirst({
      where: eq(tenantPackages.tenantId, tenantId),
    });
    if (!binding) {
      throw new NotFoundException("租户尚未绑定套餐");
    }
    return binding;
  }

  async bindTenantPackage(tenantId: string, input: z.infer<typeof BindPackageSchema>) {
    await this.requirePackage(input.packageId);
    const [saved] = await this.database.db
      .insert(tenantPackages)
      .values({ tenantId, packageId: input.packageId })
      .onConflictDoUpdate({
        target: tenantPackages.tenantId,
        set: { packageId: input.packageId },
      })
      .returning();
    return saved;
  }

  async listRoles(tenantId: string, query: Record<string, unknown> = {}) {
    const name = text(query.name);
    const status = text(query.status);
    const where = whereOf([
      eq(roles.tenantId, tenantId),
      name ? ilike(roles.name, like(name)) : undefined,
      status === "active" || status === "disabled" ? eq(roles.status, status) : undefined,
    ]);
    const ordered = this.database.db.select().from(roles).where(where).orderBy(asc(roles.sort), asc(roles.code));
    if (!wantsPage(query)) {
      return this.withRoleMenus(await ordered);
    }
    const { page, pageSize, offset } = readPage(query);
    const [totalRow] = await this.database.db.select({ total: count() }).from(roles).where(where);
    const items = await this.withRoleMenus(await ordered.limit(pageSize).offset(offset));
    return { items, total: Number(totalRow?.total ?? 0), page, pageSize };
  }

  private async withRoleMenus<T extends { id: string }>(rows: T[]) {
    if (rows.length === 0) {
      return rows.map((role) => ({ ...role, menuIds: [] as string[] }));
    }
    const links = await this.database.db
      .select({ roleId: roleMenus.roleId, menuId: roleMenus.menuId })
      .from(roleMenus)
      .where(inArray(roleMenus.roleId, rows.map((role) => role.id)));
    return rows.map((role) => ({
      ...role,
      menuIds: links.filter((link) => link.roleId === role.id).map((link) => link.menuId),
    }));
  }

  async createRole(input: RoleInput) {
    try {
      const [created] = await this.database.db
        .insert(roles)
        .values({
          tenantId: input.tenantId,
          code: input.code,
          name: input.name,
          builtin: input.builtin ?? false,
          sort: input.sort ?? 0,
          description: input.description ?? "",
          status: input.status ?? "active",
          createdBy: await this.actorId(input.createdBySub),
          updatedBy: await this.actorId(input.createdBySub),
        })
        .returning();
      return { ...created, menuIds: [] as string[] };
    } catch (error) {
      this.rethrow(error, "角色标识已存在");
    }
  }

  async updateRole(id: string, input: RoleUpdateInput) {
    try {
      const [updated] = await this.database.db
        .update(roles)
        .set({
          code: input.code,
          name: input.name,
          ...(input.builtin !== undefined ? { builtin: input.builtin } : {}),
          ...(input.sort !== undefined ? { sort: input.sort } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          updatedAt: new Date(),
          updatedBy: await this.actorId(input.updatedBySub),
        })
        .where(eq(roles.id, id))
        .returning();
      if (!updated) {
        throw new NotFoundException("角色不存在");
      }
      return updated;
    } catch (error) {
      this.rethrow(error, "角色标识已存在");
    }
  }

  async deleteRole(id: string) {
    const [deleted] = await this.database.db.delete(roles).where(eq(roles.id, id)).returning({ id: roles.id });
    if (!deleted) {
      throw new NotFoundException("角色不存在");
    }
    return deleted;
  }

  async setRoleMenus(id: string, input: z.infer<typeof MenuIdsSchema>) {
    const role = await this.database.db.query.roles.findFirst({ where: eq(roles.id, id) });
    if (!role) {
      throw new NotFoundException("角色不存在");
    }
    const binding = await this.database.db.query.tenantPackages.findFirst({
      where: eq(tenantPackages.tenantId, role.tenantId),
    });
    if (!binding) {
      throw new BadRequestException("租户尚未绑定套餐");
    }
    const menuIds = uniqueIds(input.menuIds);
    const allowed = await this.database.db
      .select({ menuId: packageMenus.menuId })
      .from(packageMenus)
      .where(eq(packageMenus.packageId, binding.packageId));
    const allowedIds = new Set(allowed.map((row) => row.menuId));
    if (menuIds.some((menuId) => !allowedIds.has(menuId))) {
      throw new BadRequestException("角色菜单超出了租户套餐");
    }
    await this.database.db.transaction(async (tx) => {
      await tx.delete(roleMenus).where(eq(roleMenus.roleId, id));
      if (menuIds.length > 0) {
        await tx.insert(roleMenus).values(menuIds.map((menuId) => ({ roleId: id, menuId })));
      }
    });
    return { roleId: id, menuIds };
  }

  async listUserRoles(tenantId: string, sub?: string) {
    const filters = [eq(userRoles.tenantId, tenantId)];
    if (sub) {
      const subject = await this.getSubject(sub);
      filters.push(eq(userRoles.subjectId, subject.id));
    }
    return this.database.db
      .select({
        id: userRoles.id,
        tenantId: userRoles.tenantId,
        sub: subjects.sub,
        displayName: subjects.displayName,
        roleId: roles.id,
        roleCode: roles.code,
        roleName: roles.name,
        createdAt: userRoles.createdAt,
      })
      .from(userRoles)
      .innerJoin(subjects, eq(subjects.id, userRoles.subjectId))
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(and(...filters))
      .orderBy(asc(subjects.sub), asc(roles.code));
  }

  async createUserRole(input: z.infer<typeof UserRoleSchema>) {
    const subject = await this.getSubject(input.sub);
    const role = await this.database.db.query.roles.findFirst({ where: eq(roles.id, input.roleId) });
    if (!role) {
      throw new BadRequestException("角色不存在");
    }
    if (role.tenantId !== input.tenantId) {
      throw new BadRequestException("角色不属于这个租户");
    }
    try {
      const [created] = await this.database.db
        .insert(userRoles)
        .values({
          tenantId: input.tenantId,
          subjectId: subject.id,
          roleId: role.id,
          createdBy: await this.actorId(input.createdBySub),
        })
        .returning();
      return {
        id: created.id,
        tenantId: created.tenantId,
        sub: subject.sub,
        roleId: role.id,
        roleCode: role.code,
        createdAt: created.createdAt,
      };
    } catch (error) {
      this.rethrow(error, "角色已分配");
    }
  }

  async deleteUserRole(id: string) {
    const [deleted] = await this.database.db.delete(userRoles).where(eq(userRoles.id, id)).returning({ id: userRoles.id });
    if (!deleted) {
      throw new NotFoundException("角色分配不存在");
    }
    return deleted;
  }

  async check(input: z.infer<typeof CheckSchema>) {
    const subject = await this.database.db.query.subjects.findFirst({
      where: eq(subjects.sub, input.sub),
    });
    if (!subject) {
      return { allowed: false, reason: "subject_missing" };
    }
    const context = await this.tenantContext(input.tenantId, subject.id);
    if (!context.ok) {
      return { allowed: false, reason: context.reason };
    }
    if (context.roleIds.length === 0) {
      return { allowed: false, reason: (await this.permissionExists(input)) ? "denied" : "unknown_permission" };
    }
    const matched = await this.database.db
      .select({ id: permissions.id })
      .from(permissions)
      .innerJoin(menus, eq(menus.permissionId, permissions.id))
      .innerJoin(packageMenus, and(eq(packageMenus.menuId, menus.id), eq(packageMenus.packageId, context.packageId)))
      .innerJoin(roleMenus, and(eq(roleMenus.menuId, menus.id), inArray(roleMenus.roleId, context.roleIds)))
      .where(
        and(
          input.code ? eq(permissions.code, input.code) : undefined,
          input.url ? eq(permissions.url, input.url) : undefined,
        ),
      )
      .limit(1);
    if (matched.length === 0 && !(await this.permissionExists(input))) {
      return { allowed: false, reason: "unknown_permission" };
    }
    return matched.length > 0 ? { allowed: true, reason: "allowed" } : { allowed: false, reason: "denied" };
  }

  async currentAccess(input: z.infer<typeof AccessQuerySchema>) {
    const subject = await this.database.db.query.subjects.findFirst({
      where: eq(subjects.sub, input.sub),
    });
    if (!subject) {
      return { menus: [], codes: [] as string[] };
    }
    const context = await this.tenantContext(input.tenantId, subject.id);
    if (!context.ok || context.roleIds.length === 0) {
      return { menus: [], codes: [] as string[] };
    }
    const rows = await this.database.db
      .select({
        id: menus.id,
        parentId: menus.parentId,
        type: menus.type,
        name: menus.name,
        icon: menus.icon,
        sort: menus.sort,
        visible: menus.visible,
        route: menus.route,
        pageId: menus.pageId,
        permissionCode: permissions.code,
      })
      .from(menus)
      .innerJoin(packageMenus, and(eq(packageMenus.menuId, menus.id), eq(packageMenus.packageId, context.packageId)))
      .innerJoin(roleMenus, and(eq(roleMenus.menuId, menus.id), inArray(roleMenus.roleId, context.roleIds)))
      .leftJoin(permissions, eq(permissions.id, menus.permissionId))
      .orderBy(asc(menus.sort), asc(menus.name));

    const codes = [...new Set(rows.flatMap((row) => (row.permissionCode ? [row.permissionCode] : [])))].sort();
    const visible = rows.filter((row) => row.visible && row.type !== "button");
    const ids = new Set(visible.map((row) => row.id));
    return {
      codes,
      menus: visible
        .filter((row) => row.parentId === null || ids.has(row.parentId))
        .map((row) => ({
          id: row.id,
          parentId: row.parentId,
          type: row.type,
          name: row.name,
          icon: row.icon,
          sort: row.sort,
          route: row.route,
          pageId: row.pageId,
        })),
    };
  }

  private async tenantContext(tenantId: string, subjectId: string) {
    const binding = await this.database.db.query.tenantPackages.findFirst({
      where: eq(tenantPackages.tenantId, tenantId),
    });
    if (!binding) {
      return { ok: false as const, reason: "tenant_unbound" };
    }
    const pack = await this.database.db.query.packages.findFirst({
      where: eq(packages.id, binding.packageId),
    });
    if (!pack || pack.status !== "active") {
      return { ok: false as const, reason: "package_disabled" };
    }
    const granted = await this.database.db
      .select({ roleId: userRoles.roleId })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(and(eq(userRoles.tenantId, tenantId), eq(userRoles.subjectId, subjectId), eq(roles.status, "active")));
    return { ok: true as const, packageId: binding.packageId, roleIds: granted.map((row) => row.roleId) };
  }

  private async permissionExists(input: z.infer<typeof CheckSchema>) {
    const row = await this.database.db.query.permissions.findFirst({
      where: and(input.code ? eq(permissions.code, input.code) : undefined, input.url ? eq(permissions.url, input.url) : undefined),
    });
    return Boolean(row);
  }

  private async assertMenuShape(input: MenuInput, selfId?: string) {
    if (input.parentId && input.parentId === selfId) {
      throw new BadRequestException("上级菜单不能是自己");
    }
    if (input.type === "directory" && (input.pageId || input.permissionId || input.route)) {
      throw new BadRequestException("目录不能填写路由、页面或权限点");
    }
    if (input.type === "page" && !input.pageId && !input.route) {
      throw new BadRequestException("页面需要路由或已发布页面");
    }
    if (input.type === "button") {
      if (!input.parentId || !input.permissionId || input.pageId || input.route) {
        throw new BadRequestException("按钮必须挂在页面下并指定权限点");
      }
    }
    if (input.permissionId && input.type !== "directory") {
      const permission = await this.database.db.query.permissions.findFirst({
        where: eq(permissions.id, input.permissionId),
      });
      if (!permission) {
        throw new BadRequestException("权限点不存在");
      }
    }
    if (!input.parentId) {
      if (input.type === "button") {
        throw new BadRequestException("按钮必须挂在页面下并指定权限点");
      }
      return;
    }
    const parent = await this.database.db.query.menus.findFirst({ where: eq(menus.id, input.parentId) });
    if (!parent) {
      throw new BadRequestException("上级菜单不存在");
    }
    if (input.type === "button" && parent.type !== "page") {
      throw new BadRequestException("按钮必须挂在页面下");
    }
    if (input.type === "page" && parent.type !== "directory") {
      throw new BadRequestException("页面必须挂在目录下");
    }
    if (input.type === "directory" && parent.type !== "directory") {
      throw new BadRequestException("目录只能挂在目录下");
    }
  }

  private async requirePackage(id: string) {
    const pack = await this.database.db.query.packages.findFirst({ where: eq(packages.id, id) });
    if (!pack) {
      throw new NotFoundException("套餐不存在");
    }
    return pack;
  }

  private async requireMenus(menuIds: string[]) {
    if (menuIds.length === 0) {
      return;
    }
    const rows = await this.database.db.select({ id: menus.id }).from(menus).where(inArray(menus.id, menuIds));
    if (rows.length !== menuIds.length) {
      throw new BadRequestException("菜单不存在");
    }
  }

  private async actorId(sub?: string) {
    if (!sub) {
      return null;
    }
    const subject = await this.database.db.query.subjects.findFirst({ where: eq(subjects.sub, sub) });
    if (!subject) {
      throw new BadRequestException("操作人不存在");
    }
    return subject.id;
  }

  private rethrow(error: unknown, conflict: string, restricted = "数据仍被引用"): never {
    if (error instanceof NotFoundException || error instanceof BadRequestException || error instanceof ConflictException) {
      throw error;
    }
    if (pgCode(error) === "23505") {
      throw new ConflictException(conflict);
    }
    if (pgCode(error) === "23503") {
      throw new ConflictException(restricted);
    }
    if (pgCode(error) === "23514") {
      throw new BadRequestException("菜单结构不合法");
    }
    throw error;
  }
}
