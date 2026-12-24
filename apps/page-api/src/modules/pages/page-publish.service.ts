import { BadRequestException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AccessClient, type AccessMenu, type AccessTenant } from "./access-client";
import { PagesService } from "./pages.service";

export type PublishPageInput = {
  parentId: string | null;
  menuName: string;
  tenantIds: string[];
};

type DirectoryOption = {
  id: string;
  parentId: string | null;
  name: string;
  sort: number;
};

type TenantOption = AccessTenant & {
  name: string;
  defaultTenant: boolean;
};

function uniqueIds(ids: string[]) {
  return [...new Set(ids)];
}

function pageRoute(key: string) {
  return `/${key}`;
}

function tenantName(tenantId: string, defaultTenantId: string) {
  if (tenantId === defaultTenantId) {
    return "默认租户";
  }
  return `租户 ${tenantId.slice(0, 8)}`;
}

@Injectable()
export class PagePublishService {
  private readonly defaultTenantId: string;

  constructor(
    private readonly pages: PagesService,
    private readonly access: AccessClient,
    config: ConfigService,
  ) {
    this.defaultTenantId =
      config.get<string>("DEFAULT_TENANT_ID")?.trim() || "00000000-0000-4000-8000-000000000001";
  }

  async options(pageId: string) {
    const page = await this.pages.get(pageId);
    const [menus, tenants] = await Promise.all([this.access.listMenus(), this.access.listTenants()]);
    const bound = menus.find((menu) => menu.type === "page" && menu.pageId === page.id) ?? null;
    const tenantOptions = tenants.map((tenant) => this.toTenantOption(tenant));
    const grantedTenantIds = bound ? await this.tenantsHoldingMenu(tenants, bound.id) : [];
    return {
      page: {
        id: page.id,
        key: page.key,
        name: page.name,
        version: page.version,
        publishedVersion: page.publishedVersion,
      },
      directories: menus
        .filter((menu) => menu.type === "directory")
        .map((menu) => ({ id: menu.id, parentId: menu.parentId, name: menu.name, sort: menu.sort }) satisfies DirectoryOption),
      tenants: tenantOptions,
      binding: bound
        ? {
            menuId: bound.id,
            parentId: bound.parentId,
            menuName: bound.name,
            route: bound.route || pageRoute(page.key),
            tenantIds: grantedTenantIds,
          }
        : null,
      route: bound?.route || pageRoute(page.key),
      defaultParentId: bound?.parentId ?? null,
      defaultMenuName: bound?.name || page.name,
      defaultTenantIds:
        grantedTenantIds.length > 0
          ? grantedTenantIds
          : tenantOptions.filter((tenant) => tenant.defaultTenant).map((tenant) => tenant.tenantId),
    };
  }

