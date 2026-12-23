import { Module } from "@nestjs/common";
import { AuthModule } from "../../auth/auth.module";
import { DatabaseModule } from "../../database/database.module";
import { PagesController } from "./pages.controller";
import { PagesService } from "./pages.service";
import { RuntimePagesController } from "./runtime-pages.controller";

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [PagesController, RuntimePagesController],
  providers: [PagesService],
})
export class PagesModule {}
