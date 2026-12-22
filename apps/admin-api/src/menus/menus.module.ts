import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { MenusController } from "./menus.controller";

@Module({
  imports: [AuthModule],
  controllers: [MenusController],
})
export class MenusModule {}
