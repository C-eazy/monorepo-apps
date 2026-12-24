import { ApiProperty } from "@nestjs/swagger";

export class BackchannelLogoutDto {
  @ApiProperty({ description: "Keycloak 后台退出通知里的 logout_token" })
  logout_token!: string;
}
