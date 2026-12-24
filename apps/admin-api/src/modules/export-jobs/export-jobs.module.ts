import { Module } from "@nestjs/common";
import { AuthModule } from "../../auth/auth.module";
import { DatabaseModule } from "../../database/database.module";
import { ExportJobsController } from "./export-jobs.controller";
import { ExportJobsService } from "./export-jobs.service";

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [ExportJobsController],
  providers: [ExportJobsService],
  exports: [ExportJobsService],
})
export class ExportJobsModule {}
