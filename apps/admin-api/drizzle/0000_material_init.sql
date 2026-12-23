CREATE SCHEMA "biz";
--> statement-breakpoint
CREATE TABLE "biz"."md_material" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"material" varchar(60) NOT NULL,
	"material_desc" varchar(300) NOT NULL,
	"supply_unit_code" varchar(30) NOT NULL,
	"material_type" varchar(30) DEFAULT 'raw' NOT NULL,
	"planning_method" varchar(30) DEFAULT 'mrp' NOT NULL,
	"buyer_id" varchar(60),
	"tenant_id" varchar(64) NOT NULL,
	"created_by" varchar(64),
	"last_updated_by" varchar(64),
	"creation_date" timestamp with time zone DEFAULT now() NOT NULL,
	"last_update_date" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "md_material_material_unit_tenant" ON "biz"."md_material" USING btree ("material","supply_unit_code","tenant_id");