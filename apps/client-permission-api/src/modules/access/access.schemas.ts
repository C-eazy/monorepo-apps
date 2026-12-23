import { z } from "zod";

const subSchema = z.string().trim().min(1).max(64);
const idSchema = z.string().uuid();

export const UpsertSubjectSchema = z.object({
  displayName: z.string().trim().max(255).optional(),
  email: z.string().trim().max(255).nullable().optional(),
});

export const PermissionSchema = z.object({
  code: z.string().trim().min(1).max(128),
  name: z.string().trim().min(1).max(255),
  url: z.string().trim().max(512).nullable().optional(),
  service: z.string().trim().max(64).optional(),
  description: z.string().trim().max(2000).optional(),
  createdBySub: subSchema.optional(),
});

export const MenuSchema = z.object({
  parentId: idSchema.nullable().optional(),
  type: z.enum(["directory", "page", "button"]),
  name: z.string().trim().min(1).max(255),
  icon: z.string().trim().max(64).optional(),
  sort: z.number().int().optional(),
  visible: z.boolean().optional(),
  route: z.string().trim().max(255).nullable().optional(),
  pageId: idSchema.nullable().optional(),
  permissionId: idSchema.nullable().optional(),
  createdBySub: subSchema.optional(),
});

export const PackageSchema = z.object({
  code: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(255),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(["active", "disabled"]).optional(),
  createdBySub: subSchema.optional(),
});

export const MenuIdsSchema = z.object({
  menuIds: z.array(idSchema),
});

export const BindPackageSchema = z.object({
  packageId: idSchema,
});

export const RoleSchema = z.object({
  tenantId: idSchema,
  code: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(255),
  builtin: z.boolean().optional(),
  sort: z.number().int().optional(),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(["active", "disabled"]).optional(),
  createdBySub: subSchema.optional(),
});

export const RoleUpdateSchema = z.object({
  code: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(255),
  builtin: z.boolean().optional(),
  sort: z.number().int().optional(),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(["active", "disabled"]).optional(),
  updatedBySub: subSchema.optional(),
});

export const UserRoleSchema = z.object({
  tenantId: idSchema,
  sub: subSchema,
  roleId: idSchema,
  createdBySub: subSchema.optional(),
});

export const CheckSchema = z
  .object({
    sub: subSchema,
    tenantId: idSchema,
    code: z.string().trim().min(1).max(128).optional(),
    url: z.string().trim().min(1).max(512).optional(),
  })
  .refine((value) => value.code || value.url, { message: "需要权限点编码或 url" });

export const AccessQuerySchema = z.object({
  sub: subSchema,
  tenantId: idSchema,
});

export const SubParamSchema = subSchema;
export const IdParamSchema = idSchema;
export const TenantIdSchema = idSchema;
