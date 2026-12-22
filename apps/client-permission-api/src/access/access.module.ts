import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { AccessBootstrap } from "./access.bootstrap";
import { AccessController } from "./access.controller";
import { AccessService } from "./access.service";

@Module({
  imports: [DatabaseModule],
  controllers: [AccessController],
  providers: [AccessService, AccessBootstrap],
})
export class AccessModule {}
