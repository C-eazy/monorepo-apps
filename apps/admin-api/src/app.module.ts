import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AccessModule } from "./access/access.module";
import { ApisModule } from "./apis/apis.module";
import { AppController } from "./app.controller";
import { AuthModule } from "./auth/auth.module";
import { DatabaseBootstrap } from "./database/database.bootstrap";
import { DatabaseModule } from "./database/database.module";
import { MenusModule } from "./menus/menus.module";
import { ExportJobsModule } from "./modules/export-jobs/export-jobs.module";
import { ImportJobsModule } from "./modules/import-jobs/import-jobs.module";
import { MaterialsModule } from "./modules/materials/materials.module";
import { SupplyCentersModule } from "./modules/supply-centers/supply-centers.module";
import { SupplyUnitsModule } from "./modules/supply-units/supply-units.module";
import { UsersModule } from "./users/users.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env"],
    }),
    DatabaseModule,
    AuthModule,
    UsersModule,
    MenusModule,
    AccessModule,
    MaterialsModule,
    SupplyCentersModule,
    SupplyUnitsModule,
    ExportJobsModule,
    ImportJobsModule,
    ApisModule,
  ],
  controllers: [AppController],
  providers: [DatabaseBootstrap],
})
export class AppModule {}
