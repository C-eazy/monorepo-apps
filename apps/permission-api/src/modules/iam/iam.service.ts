import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { and, desc, eq, isNull, or, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { DatabaseService } from "../../database/database.service";
import { grants, permissions, rolePermissions, roles, subjects } from "../../database/schema";
import { builtinPermissions, builtinRoles } from "./builtin";
import type { z } from "zod";
import type { CheckSchema, CreateGrantSchema, UpdateSubjectStatusSchema, UpsertSubjectSchema } from "./iam.schemas";

type CheckInput = z.infer<typeof CheckSchema>;
type UpsertSubjectInput = z.infer<typeof UpsertSubjectSchema>;
type CreateGrantInput = z.infer<typeof CreateGrantSchema>;

function pgCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") {
    return undefined;
  }
  if ("code" in error && typeof error.code === "string") {
    return error.code;
  }
  return "cause" in error ? pgCode(error.cause) : undefined;
}

@Injectable()
export class IamService implements OnModuleInit {
  private readonly logger = new Logger(IamService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    await this.seed();
    await this.bootstrapAdmin();
  }

  async check(input: CheckInput) {
    const permission = await this.database.db.query.permissions.findFirst({
      where: eq(permissions.key, input.action),
    });
    if (!permission) {
      return { allowed: false, reason: "unknown_action" };
    }

    const subject = await this.database.db.query.subjects.findFirst({
      where: eq(subjects.sub, input.sub),
    });
    if (!subject) {
      return { allowed: false, reason: "subject_missing" };
    }
    if (subject.status === "disabled") {
      return { allowed: false, reason: "subject_disabled" };
    }

    const scope = this.scopeCondition(permission.resourceType, input);
    if (!scope) {
      return { allowed: false, reason: "denied" };
    }

    const matched = await this.database.db
      .select({ id: grants.id })
      .from(grants)
      .innerJoin(rolePermissions, eq(rolePermissions.roleId, grants.roleId))
      .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
      .where(and(eq(grants.subjectId, subject.id), eq(permissions.key, input.action), scope))
      .limit(1);

    return matched.length > 0 ? { allowed: true, reason: "allowed" } : { allowed: false, reason: "denied" };
  }

