import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AppController } from "./app.controller";
import { AuthModule } from "./auth/auth.module";
import { DatabaseModule } from "./database/database.module";
import { IamModule } from "./iam/iam.module";
import { PagesModule } from "./pages/pages.module";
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
    IamModule,
    PagesModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
