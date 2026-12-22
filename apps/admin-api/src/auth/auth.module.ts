import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AccessProxyController } from "./access-proxy.controller";
import { AuthController } from "./auth.controller";
import { AuthGuard } from "./auth.guard";
import { AuthService } from "./auth.service";

@Module({
  controllers: [AuthController, AccessProxyController],
  providers: [AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}
