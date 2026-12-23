import { Module } from "@nestjs/common";
import { DatabaseModule } from "../../database/database.module";
import { AccessBootstrap } from "./access.bootstrap";
import { AccessController } from "./access.controller";
import { AccessService } from "./access.service";
import { UsersController } from "./users.controller";

@Module({
  imports: [DatabaseModule],
  controllers: [AccessController, UsersController],
  providers: [AccessService, AccessBootstrap],
})
export class AccessModule {}
