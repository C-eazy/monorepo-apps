import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AccessModule } from "./access/access.module";
import { ApisModule } from "./apis/apis.module";
import { AppController } from "./app.controller";
import { AuthModule } from "./auth/auth.module";
import { DatabaseBootstrap } from "./database/database.bootstrap";
import { DatabaseModule } from "./database/database.module";
import { MenusModule } from "./menus/menus.module";
import { MaterialsModule } from "./modules/materials/materials.module";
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
    ApisModule,
  ],
  controllers: [AppController],
  providers: [DatabaseBootstrap],
})
export class AppModule {}
