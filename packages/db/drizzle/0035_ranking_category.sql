ALTER TABLE "kinch_ranks" ADD COLUMN "category" varchar(8) DEFAULT 'general' NOT NULL;--> statement-breakpoint
ALTER TABLE "sum_of_ranks" ADD COLUMN "category" varchar(8) DEFAULT 'general' NOT NULL;--> statement-breakpoint
ALTER TABLE "kinch_ranks" DROP CONSTRAINT "kinch_ranks_person_id_scope_pk";--> statement-breakpoint
ALTER TABLE "sum_of_ranks" DROP CONSTRAINT "sum_of_ranks_person_id_result_type_scope_pk";--> statement-breakpoint
ALTER TABLE "kinch_ranks" ADD CONSTRAINT "kinch_ranks_person_id_scope_category_pk" PRIMARY KEY("person_id","scope","category");--> statement-breakpoint
ALTER TABLE "sum_of_ranks" ADD CONSTRAINT "sum_of_ranks_person_id_result_type_scope_category_pk" PRIMARY KEY("person_id","result_type","scope","category");
