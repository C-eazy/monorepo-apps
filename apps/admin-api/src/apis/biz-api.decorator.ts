import { SetMetadata } from "@nestjs/common";

export const BIZ_API = "biz-api";

/** 这个控制器对外提供的业务资源名。路由本身从方法上的 HTTP 装饰器收集。 */
export const BizApi = (name: string) => SetMetadata(BIZ_API, name);
