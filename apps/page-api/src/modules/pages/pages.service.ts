import { randomUUID } from "node:crypto";
import { BadRequestException, ConflictException, Injectable, NotFoundException, type OnModuleInit } from "@nestjs/common";
import { SpecSchema, type Spec } from "@ai-admin/page-schema";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { DatabaseService } from "../../database/database.service";
import { pageTemplateVersions, pageTemplates, pageVersions, pages, type TemplateSlot } from "../../database/schema";
import { blankSpec } from "./blank-spec";
import { builtinTemplates } from "./builtin-templates";
import { cloneSpec, titleHeadingId } from "./clone-spec";

function createKey(prefix: string) {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  if ("code" in error && error.code === "23505") {
    return true;
  }
  return "cause" in error && isUniqueViolation(error.cause);
}

function specName(page: Spec) {
  const headingId = titleHeadingId(page);
  const heading = headingId ? page.elements[headingId] : undefined;
  return heading?.type === "Heading" && heading.props.title ? heading.props.title : page.root;
}

export type SlotValues = Record<string, Record<string, unknown>>;

const slotProps: Partial<Record<string, string[]>> = {
  SearchBar: ["fields"],
  Form: ["title", "fields"],
  Table: ["title", "columns", "source"],
};

function applySlots(schema: Spec, slots: TemplateSlot[], values: SlotValues | undefined): Spec {
  if (!values) {
    return schema;
  }
  const elements = { ...schema.elements };
  for (const slot of slots) {
    const patch = values[slot.key];
    const target = elements[slot.nodeId];
    const allowed = target ? slotProps[target.type] : undefined;
    if (!patch || !target || !allowed) {
      continue;
    }
    const picked = Object.fromEntries(Object.entries(patch).filter(([key]) => allowed.includes(key)));
    elements[slot.nodeId] = { ...target, props: { ...target.props, ...picked } } as typeof target;
  }
  const parsed = SpecSchema.safeParse({ ...schema, elements });
  if (!parsed.success) {
    throw new BadRequestException(`模板填写不合法：${parsed.error.issues[0]?.message ?? "请检查填写内容"}`);
  }
  return parsed.data;
}

const templateListColumns = {
  id: pageTemplates.id,
  key: pageTemplates.key,
  name: pageTemplates.name,
  description: pageTemplates.description,
  category: pageTemplates.category,
  builtin: pageTemplates.builtin,
  status: pageTemplates.status,
  version: pageTemplates.version,
  publishedVersion: pageTemplates.publishedVersion,
  createdAt: pageTemplates.createdAt,
  updatedAt: pageTemplates.updatedAt,
};

@Injectable()
export class PagesService implements OnModuleInit {
  constructor(private readonly database: DatabaseService) {}

  async onModuleInit() {
    await this.seedTemplates();
  }

