import { SpecSchema, type Spec } from "@ai-admin/page-schema";
import { Body, Controller, Delete, Get, Param, ParseIntPipe, ParseUUIDPipe, Post, Put } from "@nestjs/common";
import { z } from "zod";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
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
  constructor(private readonly pages: PagesService) {}

  @Get()
  list() {
    return this.pages.list();
  }

  @Post()
  create(@Body() body: unknown) {
    const input = readCreateInput(body);
    return this.pages.create(input.spec, input.key, input.templateId, input.slots);
  }

  @Get("templates")
  listTemplates() {
    return this.pages.listTemplates();
  }

  @Post("templates")
  createTemplate(@Body(templateCreatePipe) body: z.infer<typeof TemplateCreateSchema>) {
    return this.pages.createTemplate(body);
  }

  @Get("templates/:id/published")
  getPublishedTemplate(@Param("id", ParseUUIDPipe) id: string) {
    return this.pages.getPublishedTemplate(id);
  }

  @Get("templates/:id")
  getTemplate(@Param("id", ParseUUIDPipe) id: string) {
    return this.pages.getTemplate(id);
  }

  @Put("templates/:id/meta")
  updateTemplateMeta(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(templateMetaPipe) body: z.infer<typeof TemplateMetaSchema>,
  ) {
    return this.pages.updateTemplateMeta(id, body);
  }

  @Put("templates/:id")
  updateTemplate(@Param("id", ParseUUIDPipe) id: string, @Body() body: unknown) {
    const input = readTemplateUpdate(body);
    return this.pages.updateTemplate(id, input.spec, input.slots);
  }

  @Delete("templates/:id")
  removeTemplate(@Param("id", ParseUUIDPipe) id: string) {
    return this.pages.removeTemplate(id);
  }

  @Post("templates/:id/publish")
  publishTemplate(@Param("id", ParseUUIDPipe) id: string) {
    return this.pages.publishTemplate(id);
  }

  @Get("templates/:id/versions")
  templateVersions(@Param("id", ParseUUIDPipe) id: string) {
    return this.pages.templateVersions(id);
  }

  @Post("templates/:id/versions/:version/restore")
  restoreTemplate(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("version", ParseIntPipe) version: number,
  ) {
    return this.pages.restoreTemplate(id, version);
  }

  @Get("by-key/:key")
  getByKey(@Param("key", keyPipe) key: string) {
    return this.pages.getByKey(key);
  }

  @Get(":id/versions")
  versions(@Param("id", ParseUUIDPipe) id: string) {
    return this.pages.versions(id);
  }

  @Post(":id/versions/:version/restore")
  restore(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("version", ParseIntPipe) version: number,
  ) {
    return this.pages.restore(id, version);
  }

  @Post(":id/publish")
  publish(@Param("id", ParseUUIDPipe) id: string) {
    return this.pages.publish(id);
  }

  @Get(":id/published")
  getPublished(@Param("id", ParseUUIDPipe) id: string) {
    return this.pages.getPublished(id);
  }

  @Get(":id")
  get(@Param("id", ParseUUIDPipe) id: string) {
    return this.pages.get(id);
  }

  @Put(":id")
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(SpecSchema)) spec: Spec,
  ) {
    return this.pages.update(id, spec);
  }

  @Delete(":id")
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.pages.remove(id);
  }
}
