import { Module } from "@nestjs/common";
import { AuthModule } from "../../auth/auth.module";
import { DatabaseModule } from "../../database/database.module";
import { SupplyCentersController } from "./supply-centers.controller";
import { SupplyCentersService } from "./supply-centers.service";

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [SupplyCentersController],
  providers: [SupplyCentersService],
})
export class SupplyCentersModule {}
