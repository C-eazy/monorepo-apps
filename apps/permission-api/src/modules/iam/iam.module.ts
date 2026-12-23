import { Module } from "@nestjs/common";
import { DatabaseModule } from "../../database/database.module";
import { IamController } from "./iam.controller";
import { IamService } from "./iam.service";

@Module({
  imports: [DatabaseModule],
  controllers: [IamController],
  providers: [IamService],
})
export class IamModule {}
