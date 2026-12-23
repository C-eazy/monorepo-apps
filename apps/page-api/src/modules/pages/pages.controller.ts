import { SpecSchema, type Spec } from "@ai-admin/page-schema";
import type { Session } from "@ai-admin/auth-kit";
import { Body, Controller, Delete, Get, Param, ParseIntPipe, ParseUUIDPipe, Post, Put } from "@nestjs/common";
import { z } from "zod";
import { AuthService } from "../../auth/auth.service";
import { CurrentUser } from "../../auth/public.decorator";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { PagesService, type SlotValues } from "./pages.service";

const PageKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, "页面标识只能包含字母、数字、下划线和中划线");

const TemplateCategorySchema = z.enum(["list", "form", "detail"]);

const TemplateCreateSchema = z.object({
  key: PageKeySchema.optional(),
  name: z.string().trim().min(1).max(255),
  description: z.string().trim().max(2000).default(""),
  category: TemplateCategorySchema,
  schema: SpecSchema.optional(),
});

const TemplateMetaSchema = z.object({
  name: z.string().trim().min(1).max(255),
  description: z.string().trim().max(2000),
  category: TemplateCategorySchema,
});

const specPipe = new ZodValidationPipe(SpecSchema);
const keyPipe = new ZodValidationPipe(PageKeySchema);
const templateCreatePipe = new ZodValidationPipe(TemplateCreateSchema);
const templateMetaPipe = new ZodValidationPipe(TemplateMetaSchema);

const slotValuesPipe = new ZodValidationPipe(z.record(z.string(), z.record(z.string(), z.unknown())));

const TemplateSlotsSchema = z
  .array(
    z.object({
      key: z.string().trim().min(1).max(64),
      nodeId: z.string().trim().min(1),
      label: z.string().trim().min(1).max(64),
    }),
  )
  .max(20)
  .refine((slots) => new Set(slots.map((slot) => slot.key)).size === slots.length, "插槽标识不能重复");
const templateSlotsPipe = new ZodValidationPipe(TemplateSlotsSchema);

function readTemplateUpdate(body: unknown) {
  if (body && typeof body === "object" && "schema" in body && !("root" in body)) {
    const record = body as { schema?: unknown; slots?: unknown };
    const spec = specPipe.transform(record.schema) as Spec;
    const slots =
      record.slots === undefined ? undefined : (templateSlotsPipe.transform(record.slots) as z.infer<typeof TemplateSlotsSchema>);
    return { spec, slots: slots?.filter((slot) => spec.elements[slot.nodeId]) };
  }
  return { spec: specPipe.transform(body) as Spec, slots: undefined };
}

function readCreateInput(body: unknown) {
  if (body && typeof body === "object" && "schema" in body && !("root" in body)) {
    const record = body as { key?: unknown; schema?: unknown; templateId?: unknown; slots?: unknown };
    const templateId =
      record.templateId === undefined || record.templateId === ""
        ? undefined
        : (new ZodValidationPipe(z.string().uuid()).transform(record.templateId) as string);
    return {
      spec: specPipe.transform(record.schema) as Spec,
      key: record.key === undefined ? undefined : (keyPipe.transform(record.key) as string),
      templateId,
      slots: record.slots === undefined ? undefined : (slotValuesPipe.transform(record.slots) as SlotValues),
    };
  }
  return { spec: specPipe.transform(body) as Spec, key: undefined, templateId: undefined, slots: undefined };
}

@Controller("pages")
export class PagesController {
  constructor(
    private readonly pages: PagesService,
    private readonly auth: AuthService,
  ) {}

  @Get()
  async list(@CurrentUser() user: Session) {
    const rows = await this.pages.list();
    const allowed = await this.auth.readableIds(
      user.sub,
      "page.read",
      "page",
      rows.map((row) => row.id),
    );
    return rows.filter((row) => allowed.has(row.id));
  }

  @Post()
  async create(@CurrentUser() user: Session, @Body() body: unknown) {
    await this.auth.assert(user.sub, "page.write", "没有新建页面的权限");
    const input = readCreateInput(body);
    if (input.templateId) {
      await this.auth.assert(user.sub, "template.read", "没有使用这个模板的权限", {
        resourceType: "template",
        resourceId: input.templateId,
      });
    }
    return this.pages.create(input.spec, input.key, input.templateId, input.slots);
  }

  @Get("templates")
  async listTemplates(@CurrentUser() user: Session) {
    const rows = await this.pages.listTemplates();
    const allowed = await this.auth.readableIds(
      user.sub,
      "template.read",
      "template",
      rows.map((row) => row.id),
    );
    return rows.filter((row) => allowed.has(row.id));
  }

  @Post("templates")
  async createTemplate(@CurrentUser() user: Session, @Body(templateCreatePipe) body: z.infer<typeof TemplateCreateSchema>) {
    await this.auth.assert(user.sub, "template.write", "没有新建模板的权限");
    return this.pages.createTemplate(body);
  }

