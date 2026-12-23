import { Controller, Get } from "@nestjs/common";
import { Public } from "../auth/public.decorator";
import { ApiCatalog } from "./api-catalog";

@Controller("apis")
export class ApisController {
  constructor(private readonly catalog: ApiCatalog) {}

  @Public()
  @Get()
  list() {
    return this.catalog.list();
  }
}