  async upsertSubject(sub: string, input: UpsertSubjectInput) {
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

  async getSubject(sub: string) {
    const subject = await this.database.db.query.subjects.findFirst({
      where: eq(subjects.sub, sub),
    });
    if (!subject) {
      throw new NotFoundException("用户不存在");
    }
    return subject;
  }

  async listSubjects() {
    return this.database.db.select().from(subjects).orderBy(desc(subjects.createdAt));
  }

  async updateSubjectStatus(sub: string, status: z.infer<typeof UpdateSubjectStatusSchema>["status"]) {
    const [updated] = await this.database.db
      .update(subjects)
      .set({ status, updatedAt: new Date() })
      .where(eq(subjects.sub, sub))
      .returning();
    if (!updated) {
      throw new NotFoundException("用户不存在");
    }
    return updated;
  }

  async listRoles() {
    const rows = await this.database.db
      .select({
        id: roles.id,
        key: roles.key,
        name: roles.name,
        description: roles.description,
        builtin: roles.builtin,
        permissionKey: permissions.key,
      })
      .from(roles)
      .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
      .leftJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
      .orderBy(roles.key);

    const grouped = new Map<
      string,
      {
        id: string;
        key: string;
        name: string;
        description: string;
        builtin: boolean;
        permissions: string[];
      }
    >();
    for (const row of rows) {
      const role = grouped.get(row.id) ?? {
        id: row.id,
        key: row.key,
        name: row.name,
        description: row.description,
        builtin: row.builtin,
        permissions: [],
      };
      if (row.permissionKey) {
        role.permissions.push(row.permissionKey);
      }
      grouped.set(row.id, role);
    }
    return [...grouped.values()];
  }

  async listPermissions() {
    return this.database.db.select().from(permissions).orderBy(permissions.key);
  }

  async listGrants(sub?: string) {
    const actors = alias(subjects, "grant_actors");
    return this.database.db
      .select({
        id: grants.id,
        sub: subjects.sub,
        displayName: subjects.displayName,
        roleKey: roles.key,
        roleName: roles.name,
        resourceType: grants.resourceType,
        resourceId: grants.resourceId,
        createdAt: grants.createdAt,
        createdBySub: actors.sub,
      })
      .from(grants)
      .innerJoin(subjects, eq(subjects.id, grants.subjectId))
      .innerJoin(roles, eq(roles.id, grants.roleId))
      .leftJoin(actors, eq(actors.id, grants.createdBy))
      .where(sub ? eq(subjects.sub, sub) : undefined)
      .orderBy(desc(grants.createdAt));
  }

  async createGrant(input: CreateGrantInput) {
    if (input.resourceType === "platform" && input.resourceId) {
      throw new BadRequestException("平台授权不能指定资源");
    }

    const subject = await this.database.db.query.subjects.findFirst({
      where: eq(subjects.sub, input.sub),
    });
    if (!subject) {
      throw new NotFoundException("用户不存在");
    }

    const role = await this.database.db.query.roles.findFirst({
      where: eq(roles.key, input.roleKey),
    });
    if (!role) {
      throw new BadRequestException("角色不存在");
    }

    let createdBy: string | null = null;
    if (input.createdBySub) {
      const actor = await this.database.db.query.subjects.findFirst({
        where: eq(subjects.sub, input.createdBySub),
      });
      if (!actor) {
        throw new BadRequestException("授权人不存在");
      }
      createdBy = actor.id;
    }

    try {
      const [created] = await this.database.db
        .insert(grants)
        .values({
          subjectId: subject.id,
          roleId: role.id,
          resourceType: input.resourceType,
          resourceId: input.resourceId ?? null,
          createdBy,
        })
        .returning();
      return {
        id: created.id,
        sub: subject.sub,
        roleKey: role.key,
        resourceType: created.resourceType,
        resourceId: created.resourceId,
        createdAt: created.createdAt,
        createdBySub: input.createdBySub ?? null,
      };
    } catch (error) {
      if (pgCode(error) === "23505") {
        throw new ConflictException("授权已存在");
      }
      if (pgCode(error) === "23514") {
        throw new BadRequestException("授权范围不合法");
      }
      throw error;
    }
  }

  async deleteGrant(id: string) {
    const [deleted] = await this.database.db.delete(grants).where(eq(grants.id, id)).returning({ id: grants.id });
    if (!deleted) {
      throw new NotFoundException("授权不存在");
    }
    return deleted;
  }

  private scopeCondition(permissionResource: string, input: CheckInput): SQL | undefined {
    const platform = eq(grants.resourceType, "platform");

    if (permissionResource === "iam") {
      return platform;
    }

    if (permissionResource === "agent") {
      if (input.resourceType === "page" && input.resourceId) {
        return or(
          platform,
          and(
            eq(grants.resourceType, "page"),
            or(isNull(grants.resourceId), eq(grants.resourceId, input.resourceId)),
          ),
        );
      }
      return platform;
    }

    if (input.resourceType && input.resourceType !== permissionResource && input.resourceType !== "platform") {
      return undefined;
    }

    if (input.resourceType === "platform" || !input.resourceId) {
      return or(platform, and(eq(grants.resourceType, permissionResource), isNull(grants.resourceId)));
    }

    return or(
      platform,
      and(
        eq(grants.resourceType, permissionResource),
        or(isNull(grants.resourceId), eq(grants.resourceId, input.resourceId)),
      ),
    );
  }

  private async seed() {
    await this.database.db
      .insert(permissions)
      .values([...builtinPermissions])
      .onConflictDoNothing({ target: permissions.key });

    await this.database.db
      .insert(roles)
      .values(
        builtinRoles.map((role) => ({
          key: role.key,
          name: role.name,
          description: role.description,
          builtin: true,
        })),
      )
      .onConflictDoNothing({ target: roles.key });

    const roleRows = await this.database.db.select().from(roles);
    const permissionRows = await this.database.db.select().from(permissions);
    const roleByKey = new Map(roleRows.map((role) => [role.key, role.id]));
    const permissionByKey = new Map(permissionRows.map((permission) => [permission.key, permission.id]));

    const links = builtinRoles.flatMap((role) =>
      role.permissions.map((permissionKey) => ({
        roleId: roleByKey.get(role.key),
        permissionId: permissionByKey.get(permissionKey),
      })),
    );
    const missing = links.find((link) => !link.roleId || !link.permissionId);
    if (missing) {
      throw new Error("内置角色或权限没有写入");
    }

    await this.database.db
      .insert(rolePermissions)
      .values(links.map((link) => ({ roleId: link.roleId!, permissionId: link.permissionId! })))
      .onConflictDoNothing();

    this.logger.log("权限种子已就绪");
  }

  private async bootstrapAdmin() {
    const sub = this.config.get<string>("IAM_BOOTSTRAP_SUB")?.trim();
    if (!sub) {
      return;
    }
    const subject = await this.upsertSubject(sub, {
      displayName: this.config.get<string>("IAM_BOOTSTRAP_NAME")?.trim() || sub,
    });
    const admin = await this.database.db.query.roles.findFirst({
      where: eq(roles.key, "admin"),
    });
    if (!admin) {
      return;
    }
    const existing = await this.database.db.query.grants.findFirst({
      where: and(eq(grants.subjectId, subject.id), eq(grants.roleId, admin.id), eq(grants.resourceType, "platform"), isNull(grants.resourceId)),
    });
    if (existing) {
      return;
    }
    await this.database.db.insert(grants).values({
      subjectId: subject.id,
      roleId: admin.id,
      resourceType: "platform",
    });
    this.logger.log(`已把 ${sub} 授为平台管理员`);
  }
}
