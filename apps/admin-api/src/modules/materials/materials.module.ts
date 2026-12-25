import { Module } from "@nestjs/common";
import { AuthModule } from "../../auth/auth.module";
import { DatabaseModule } from "../../database/database.module";
import { ExportJobsModule } from "../export-jobs/export-jobs.module";
import { ImportJobsModule } from "../import-jobs/import-jobs.module";
import { MaterialsController } from "./materials.controller";
import { MaterialsService } from "./materials.service";

@Module({
  imports: [AuthModule, DatabaseModule, ExportJobsModule, ImportJobsModule],
  controllers: [MaterialsController],
  providers: [MaterialsService],
})
export class MaterialsModule {}