  async publish(pageId: string, input: PublishPageInput) {
    const page = await this.pages.get(pageId);
    const [menus, tenants] = await Promise.all([this.access.listMenus(), this.access.listTenants()]);
    this.assertParent(menus, input.parentId);
    const selectedTenants = this.assertTenants(tenants, input.tenantIds);
    const published = await this.pages.publish(pageId);
    try {
      const menu = await this.bindMenu(page, menus, input);
      await this.syncTenants(tenants, selectedTenants, menu, input.parentId);
      return {
        ...published,
        menu: {
          id: menu.id,
          parentId: menu.parentId,
          name: menu.name,
          route: menu.route,
          pageId: menu.pageId,
        },
        tenantIds: selectedTenants.map((tenant) => tenant.tenantId),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "挂到管理端失败";
      throw new ServiceUnavailableException(`页面已发布，但挂到管理端失败：${message}`);
    }
  }

  private toTenantOption(tenant: AccessTenant): TenantOption {
    return {
      ...tenant,
      name: tenantName(tenant.tenantId, this.defaultTenantId),
      defaultTenant: tenant.tenantId === this.defaultTenantId,
    };
  }

  private assertParent(menus: AccessMenu[], parentId: string | null) {
    if (!parentId) {
      return;
    }
    const parent = menus.find((menu) => menu.id === parentId);
    if (!parent || parent.type !== "directory") {
      throw new BadRequestException("请选择一个目录作为上级菜单");
    }
  }

  private assertTenants(tenants: AccessTenant[], tenantIds: string[]) {
    const selected = uniqueIds(tenantIds);
    if (selected.length === 0) {
      throw new BadRequestException("至少选择一个租户");
    }
    const byId = new Map(tenants.map((tenant) => [tenant.tenantId, tenant]));
    return selected.map((tenantId) => {
      const tenant = byId.get(tenantId);
      if (!tenant) {
        throw new BadRequestException("所选租户尚未绑定套餐");
      }
      if (tenant.packageStatus !== "active") {
        throw new BadRequestException(`租户「${tenantName(tenant.tenantId, this.defaultTenantId)}」的套餐已停用`);
      }
      return tenant;
    });
  }

  private async bindMenu(
    page: { id: string; key: string },
    menus: AccessMenu[],
    input: PublishPageInput,
  ) {
    const current = menus.find((menu) => menu.type === "page" && menu.pageId === page.id);
    const route = current?.route || pageRoute(page.key);
    const siblings = menus.filter((menu) => menu.parentId === input.parentId && menu.id !== current?.id);
    const sort = current?.parentId === input.parentId ? current.sort : Math.max(0, ...siblings.map((menu) => menu.sort)) + 1;
    const payload = {
      parentId: input.parentId,
      type: "page" as const,
      name: input.menuName,
      icon: current?.icon ?? "",
      sort,
      visible: current?.visible ?? true,
      route,
      pageId: page.id,
      permissionId: current?.permissionId ?? null,
    };
    if (current) {
      return this.access.updateMenu(current.id, payload);
    }
    return this.access.createMenu(payload);
  }

  private async syncTenants(
    tenants: AccessTenant[],
    selected: AccessTenant[],
    menu: AccessMenu,
    parentId: string | null,
  ) {
    const selectedIds = new Set(selected.map((tenant) => tenant.tenantId));
    for (const tenant of tenants) {
      if (selectedIds.has(tenant.tenantId)) {
        await this.grantTenant(tenant, menu.id, parentId);
      } else {
        await this.revokeTenant(tenant, menu.id);
      }
    }
  }

  private async grantTenant(tenant: AccessTenant, menuId: string, parentId: string | null) {
    const current = await this.access.getPackageMenus(tenant.packageId);
    const nextPackageMenus = uniqueIds([...current.menuIds, ...(parentId ? [parentId] : []), menuId]);
    if (nextPackageMenus.length !== current.menuIds.length) {
      await this.access.setPackageMenus(tenant.packageId, nextPackageMenus);
    }
    const roles = await this.access.listRoles(tenant.tenantId);
    for (const role of roles) {
      if (role.status !== "active") {
        continue;
      }
      const shouldGrant = parentId ? role.menuIds.includes(parentId) : role.builtin || role.menuIds.length > 0;
      if (!shouldGrant || role.menuIds.includes(menuId)) {
        continue;
      }
      await this.access.setRoleMenus(role.id, uniqueIds([...role.menuIds, menuId]));
    }
  }

  private async revokeTenant(tenant: AccessTenant, menuId: string) {
    const current = await this.access.getPackageMenus(tenant.packageId);
    if (!current.menuIds.includes(menuId)) {
      return;
    }
    const roles = await this.access.listRoles(tenant.tenantId);
    for (const role of roles) {
      if (!role.menuIds.includes(menuId)) {
        continue;
      }
      await this.access.setRoleMenus(
        role.id,
        role.menuIds.filter((id) => id !== menuId),
      );
    }
    await this.access.setPackageMenus(
      tenant.packageId,
      current.menuIds.filter((id) => id !== menuId),
    );
  }

  private async tenantsHoldingMenu(tenants: AccessTenant[], menuId: string) {
    const held: string[] = [];
    for (const tenant of tenants) {
      const current = await this.access.getPackageMenus(tenant.packageId);
      if (current.menuIds.includes(menuId)) {
        held.push(tenant.tenantId);
      }
    }
    return held;
  }
}
