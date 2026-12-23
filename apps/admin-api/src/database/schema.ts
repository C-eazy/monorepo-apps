import { bigserial, pgSchema, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core";

const biz = pgSchema("biz");

export const mdMaterial = biz.table(
  "md_material",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    material: varchar("material", { length: 60 }).notNull(),
    materialDesc: varchar("material_desc", { length: 300 }).notNull(),
    supplyUnitCode: varchar("supply_unit_code", { length: 30 }).notNull(),
    materialType: varchar("material_type", { length: 30 }).notNull().default("raw"),
    planningMethod: varchar("planning_method", { length: 30 }).notNull().default("mrp"),
    buyerId: varchar("buyer_id", { length: 60 }),
    tenantId: varchar("tenant_id", { length: 64 }).notNull(),
    createdBy: varchar("created_by", { length: 64 }),
    lastUpdatedBy: varchar("last_updated_by", { length: 64 }),
    creationDate: timestamp("creation_date", { withTimezone: true }).defaultNow().notNull(),
    lastUpdateDate: timestamp("last_update_date", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("md_material_material_unit_tenant").on(table.material, table.supplyUnitCode, table.tenantId)],
);
