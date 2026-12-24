import { Module } from "@nestjs/common";
import { AuthModule } from "../../auth/auth.module";
import { DatabaseModule } from "../../database/database.module";
import { AccessClient } from "./access-client";
import { PagePublishService } from "./page-publish.service";
import { PagesController } from "./pages.controller";
import { PagesService } from "./pages.service";
import { RuntimePagesController } from "./runtime-pages.controller";

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [PagesController, RuntimePagesController],
  providers: [PagesService, AccessClient, PagePublishService],
})
export class PagesModule {}
