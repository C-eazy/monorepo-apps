import { z } from "zod";

const subSchema = z.string().trim().min(1).max(64);

export const CheckSchema = z.object({
  sub: subSchema,
  action: z.string().trim().min(1).max(64),
  resourceType: z.enum(["platform", "page", "template"]).optional(),
  resourceId: z.string().uuid().nullable().optional(),
});

export const CheckBatchSchema = z.object({
  sub: subSchema,
  items: z
    .array(
      z.object({
        action: z.string().trim().min(1).max(64),
        resourceType: z.enum(["platform", "page", "template"]).optional(),
        resourceId: z.string().uuid().nullable().optional(),
      }),
    )
    .max(500),
});

export const UpsertSubjectSchema = z.object({
  displayName: z.string().trim().max(255).optional(),
  email: z.string().trim().max(255).nullable().optional(),
});

export const UpdateSubjectStatusSchema = z.object({
  status: z.enum(["active", "disabled"]),
});

export const CreateGrantSchema = z.object({
  sub: subSchema,
  roleKey: z.string().trim().min(1).max(64),
  resourceType: z.enum(["platform", "page", "template"]),
  resourceId: z.string().uuid().nullable().optional(),
  createdBySub: subSchema.optional(),
});

export const SubParamSchema = subSchema;
export const GrantIdSchema = z.string().uuid();
