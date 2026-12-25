import { RequestMethod } from "@nestjs/common";
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants";
import { Injectable, type OnModuleInit } from "@nestjs/common";
import { DiscoveryService, MetadataScanner, Reflector } from "@nestjs/core";
import { LIST_QUERY_FIELDS, USE_FIELD_LIST, type ListFields } from "../common/list-query";
import { BIZ_API } from "./biz-api.decorator";

export type ApiKind = "list" | "detail" | "write" | "overview" | "export" | "import";

export type ApiCatalogItem = {
  id: string;
  name: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  url: string;
  kind: ApiKind;
  dataKey?: string;
  listKey?: string;
  totalKey?: string;
  valueKey?: string;
  labelKey?: string;
  useFieldList?: boolean;
  fields?: { name: string; label: string; type: ListFields[string]["type"] }[];
};

function catalogFields(fields: ListFields | undefined) {
  if (!fields) {
    return undefined;
  }
  return Object.entries(fields).map(([name, field]) => ({ name, label: field.label, type: field.type }));
}

const httpMethods = new Map<number, ApiCatalogItem["method"]>([
  [RequestMethod.GET, "GET"],
  [RequestMethod.POST, "POST"],
  [RequestMethod.PUT, "PUT"],
  [RequestMethod.PATCH, "PATCH"],
  [RequestMethod.DELETE, "DELETE"],
]);

const skippedPrefixes = new Set(["auth", "users", "menus", "access", "apis", "health", "docs"]);

const writeActions: Record<string, string> = {
  create: "新增",
  add: "新增",
  update: "修改",
  patch: "修改",
  remove: "删除",
  delete: "删除",
  duplicate: "复制",
};

function routePaths(controllerPath: unknown, methodPath: unknown) {
  const methods = Array.isArray(methodPath) ? methodPath : [methodPath];
  return methods.map((method) => {
    const parts = [controllerPath, method]
      .flatMap((part) => String(part ?? "").split("/"))
      .filter((part) => part && part !== "/");
    return `/${parts.join("/")}`;
  });
}

function describe(resource: string, handler: string, method: ApiCatalogItem["method"], path: string) {
  const leaf = path.split("/").filter(Boolean).at(-1) ?? "";
  if (method === "GET" && (handler === "overview" || leaf === "overview")) {
    return { kind: "overview" as const, name: `${resource}汇总` };
  }
  if (handler === "export" || leaf === "export") {
    return { kind: "export" as const, name: `导出${resource}` };
  }
  if (handler === "import" || leaf === "import") {
    return { kind: "import" as const, name: `导入${resource}` };
  }
  if (handler === "upload" || leaf === "upload") {
    return { kind: "export" as const, name: `上传${resource}` };
  }
  if (handler === "events" || leaf === "events") {
    return { kind: "detail" as const, name: `${resource}推送` };
  }
  if (leaf === "file") {
    return { kind: "detail" as const, name: `${resource}文件` };
  }
  if ((method === "GET" && !path.includes(":")) || (method === "POST" && (handler === "query" || leaf === "query"))) {
    return { kind: "list" as const, name: `${resource}列表` };
  }
  if (method === "GET") {
    return { kind: "detail" as const, name: leaf.startsWith(":") ? `${resource}详情` : `${resource}${leaf}` };
  }
  const action = writeActions[handler] ?? writeActions[leaf] ?? handler;
  return { kind: "write" as const, name: `${action}${resource}` };
}

@Injectable()
export class ApiCatalog implements OnModuleInit {
  private items: ApiCatalogItem[] = [];

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
    private readonly reflector: Reflector,
  ) {}

  onModuleInit() {
    const found: ApiCatalogItem[] = [];
    for (const wrapper of this.discovery.getControllers()) {
      const metatype = wrapper.metatype;
      const instance = wrapper.instance as object | undefined;
      if (!metatype || !instance) {
        continue;
      }
      const controllerPath = Reflect.getMetadata(PATH_METADATA, metatype);
      const prefix = String(controllerPath ?? "").replace(/^\//, "").split("/")[0];
      if (!prefix || skippedPrefixes.has(prefix)) {
        continue;
      }
      const resource = this.reflector.get<string>(BIZ_API, metatype)?.trim() || prefix;
      this.scanner.scanFromPrototype(instance, Object.getPrototypeOf(instance), (handler) => {
        const target = (instance as Record<string, unknown>)[handler];
        if (typeof target !== "function") {
          return;
        }
        const httpMethod = httpMethods.get(Reflect.getMetadata(METHOD_METADATA, target));
        if (!httpMethod) {
          return;
        }
        for (const path of routePaths(controllerPath, Reflect.getMetadata(PATH_METADATA, target))) {
          const described = describe(resource, handler, httpMethod, path);
          const baseId = `${prefix}.${handler}`;
          const listFields = this.reflector.get<ListFields>(LIST_QUERY_FIELDS, target);
          const useFields = this.reflector.get<ListFields>(USE_FIELD_LIST, target);
          const fields = catalogFields(useFields ?? listFields);
          found.push({
            id: found.some((item) => item.id === baseId) ? `${baseId}.${path.replaceAll(/[/:]/g, "-")}` : baseId,
            name: described.name,
            method: httpMethod,
            path,
            url: `/api${path}`,
            kind: described.kind,
            ...(described.kind === "list" ? { listKey: "data.list", totalKey: "data.total", valueKey: "id" } : {}),
            ...(described.kind === "overview" || described.kind === "detail" ? { dataKey: "data" } : {}),
            ...(fields ? { fields } : {}),
            ...(useFields ? { useFieldList: true } : {}),
          });
        }
      });
    }
    found.sort((left, right) => left.path.localeCompare(right.path) || left.method.localeCompare(right.method));
    this.items = found;
  }

  list() {
    return this.items;
  }
}
