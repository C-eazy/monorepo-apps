import { applyDecorators, BadRequestException, SetMetadata } from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import { and, eq, gte, ilike, inArray, lte, type AnyColumn, type SQL } from "drizzle-orm";

export const LIST_QUERY_FIELDS = "list-query:fields";
export const USE_FIELD_LIST = "list-query:use-field-list";

type TextField = {
  type: "text";
  label: string;
  column: AnyColumn;
};

type EnumField = {
  type: "enum";
  label: string;
  values: readonly string[];
  column: AnyColumn;
};

type DatetimeField = {
  type: "datetime";
  label: string;
  column: AnyColumn;
};

type BooleanField = {
  type: "boolean";
  label: string;
  column: AnyColumn;
};

type DateField = {
  type: "date";
  label: string;
  column: AnyColumn;
};

export type ListField = TextField | EnumField | DatetimeField | BooleanField | DateField;
export type ListFields = Record<string, ListField>;

type OpenApiSchema = Record<string, unknown>;

function text(value: unknown) {
  return value == null ? "" : String(value).trim();
}

function readList(value: unknown) {
  if (value == null || value === "") {
    return [];
  }
  const raw = Array.isArray(value) ? value : String(value).split(",");
  return [...new Set(raw.map((item) => text(item)).filter(Boolean))];
}

function likePattern(value: string) {
  return `%${value.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

function readDay(value: unknown, label: string) {
  if (value == null || value === "") {
    return undefined;
  }
  const day = text(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    throw new BadRequestException(`${label}不是有效日期`);
  }
  return day;
}

function readDate(value: unknown, label: string) {
  if (value == null || value === "") {
    return undefined;
  }
  const date = value instanceof Date ? value : new Date(text(value));
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(`${label}不是有效时间`);
  }
  return date;
}

function assertEnum(value: string, field: EnumField) {
  if (!field.values.includes(value)) {
    throw new BadRequestException(`${field.label}只能是 ${field.values.join("、")}`);
  }
}

export function readPage(body: Record<string, unknown>, defaultPageSize = 10) {
  const page = Math.max(1, Math.floor(Number(body.page ?? 1)) || 1);
  const pageSize = Math.min(100, Math.max(1, Math.floor(Number(body.pageSize ?? defaultPageSize)) || defaultPageSize));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

function readBody(body: unknown) {
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

/** 读取下拉要用的字段。没传时返回空，表示仍按完整列表查询。 */
export function readUseFieldList(fields: ListFields, body: unknown) {
  const input = readBody(body);
  if (input.useFieldList == null || input.useFieldList === "") {
    return undefined;
  }
  const names = readList(input.useFieldList);
  if (names.length === 0) {
    throw new BadRequestException("useFieldList 不能为空");
  }
  for (const name of names) {
    if (!fields[name]) {
      throw new BadRequestException(`不能返回字段 ${name}`);
    }
  }
  return names;
}

export function listFieldColumns<F extends ListFields>(fields: F, names: string[]) {
  return Object.fromEntries(names.map((name) => [name, fields[name as keyof F].column])) as {
    [name: string]: F[keyof F]["column"];
  };
}

/** 按字段目录把列表请求体转成查询条件。文本单选模糊匹配，多选精确匹配，时间用起止范围。 */
export function buildListWhere(fields: ListFields, body: unknown) {
  const input = readBody(body);
  const conditions: SQL[] = [];
  for (const [name, field] of Object.entries(fields)) {
    if (field.type === "date" || field.type === "datetime") {
      const start = field.type === "date" ? readDay(input[`${name}Start`], `${field.label}开始`) : readDate(input[`${name}Start`], `${field.label}开始`);
      const end = field.type === "date" ? readDay(input[`${name}End`], `${field.label}截止`) : readDate(input[`${name}End`], `${field.label}截止`);
      if (start && end && start > end) {
        throw new BadRequestException(`${field.label}的开始时间不能晚于截止时间`);
      }
      if (start) {
        conditions.push(gte(field.column, start));
      }
      if (end) {
        conditions.push(lte(field.column, end));
      }
      continue;
    }
    if (field.type === "boolean") {
      const raw = input[name];
      if (raw === true || raw === "true") {
        conditions.push(eq(field.column, true));
      } else if (raw === false || raw === "false") {
        conditions.push(eq(field.column, false));
      } else if (raw != null && raw !== "") {
        throw new BadRequestException(`${field.label}只能是 true 或 false`);
      }
      continue;
    }
    const single = text(input[name]);
    const values = readList(input[`${name}List`]);
    if (field.type === "enum") {
      if (single) {
        assertEnum(single, field);
      }
      for (const value of values) {
        assertEnum(value, field);
      }
    }
    if (single) {
      conditions.push(field.type === "text" ? ilike(field.column, likePattern(single)) : inArray(field.column, [single]));
    }
    if (values.length > 0) {
      conditions.push(inArray(field.column, values));
    }
  }
  return conditions.length > 0 ? and(...conditions) : undefined;
}

function listQuerySchema(fields: ListFields): OpenApiSchema {
  const properties: Record<string, OpenApiSchema> = {
    page: { type: "integer", minimum: 1, example: 1, description: "页码，从 1 开始" },
    pageSize: { type: "integer", minimum: 1, maximum: 100, example: 10, description: "每页条数，最大 100" },
  };
  for (const [name, field] of Object.entries(fields)) {
    if (field.type === "datetime" || field.type === "date") {
      properties[`${name}Start`] = {
        type: "string",
        format: field.type === "date" ? "date" : "date-time",
        description: field.type === "date" ? `${field.label}开始，包含当天` : `${field.label}开始，包含该时刻`,
      };
      properties[`${name}End`] = {
        type: "string",
        format: field.type === "date" ? "date" : "date-time",
        description: field.type === "date" ? `${field.label}截止，包含当天` : `${field.label}截止，包含该时刻`,
      };
      continue;
    }
    if (field.type === "boolean") {
      properties[name] = {
        type: "boolean",
        description: `${field.label}，精确匹配`,
      };
      continue;
    }
    const item = field.type === "enum" ? { type: "string", enum: [...field.values] } : { type: "string" };
    properties[name] = {
      ...item,
      description: field.type === "text" ? `${field.label}，模糊匹配` : `${field.label}，精确匹配`,
    };
    properties[`${name}List`] = {
      type: "array",
      items: item,
      description: `${field.label}，精确多选`,
    };
  }
  properties.useFieldList = {
    type: "array",
    items: { type: "string", enum: Object.keys(fields) },
    example: Object.keys(fields).slice(0, 2),
    description: "只返回这些字段并去重，给搜索栏下拉当数据源。可继续带筛选条件。",
  };
  return { type: "object", properties };
}

/** 声明这个列表接口可搜索的字段，并生成对应的请求体文档。 */
export function ListQuery(fields: ListFields) {
  return applyDecorators(
    SetMetadata(LIST_QUERY_FIELDS, fields),
    ApiBody({ required: false, schema: listQuerySchema(fields) }),
  );
}

/** 声明这个列表接口可按字段投影并去重，给搜索栏下拉当数据源。 */
export function UseFieldList(fields: ListFields) {
  return applyDecorators(
    SetMetadata(USE_FIELD_LIST, fields),
    ApiBody({ required: false, schema: listQuerySchema(fields) }),
  );
}
