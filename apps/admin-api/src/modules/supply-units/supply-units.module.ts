import { Module } from "@nestjs/common";
import { AuthModule } from "../../auth/auth.module";
import { DatabaseModule } from "../../database/database.module";
import { ExportJobsModule } from "../export-jobs/export-jobs.module";
import { ImportJobsModule } from "../import-jobs/import-jobs.module";
import { SupplyUnitsController } from "./supply-units.controller";
import { SupplyUnitsService } from "./supply-units.service";

@Module({
  imports: [AuthModule, DatabaseModule, ExportJobsModule, ImportJobsModule],
  controllers: [SupplyUnitsController],
  providers: [SupplyUnitsService],
})
export class SupplyUnitsModule {}
