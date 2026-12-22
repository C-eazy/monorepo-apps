import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { IamProxyController } from "./iam-proxy.controller";

@Module({
  imports: [AuthModule],
  controllers: [IamProxyController],
})
export class IamModule {}
