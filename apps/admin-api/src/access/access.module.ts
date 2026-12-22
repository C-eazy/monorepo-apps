import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AccessProxyController } from "./access-proxy.controller";

@Module({
  imports: [AuthModule],
  controllers: [AccessProxyController],
})
export class AccessModule {}
