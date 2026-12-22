import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AccessModule } from "./access/access.module";
import { AppController } from "./app.controller";
import { AuthModule } from "./auth/auth.module";
import { MenusModule } from "./menus/menus.module";
import { UsersModule } from "./users/users.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env"],
    }),
    AuthModule,
    UsersModule,
    MenusModule,
    AccessModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