  @Get("templates/:id/published")
  async getPublishedTemplate(@CurrentUser() user: Session, @Param("id", ParseUUIDPipe) id: string) {
    await this.auth.assert(user.sub, "template.read", "没有查看这个模板的权限", { resourceType: "template", resourceId: id });
    return this.pages.getPublishedTemplate(id);
  }

  @Get("templates/:id")
  async getTemplate(@CurrentUser() user: Session, @Param("id", ParseUUIDPipe) id: string) {
    await this.auth.assert(user.sub, "template.read", "没有查看这个模板的权限", { resourceType: "template", resourceId: id });
    return this.pages.getTemplate(id);
  }

  @Put("templates/:id/meta")
  async updateTemplateMeta(
    @CurrentUser() user: Session,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(templateMetaPipe) body: z.infer<typeof TemplateMetaSchema>,
  ) {
    await this.auth.assert(user.sub, "template.write", "没有编辑这个模板的权限", { resourceType: "template", resourceId: id });
    return this.pages.updateTemplateMeta(id, body);
  }

  @Put("templates/:id")
  async updateTemplate(@CurrentUser() user: Session, @Param("id", ParseUUIDPipe) id: string, @Body() body: unknown) {
    await this.auth.assert(user.sub, "template.write", "没有编辑这个模板的权限", { resourceType: "template", resourceId: id });
    const input = readTemplateUpdate(body);
    return this.pages.updateTemplate(id, input.spec, input.slots);
  }

  @Delete("templates/:id")
  async removeTemplate(@CurrentUser() user: Session, @Param("id", ParseUUIDPipe) id: string) {
    await this.auth.assert(user.sub, "template.write", "没有删除这个模板的权限", { resourceType: "template", resourceId: id });
    return this.pages.removeTemplate(id);
  }

  @Post("templates/:id/publish")
  async publishTemplate(@CurrentUser() user: Session, @Param("id", ParseUUIDPipe) id: string) {
    await this.auth.assert(user.sub, "template.write", "没有发布这个模板的权限", { resourceType: "template", resourceId: id });
    return this.pages.publishTemplate(id);
  }

  @Get("templates/:id/versions")
  async templateVersions(@CurrentUser() user: Session, @Param("id", ParseUUIDPipe) id: string) {
    await this.auth.assert(user.sub, "template.read", "没有查看这个模板的权限", { resourceType: "template", resourceId: id });
    return this.pages.templateVersions(id);
  }

  @Post("templates/:id/versions/:version/restore")
  async restoreTemplate(
    @CurrentUser() user: Session,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("version", ParseIntPipe) version: number,
  ) {
    await this.auth.assert(user.sub, "template.write", "没有恢复这个模板的权限", { resourceType: "template", resourceId: id });
    return this.pages.restoreTemplate(id, version);
  }

  @Get("by-key/:key")
  async getByKey(@CurrentUser() user: Session, @Param("key", keyPipe) key: string) {
    const page = await this.pages.getByKey(key);
    await this.auth.assert(user.sub, "page.read", "没有查看这个页面的权限", { resourceType: "page", resourceId: page.id });
    return page;
  }

  @Get(":id/versions")
  async versions(@CurrentUser() user: Session, @Param("id", ParseUUIDPipe) id: string) {
    await this.auth.assert(user.sub, "page.read", "没有查看这个页面的权限", { resourceType: "page", resourceId: id });
    return this.pages.versions(id);
  }

  @Post(":id/versions/:version/restore")
  async restore(
    @CurrentUser() user: Session,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("version", ParseIntPipe) version: number,
  ) {
    await this.auth.assert(user.sub, "page.write", "没有恢复这个页面的权限", { resourceType: "page", resourceId: id });
    return this.pages.restore(id, version);
  }

  @Post(":id/publish")
  async publish(@CurrentUser() user: Session, @Param("id", ParseUUIDPipe) id: string) {
    await this.auth.assert(user.sub, "page.publish", "没有发布这个页面的权限", { resourceType: "page", resourceId: id });
    return this.pages.publish(id);
  }

  @Get(":id/published")
  async getPublished(@CurrentUser() user: Session, @Param("id", ParseUUIDPipe) id: string) {
    await this.auth.assert(user.sub, "page.read", "没有查看这个页面的权限", { resourceType: "page", resourceId: id });
    return this.pages.getPublished(id);
  }

  @Get(":id")
  async get(@CurrentUser() user: Session, @Param("id", ParseUUIDPipe) id: string) {
    await this.auth.assert(user.sub, "page.read", "没有查看这个页面的权限", { resourceType: "page", resourceId: id });
    return this.pages.get(id);
  }

  @Put(":id")
  async update(
    @CurrentUser() user: Session,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(SpecSchema)) spec: Spec,
  ) {
    await this.auth.assert(user.sub, "page.write", "没有编辑这个页面的权限", { resourceType: "page", resourceId: id });
    return this.pages.update(id, spec);
  }

  @Delete(":id")
  async remove(@CurrentUser() user: Session, @Param("id", ParseUUIDPipe) id: string) {
    await this.auth.assert(user.sub, "page.delete", "没有删除这个页面的权限", { resourceType: "page", resourceId: id });
    return this.pages.remove(id);
  }
}
