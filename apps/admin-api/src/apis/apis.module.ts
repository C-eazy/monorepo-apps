import { Module } from "@nestjs/common";
import { DiscoveryModule } from "@nestjs/core";
import { ApiCatalog } from "./api-catalog";
import { ApisController } from "./apis.controller";

@Module({
  imports: [DiscoveryModule],
  controllers: [ApisController],
  providers: [ApiCatalog],
})
export class ApisModule {}
