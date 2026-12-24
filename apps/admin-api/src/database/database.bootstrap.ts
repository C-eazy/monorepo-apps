import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { count, eq } from "drizzle-orm";
import { DatabaseService } from "./database.service";
import { mdMaterial, mdSupplyCenter } from "./schema";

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
    await this.seedMaterials(tenantId);
    await this.seedSupplyCenters(tenantId);
  }

  private async seedMaterials(tenantId: string) {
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
        materialDescEn: "Aluminum housing",
        supplyUnitCode: "PU-01",
        materialType: "raw",
        planningMethod: "mrp",
        buyerId: "buyer-a",
        plannerCode: "PL-01",
        mpsPlannerCode: "MPS-01",
        sourcingCode: 2,
        status: "正常",
        materialGroupCode: "MG-RAW",
        materialCategoryLv1: "结构件",
        materialCategoryLv2: "壳体",
        materialCategoryLv3: "铝合金",
        materialCategoryLv4: "外壳",
        productType: "原材料",
        baseUnitOfMeasure: "PCS",
        attributeCode: "ATTR-RAW",
        criticalFlag: true,
        abcClass: "A",
        plantMaterialStatus: "ACTIVE",
        tenantId,
        createdBy: "system",
        lastUpdatedBy: "system",
      },
      {
        material: "MAT-1002",
        materialDesc: "控制主板",
        materialDescEn: "Control board",
        supplyUnitCode: "PU-01",
        materialType: "semi",
        planningMethod: "mrp",
        buyerId: "buyer-a",
        plannerCode: "PL-01",
        mpsPlannerCode: "MPS-01",
        sourcingCode: 1,
        status: "正常",
        materialGroupCode: "MG-SEMI",
        materialCategoryLv1: "电子件",
        materialCategoryLv2: "电路板",
        materialCategoryLv3: "控制板",
        materialCategoryLv4: "主板",
        productType: "半成品",
        baseUnitOfMeasure: "PCS",
        attributeCode: "ATTR-SEMI",
        criticalFlag: true,
        abcClass: "A",
        plantMaterialStatus: "ACTIVE",
        tenantId,
        createdBy: "system",
        lastUpdatedBy: "system",
      },
      {
        material: "MAT-2001",
        materialDesc: "包装纸箱",
        materialDescEn: "Packing carton",
        supplyUnitCode: "PU-02",
        materialType: "aux",
        planningMethod: "reorder",
        buyerId: "buyer-b",
        plannerCode: "PL-02",
        mpsPlannerCode: "MPS-02",
        sourcingCode: 2,
        status: "正常",
        materialGroupCode: "MG-AUX",
        materialCategoryLv1: "包装物",
        materialCategoryLv2: "纸箱",
        materialCategoryLv3: "外箱",
        materialCategoryLv4: "标准箱",
        productType: "辅料",
        baseUnitOfMeasure: "PCS",
        attributeCode: "ATTR-AUX",
        criticalFlag: false,
        abcClass: "C",
        plantMaterialStatus: "ACTIVE",
        tenantId,
        createdBy: "system",
        lastUpdatedBy: "system",
      },
    ]);
    this.logger.log("已写入示例物料数据");
  }

  private async seedSupplyCenters(tenantId: string) {
    const [existing] = await this.database.db
      .select({ total: count() })
      .from(mdSupplyCenter)
      .where(eq(mdSupplyCenter.tenantId, tenantId));
    if (Number(existing?.total ?? 0) !== 0) {
      return;
    }
    await this.database.db.insert(mdSupplyCenter).values([
      {
        supplyCenterCode: "Global",
        supplyCenterName: "全球",
        supplyCenterDesc: "全球",
        supplyHierarchyPath: "Global",
        effectiveStartDate: "2025-01-01",
        tenantId,
        createdBy: "system",
        lastUpdatedBy: "system",
      },
      {
        supplyCenterCode: "China",
        supplyCenterName: "国内",
        supplyCenterDesc: "国内",
        parentSupplyCenterCode: "Global",
        supplyHierarchyPath: "Global/China",
        effectiveStartDate: "2025-01-01",
        tenantId,
        createdBy: "system",
        lastUpdatedBy: "system",
      },
      {
        supplyCenterCode: "GLE_SC",
        supplyCenterName: "全球",
        supplyCenterDesc: "全球",
        parentSupplyCenterCode: "Global",
        supplyHierarchyPath: "Global/GLE_SC",
        effectiveStartDate: "2024-09-01",
        tenantId,
        createdBy: "system",
        lastUpdatedBy: "system",
      },
      {
        supplyCenterCode: "HX",
        supplyCenterName: "海吉2",
        supplyCenterDesc: "海吉",
        supplyHierarchyPath: "HX",
        effectiveStartDate: "2025-04-01",
        effectiveEndDate: "2026-06-25",
        tenantId,
        createdBy: "system",
        lastUpdatedBy: "system",
      },
      {
        supplyCenterCode: "1000",
        supplyCenterName: "测试11",
        supplyCenterDesc: "测试11",
        supplyHierarchyPath: "1000",
        effectiveStartDate: "2022-01-01",
        tenantId,
        createdBy: "system",
        lastUpdatedBy: "system",
      },
      {
        supplyCenterCode: "2010",
        supplyCenterName: "测试12",
        supplyCenterDesc: "测试12",
        parentSupplyCenterCode: "1000",
        supplyHierarchyPath: "1000/2010",
        effectiveStartDate: "2022-01-01",
        tenantId,
        createdBy: "system",
        lastUpdatedBy: "system",
      },
      {
        supplyCenterCode: "test-long1",
        supplyCenterName: "test-long1",
        supplyCenterDesc: "测试1",
        supplyHierarchyPath: "test-long1",
        effectiveStartDate: "2025-05-13",
        tenantId,
        createdBy: "system",
        lastUpdatedBy: "system",
      },
    ]);
    this.logger.log("已写入示例供应中心数据");
  }
}
