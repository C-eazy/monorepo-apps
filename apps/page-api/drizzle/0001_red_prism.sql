CREATE TABLE "studio"."page_template_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"template_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"schema" jsonb NOT NULL,
	"slots" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "studio"."page_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" varchar(64) NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"category" varchar(32) NOT NULL,
	"schema" jsonb NOT NULL,
	"slots" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"builtin" boolean DEFAULT false NOT NULL,
	"status" "studio"."page_status" DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "studio"."page_versions" DROP CONSTRAINT "page_versions_page_id_pages_id_fk";
--> statement-breakpoint
ALTER TABLE "studio"."pages" ADD COLUMN "template_id" uuid;--> statement-breakpoint
ALTER TABLE "studio"."pages" ADD COLUMN "template_version" integer;--> statement-breakpoint
ALTER TABLE "studio"."page_template_versions" ADD CONSTRAINT "page_template_versions_template_id_page_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "studio"."page_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "page_template_version_unique" ON "studio"."page_template_versions" USING btree ("template_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "page_templates_key_unique" ON "studio"."page_templates" USING btree ("key");--> statement-breakpoint
ALTER TABLE "studio"."page_versions" ADD CONSTRAINT "page_versions_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "studio"."pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "studio"."pages" ADD CONSTRAINT "pages_template_id_page_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "studio"."page_templates"("id") ON DELETE no action ON UPDATE no action;