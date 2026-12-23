import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { count, eq } from "drizzle-orm";
import { DatabaseService } from "./database.service";
import { mdMaterial } from "./schema";

const sampleTenantFallback = "00000000-0000-4000-8000-000000000001";

@Injectable()
export class DatabaseBootstrap implements OnModuleInit {
  private readonly logger = new Logger(DatabaseBootstrap.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    const tenantId = this.config.get<string>("DEFAULT_TENANT_ID")?.trim() || sampleTenantFallback;
    const [existing] = await this.database.db
      .select({ total: count() })
      .from(mdMaterial)
      .where(eq(mdMaterial.tenantId, tenantId));
    if (Number(existing?.total ?? 0) !== 0) {
      return;
    }
    await this.database.db.insert(mdMaterial).values([
      {
        material: "MAT-1001",
        materialDesc: "铝合金外壳",
        supplyUnitCode: "PU-01",
        materialType: "raw",
        planningMethod: "mrp",
        buyerId: "buyer-a",
        tenantId,
        createdBy: "system",
        lastUpdatedBy: "system",
      },
      {
        material: "MAT-1002",
        materialDesc: "控制主板",
        supplyUnitCode: "PU-01",
        materialType: "semi",
        planningMethod: "mrp",
        buyerId: "buyer-a",
        tenantId,
        createdBy: "system",
        lastUpdatedBy: "system",
      },
      {
        material: "MAT-2001",
        materialDesc: "包装纸箱",
        supplyUnitCode: "PU-02",
        materialType: "aux",
        planningMethod: "reorder",
        buyerId: "buyer-b",
        tenantId,
        createdBy: "system",
        lastUpdatedBy: "system",
      },
    ]);
    this.logger.log("已写入示例物料数据");
  }
}
