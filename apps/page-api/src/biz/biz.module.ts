import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { BizProxyController } from "./biz-proxy.controller";

@Module({
  imports: [AuthModule],
  controllers: [BizProxyController],
})
export class BizModule {}
