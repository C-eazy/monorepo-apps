import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class RegisterMemberDto {
  @ApiProperty({ description: "已有 Keycloak 账号的登录名" })
  username!: string;
}

export class CreateAccountDto {
  @ApiProperty({ description: "登录名，3–255 位" })
  username!: string;

  @ApiPropertyOptional({ description: "显示名，缺省时用登录名" })
  displayName?: string;

  @ApiPropertyOptional({ description: "邮箱" })
  email?: string;

  @ApiProperty({ description: "初始密码，8–256 位" })
  password!: string;
}

export class AccountStatusDto {
  @ApiProperty({ description: "是否启用账号" })
  enabled!: boolean;
}