  async create(page: Spec, requestedKey?: string, templateId?: string, slotValues?: SlotValues) {
    let schema = page;
    let usedTemplateId: string | null = null;
    let templateVersion: number | null = null;
    if (templateId) {
      const template = await this.getPublishedTemplate(templateId);
      schema = cloneSpec(applySlots(template.schema, template.slots, slotValues), specName(page));
      usedTemplateId = template.id;
      templateVersion = template.version;
    }
    const attempts = requestedKey ? 1 : 3;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const key = requestedKey ?? createKey("page");
      try {
        return await this.database.db.transaction(async (tx) => {
          const [savedPage] = await tx
            .insert(pages)
            .values({
              key,
              name: specName(schema),
              schema,
              version: 1,
              templateId: usedTemplateId,
              templateVersion,
            })
            .returning();
          await tx.insert(pageVersions).values({
            pageId: savedPage.id,
            version: 1,
            schema,
          });
          return savedPage;
        });
      } catch (error) {
        if (!isUniqueViolation(error) || attempt === attempts - 1) {
          if (isUniqueViolation(error)) {
            throw new ConflictException("页面标识已存在");
          }
          throw error;
        }
      }
    }
    throw new ConflictException("页面标识已存在");
  }

  list() {
    return this.database.db
      .select({
        id: pages.id,
        key: pages.key,
        name: pages.name,
        status: pages.status,
        version: pages.version,
        publishedVersion: pages.publishedVersion,
        templateId: pages.templateId,
        templateVersion: pages.templateVersion,
        templateName: pageTemplates.name,
        templateCategory: pageTemplates.category,
        createdAt: pages.createdAt,
        updatedAt: pages.updatedAt,
      })
      .from(pages)
      .leftJoin(pageTemplates, eq(pages.templateId, pageTemplates.id))
      .orderBy(desc(pages.createdAt));
  }

  listPublished() {
    return this.database.db
      .select({
        id: pages.id,
        key: pages.key,
        name: pages.name,
        publishedVersion: pages.publishedVersion,
        updatedAt: pages.updatedAt,
      })
      .from(pages)
      .where(isNotNull(pages.publishedVersion))
      .orderBy(desc(pages.updatedAt));
  }

  async get(id: string) {
    const [page] = await this.database.db.select().from(pages).where(eq(pages.id, id)).limit(1);
    if (!page) {
      throw new NotFoundException("页面不存在");
    }
    return page;
  }

  async getByKey(key: string) {
    const [page] = await this.database.db.select().from(pages).where(eq(pages.key, key)).limit(1);
    if (!page) {
      throw new NotFoundException("页面不存在");
    }
    return page;
  }

  async remove(pageId: string) {
    const [deleted] = await this.database.db.delete(pages).where(eq(pages.id, pageId)).returning({ id: pages.id });
    if (!deleted) {
      throw new NotFoundException("页面不存在");
    }
    return deleted;
  }

  async publish(pageId: string) {
    const current = await this.get(pageId);
    const [updated] = await this.database.db
      .update(pages)
      .set({
        status: "published",
        publishedVersion: current.version,
        updatedAt: new Date(),
      })
      .where(eq(pages.id, pageId))
      .returning();
    return updated;
  }

  async getPublished(id: string) {
    const page = await this.get(id);
    if (page.publishedVersion == null) {
      throw new NotFoundException("页面尚未发布");
    }
    const [snapshot] = await this.database.db
      .select()
      .from(pageVersions)
      .where(and(eq(pageVersions.pageId, id), eq(pageVersions.version, page.publishedVersion)))
      .limit(1);
    if (!snapshot) {
      throw new NotFoundException("已发布版本不存在");
    }
    return {
      id: page.id,
      key: page.key,
      name: page.name,
      status: page.status,
      version: snapshot.version,
      publishedVersion: page.publishedVersion,
      schema: snapshot.schema,
      createdAt: page.createdAt,
      updatedAt: page.updatedAt,
    };
  }

  async update(pageId: string, page: Spec) {
    return this.database.db.transaction(async (tx) => {
      const [current] = await tx.select().from(pages).where(eq(pages.id, pageId)).for("update");
      if (!current) {
        throw new NotFoundException("页面不存在");
      }
      await tx
        .insert(pageVersions)
        .values({
          pageId: current.id,
          version: current.version,
          schema: current.schema,
        })
        .onConflictDoNothing();
      const nextVersion = current.version + 1;
      const [updated] = await tx
        .update(pages)
        .set({
          name: specName(page),
          schema: page,
          version: nextVersion,
          updatedAt: new Date(),
        })
        .where(eq(pages.id, pageId))
        .returning();
      await tx.insert(pageVersions).values({
        pageId: current.id,
        version: nextVersion,
        schema: page,
      });
      return updated;
    });
  }

  async versions(pageId: string) {
    await this.get(pageId);
    return this.database.db
      .select({
        id: pageVersions.id,
        pageId: pageVersions.pageId,
        version: pageVersions.version,
        schema: pageVersions.schema,
        createdAt: pageVersions.createdAt,
      })
      .from(pageVersions)
      .where(eq(pageVersions.pageId, pageId))
      .orderBy(desc(pageVersions.version));
  }

  async restore(pageId: string, targetVersion: number) {
    const [target] = await this.database.db
      .select()
      .from(pageVersions)
      .where(and(eq(pageVersions.pageId, pageId), eq(pageVersions.version, targetVersion)))
      .limit(1);
    if (!target) {
      throw new NotFoundException(`历史版本 V${targetVersion} 不存在`);
    }
    return this.update(pageId, target.schema);
  }

  async seedTemplates() {
    for (const item of builtinTemplates) {
      const [existing] = await this.database.db
        .select({ id: pageTemplates.id, builtin: pageTemplates.builtin, version: pageTemplates.version })
        .from(pageTemplates)
        .where(eq(pageTemplates.key, item.key))
        .limit(1);
      if (existing) {
        if (existing.builtin && existing.version === 1) {
          await this.database.db.transaction(async (tx) => {
            await tx
              .update(pageTemplates)
              .set({ description: item.description, schema: item.schema, slots: item.slots })
              .where(eq(pageTemplates.id, existing.id));
            await tx
              .update(pageTemplateVersions)
              .set({ schema: item.schema, slots: item.slots })
              .where(and(eq(pageTemplateVersions.templateId, existing.id), eq(pageTemplateVersions.version, 1)));
          });
        }
        continue;
      }
      await this.database.db.transaction(async (tx) => {
        const [saved] = await tx
          .insert(pageTemplates)
          .values({
            key: item.key,
            name: item.name,
            description: item.description,
            category: item.category,
            schema: item.schema,
            slots: item.slots,
            builtin: true,
            status: "published",
            version: 1,
            publishedVersion: 1,
          })
          .returning();
        await tx.insert(pageTemplateVersions).values({
          templateId: saved.id,
          version: 1,
          schema: item.schema,
          slots: item.slots,
        });
      });
    }
  }

  listTemplates() {
    return this.database.db.select(templateListColumns).from(pageTemplates).orderBy(desc(pageTemplates.updatedAt));
  }

  async getTemplate(id: string) {
    const [template] = await this.database.db.select().from(pageTemplates).where(eq(pageTemplates.id, id)).limit(1);
    if (!template) {
      throw new NotFoundException("模板不存在");
    }
    return template;
  }

  async getPublishedTemplate(id: string) {
    const template = await this.getTemplate(id);
    if (template.publishedVersion == null) {
      throw new ConflictException("只能套用已发布的模板");
    }
    if (template.publishedVersion === template.version) {
      return template;
    }
    const [snapshot] = await this.database.db
      .select()
      .from(pageTemplateVersions)
      .where(and(eq(pageTemplateVersions.templateId, id), eq(pageTemplateVersions.version, template.publishedVersion)))
      .limit(1);
    if (!snapshot) {
      throw new NotFoundException("已发布版本不存在");
    }
    return { ...template, schema: snapshot.schema, slots: snapshot.slots, version: snapshot.version };
  }

  async createTemplate(input: {
    name: string;
    key?: string;
    description: string;
    category: string;
    schema?: Spec;
    slots?: TemplateSlot[];
  }) {
    const schema = input.schema ?? blankSpec(input.name);
    const slots = input.slots ?? [];
    const attempts = input.key ? 1 : 3;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const key = input.key ?? createKey("tpl");
      try {
        return await this.database.db.transaction(async (tx) => {
          const [saved] = await tx
            .insert(pageTemplates)
            .values({
              key,
              name: input.name,
              description: input.description,
              category: input.category,
              schema,
              slots,
              builtin: false,
              version: 1,
            })
            .returning();
          await tx.insert(pageTemplateVersions).values({
            templateId: saved.id,
            version: 1,
            schema,
            slots,
          });
          return saved;
        });
      } catch (error) {
        if (!isUniqueViolation(error) || attempt === attempts - 1) {
          if (isUniqueViolation(error)) {
            throw new ConflictException("模板标识已存在");
          }
          throw error;
        }
      }
    }
    throw new ConflictException("模板标识已存在");
  }

  async updateTemplate(id: string, schema: Spec, slots?: TemplateSlot[]) {
    return this.database.db.transaction(async (tx) => {
      const [current] = await tx.select().from(pageTemplates).where(eq(pageTemplates.id, id)).for("update");
      if (!current) {
        throw new NotFoundException("模板不存在");
      }
      await tx
        .insert(pageTemplateVersions)
        .values({
          templateId: current.id,
          version: current.version,
          schema: current.schema,
          slots: current.slots,
        })
        .onConflictDoNothing();
      const nextVersion = current.version + 1;
      const nextSlots = slots ?? current.slots;
      const [updated] = await tx
        .update(pageTemplates)
        .set({
          schema,
          slots: nextSlots,
          version: nextVersion,
          updatedAt: new Date(),
        })
        .where(eq(pageTemplates.id, id))
        .returning();
      await tx.insert(pageTemplateVersions).values({
        templateId: current.id,
        version: nextVersion,
        schema,
        slots: nextSlots,
      });
      return updated;
    });
  }

  async updateTemplateMeta(
    id: string,
    input: { name: string; description: string; category: string },
  ) {
    const [updated] = await this.database.db
      .update(pageTemplates)
      .set({
        name: input.name,
        description: input.description,
        category: input.category,
        updatedAt: new Date(),
      })
      .where(eq(pageTemplates.id, id))
      .returning();
    if (!updated) {
      throw new NotFoundException("模板不存在");
    }
    return updated;
  }

  async removeTemplate(id: string) {
    const [deleted] = await this.database.db.delete(pageTemplates).where(eq(pageTemplates.id, id)).returning();
    if (!deleted) {
      throw new NotFoundException("模板不存在");
    }
    return { id: deleted.id };
  }

  async publishTemplate(id: string) {
    const current = await this.getTemplate(id);
    const [updated] = await this.database.db
      .update(pageTemplates)
      .set({
        status: "published",
        publishedVersion: current.version,
        updatedAt: new Date(),
      })
      .where(eq(pageTemplates.id, id))
      .returning();
    return updated;
  }

  async templateVersions(id: string) {
    await this.getTemplate(id);
    return this.database.db
      .select({
        id: pageTemplateVersions.id,
        templateId: pageTemplateVersions.templateId,
        version: pageTemplateVersions.version,
        schema: pageTemplateVersions.schema,
        slots: pageTemplateVersions.slots,
        createdAt: pageTemplateVersions.createdAt,
      })
      .from(pageTemplateVersions)
      .where(eq(pageTemplateVersions.templateId, id))
      .orderBy(desc(pageTemplateVersions.version));
  }

  async restoreTemplate(id: string, targetVersion: number) {
    const [target] = await this.database.db
      .select()
      .from(pageTemplateVersions)
      .where(and(eq(pageTemplateVersions.templateId, id), eq(pageTemplateVersions.version, targetVersion)))
      .limit(1);
    if (!target) {
      throw new NotFoundException(`历史版本 V${targetVersion} 不存在`);
    }
    return this.updateTemplate(id, target.schema, target.slots);
  }
}
