import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { and, eq } from "drizzle-orm";
import { DatabaseService } from "../../database/database.service";
import { menus, packageMenus, permissions, roleMenus, roles, subjects, tenantPackages, userRoles } from "../../database/schema";

/** 管理端自己的权限点。检查时要求它们挂在菜单上，并且在租户套餐和角色里。 */
const managementPermissions = [
  { id: "b1000000-0000-4000-8000-000000000001", code: "access.menu.read", name: "查看菜单" },
  { id: "b1000000-0000-4000-8000-000000000002", code: "access.menu.write", name: "维护菜单" },
  { id: "b1000000-0000-4000-8000-000000000003", code: "access.permission.read", name: "查看权限点" },
  { id: "b1000000-0000-4000-8000-000000000004", code: "access.permission.write", name: "维护权限点" },
  { id: "b1000000-0000-4000-8000-000000000005", code: "access.package.read", name: "查看套餐" },
  { id: "b1000000-0000-4000-8000-000000000006", code: "access.package.write", name: "维护套餐" },
  { id: "b1000000-0000-4000-8000-000000000007", code: "access.role.read", name: "查看角色" },
  { id: "b1000000-0000-4000-8000-000000000008", code: "access.role.write", name: "维护角色" },
  { id: "b1000000-0000-4000-8000-000000000009", code: "access.user.read", name: "查看用户授权" },
  { id: "b1000000-0000-4000-8000-00000000000a", code: "access.user.write", name: "维护用户授权" },
] as const;

const directoryId = "b2000000-0000-4000-8000-000000000001";

const managementPages = [
  { id: "b2000000-0000-4000-8000-000000000011", buttonId: "b2000000-0000-4000-8000-000000000021", name: "菜单管理", route: "/menus", read: "access.menu.read", write: "access.menu.write", sort: 1 },
  { id: "b2000000-0000-4000-8000-000000000012", buttonId: "b2000000-0000-4000-8000-000000000022", name: "权限点配置", route: "/permissions", read: "access.permission.read", write: "access.permission.write", sort: 2 },
  { id: "b2000000-0000-4000-8000-000000000013", buttonId: "b2000000-0000-4000-8000-000000000023", name: "租户套餐", route: "/packages", read: "access.package.read", write: "access.package.write", sort: 3 },
  { id: "b2000000-0000-4000-8000-000000000014", buttonId: "b2000000-0000-4000-8000-000000000024", name: "角色管理", route: "/roles", read: "access.role.read", write: "access.role.write", sort: 4 },
  { id: "b2000000-0000-4000-8000-000000000015", buttonId: "b2000000-0000-4000-8000-000000000025", name: "用户授权", route: "/users", read: "access.user.read", write: "access.user.write", sort: 5 },
] as const;

const managementMenuIds = [
  directoryId,
  ...managementPages.flatMap((page) => [page.id, page.buttonId]),
];

/**
 * 启动时准备管理端权限，并把配置的引导管理员放进默认租户。
 * 没有这一步，按权限拦截之后，谁都进不了权限管理页。
 */
@Injectable()
export class AccessBootstrap implements OnModuleInit {
  private readonly logger = new Logger(AccessBootstrap.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    const sub = this.config.get<string>("ACCESS_BOOTSTRAP_SUB")?.trim();
    const tenantId = this.config.get<string>("ACCESS_BOOTSTRAP_TENANT_ID")?.trim();
    if (!sub || !tenantId) {
      return;
    }
    await this.ensureCatalog();
    const binding = await this.database.db.query.tenantPackages.findFirst({
      where: eq(tenantPackages.tenantId, tenantId),
    });
    if (!binding) {
      this.logger.warn(`租户 ${tenantId} 还没有套餐，引导管理员暂未写入`);
      return;
    }
    await this.database.db
      .insert(packageMenus)
      .values(managementMenuIds.map((menuId) => ({ packageId: binding.packageId, menuId })))
      .onConflictDoNothing();

    const role = await this.ensureRole(tenantId);
    await this.database.db
      .insert(roleMenus)
      .values(managementMenuIds.map((menuId) => ({ roleId: role.id, menuId })))
      .onConflictDoNothing();

    const name = this.config.get<string>("ACCESS_BOOTSTRAP_NAME")?.trim() || sub;
    const subject = await this.ensureSubject(sub, name);
    const existing = await this.database.db.query.userRoles.findFirst({
      where: and(eq(userRoles.tenantId, tenantId), eq(userRoles.subjectId, subject.id), eq(userRoles.roleId, role.id)),
    });
    if (!existing) {
      await this.database.db.insert(userRoles).values({ tenantId, subjectId: subject.id, roleId: role.id });
    }
    this.logger.log(`已把 ${sub} 放进租户 ${tenantId} 的权限管理员`);
  }

  private async ensureCatalog() {
    for (const permission of managementPermissions) {
      await this.database.db
        .insert(permissions)
        .values({
          id: permission.id,
          code: permission.code,
          name: permission.name,
          service: "admin",
          description: "管理端权限管理",
        })
        .onConflictDoNothing({ target: permissions.code });
    }
    const permissionRows = await this.database.db.select({ id: permissions.id, code: permissions.code }).from(permissions);
    const permissionId = new Map(permissionRows.map((row) => [row.code, row.id]));

    await this.database.db
      .insert(menus)
      .values({
        id: directoryId,
        type: "directory",
        name: "权限配置",
        sort: 90,
        visible: true,
      })
      .onConflictDoNothing({ target: menus.id });

    for (const page of managementPages) {
      const readId = permissionId.get(page.read);
      const writeId = permissionId.get(page.write);
      if (!readId || !writeId) {
        throw new Error("管理端权限点没有写入");
      }
      await this.database.db
        .insert(menus)
        .values({
          id: page.id,
          parentId: directoryId,
          type: "page",
          name: page.name,
          route: page.route,
          permissionId: readId,
          sort: page.sort,
          visible: true,
        })
        .onConflictDoNothing({ target: menus.id });
      await this.database.db
        .insert(menus)
        .values({
          id: page.buttonId,
          parentId: page.id,
          type: "button",
          name: "维护",
          permissionId: writeId,
          sort: 1,
          visible: true,
        })
        .onConflictDoNothing({ target: menus.id });
    }
  }

  private async ensureRole(tenantId: string) {
    const existing = await this.database.db.query.roles.findFirst({
      where: and(eq(roles.tenantId, tenantId), eq(roles.code, "access_admin")),
    });
    if (existing) {
      return existing;
    }
    const [created] = await this.database.db
      .insert(roles)
      .values({
        tenantId,
        code: "access_admin",
        name: "权限管理员",
        builtin: true,
        sort: 0,
        description: "可以维护本租户的菜单、权限、套餐、角色和用户授权",
        status: "active",
      })
      .returning();
    return created;
  }

  private async ensureSubject(sub: string, displayName: string) {
    const existing = await this.database.db.query.subjects.findFirst({ where: eq(subjects.sub, sub) });
    if (existing) {
      return existing;
    }
    const [created] = await this.database.db.insert(subjects).values({ sub, displayName }).returning();
    return created;
  }
}
