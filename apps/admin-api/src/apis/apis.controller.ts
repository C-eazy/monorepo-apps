import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Public } from "../auth/public.decorator";
import { ApiCatalog } from "./api-catalog";

@ApiTags("业务接口目录")
@Controller("apis")
export class ApisController {
  constructor(private readonly catalog: ApiCatalog) {}

  @Public()
  @Get()
  @ApiOperation({ summary: "列出业务接口", description: "供 Studio 选择数据源。目录从带 @BizApi 的控制器收集。" })
  list() {
    return this.catalog.list();
  }
}
