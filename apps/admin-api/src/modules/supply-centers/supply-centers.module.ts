import { Module } from "@nestjs/common";
import { AuthModule } from "../../auth/auth.module";
import { DatabaseModule } from "../../database/database.module";
import { ExportJobsModule } from "../export-jobs/export-jobs.module";
import { ImportJobsModule } from "../import-jobs/import-jobs.module";
import { SupplyCentersController } from "./supply-centers.controller";
import { SupplyCentersService } from "./supply-centers.service";

@Module({
  imports: [AuthModule, DatabaseModule, ExportJobsModule, ImportJobsModule],
  controllers: [SupplyCentersController],
  providers: [SupplyCentersService],
})
export class SupplyCentersModule {}
